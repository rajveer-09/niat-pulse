// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * A workbook → rows to import, grouped by batch (§15.4). Two layouts are understood:
 *
 * - **Table**: one row per event with University · Activity · Category · Start · End · Remarks
 *   columns. The batch comes from the sheet or file name (or is passed in).
 * - **Month grid**: the client's calendar layout, one block per university and month
 *   (see grid.ts). Each block names its own batch.
 *
 * Used by the command-line import and the import screen, so both read files the same way.
 */
import type { CategoryKeyword } from "@/domain/category";
import type { DateStr } from "@/domain/types";

import { findHeaderRow, matchColumns } from "./columns";
import { type GridBlock, type ImportWarning, looksLikeGrid, parseGrid, sheetContext } from "./grid";
import { batchFromName, ImportFileError, type SheetData } from "./parse";
import { cellText, type ImportRow, type SkippedRow, toImportRows } from "./rows";

export interface PreparedBatch {
  batch: number;
  rows: ImportRow[];
  skipped: SkippedRow[];
}

export interface PreparedImport {
  format: "table" | "grid";
  /** The sheets that were read. */
  sheetNames: string[];
  /** One line describing what was found, e.g. "Columns: university=Campus, activity=Event". */
  description: string;
  batches: PreparedBatch[];
  warnings: ImportWarning[];
  blocks: GridBlock[];
}

export interface PrepareOptions {
  fileName: string;
  /** Only this sheet (by name). */
  sheet?: string | null;
  /** Batch for a table sheet whose name doesn't say. */
  batch?: number | null;
  reference: DateStr;
  keywords: readonly CategoryKeyword[];
}

const textRows = (s: SheetData) => s.rows.map((r) => r.map(cellText));

export function prepareImport(sheets: readonly SheetData[], o: PrepareOptions): PreparedImport {
  const candidates = o.sheet
    ? sheets.filter((s) => s.name.toLowerCase() === o.sheet!.toLowerCase())
    : sheets;
  if (o.sheet && !candidates.length) {
    throw new ImportFileError(
      `There is no sheet called “${o.sheet}”. Sheets: ${sheets.map((s) => s.name).join(", ")}`,
    );
  }

  // A table sheet wins when there is one (the original §15.4 format)
  const table = candidates.find((s) => findHeaderRow(textRows(s)) >= 0);
  if (table) return prepareTable(table, o);

  const grids = candidates.filter((s) => looksLikeGrid(s.rows));
  if (grids.length) return prepareGrid(grids, o);

  throw new ImportFileError(
    "This file isn't in a layout we can read. Use either columns named University and Activity, " +
      "or month blocks titled like “2024 - KKH - Nov” with Day and Date rows.",
  );
}

function prepareTable(sheet: SheetData, o: PrepareOptions): PreparedImport {
  const batch = o.batch ?? batchFromName(sheet.name) ?? batchFromName(o.fileName);
  if (!batch || !Number.isInteger(batch)) {
    throw new ImportFileError(
      "Couldn't tell which batch this sheet is for. Put the batch in the sheet name (e.g. “Batch 2025”) or choose it.",
    );
  }
  const headerIndex = findHeaderRow(textRows(sheet));
  const header = textRows(sheet)[headerIndex];
  const columns = matchColumns(header);
  const { rows, skipped } = toImportRows(sheet.rows, headerIndex, columns.mapping, o);
  const matched = Object.entries(columns.mapping)
    .map(([f, i]) => `${f} = “${header[i!]}”`)
    .join(", ");
  return {
    format: "table",
    sheetNames: [sheet.name],
    description: `Table on sheet “${sheet.name}”, header on row ${headerIndex + 1}: ${matched}${
      columns.ignored.length ? ` · ignored: ${columns.ignored.join(", ")}` : ""
    }`,
    batches: [{ batch, rows, skipped }],
    warnings: [],
    blocks: [],
  };
}

function prepareGrid(sheets: readonly SheetData[], o: PrepareOptions): PreparedImport {
  const byBatch = new Map<number, PreparedBatch>();
  const warnings: ImportWarning[] = [];
  const blocks: GridBlock[] = [];
  const multi = sheets.length > 1;
  // With several sheets, row numbers are prefixed by the sheet name in reasons and warnings
  const tag = (sheet: string, text: string) => (multi ? `${sheet}: ${text}` : text);

  for (const sheet of sheets) {
    const g = parseGrid(sheet.rows, { ...o, sheet: sheetContext(sheet.name) });
    blocks.push(...g.blocks);
    warnings.push(...g.warnings.map((w) => ({ ...w, message: tag(sheet.name, w.message) })));
    for (const row of g.rows) {
      const b = byBatch.get(row.batch) ?? { batch: row.batch, rows: [], skipped: [] };
      const { batch: _batch, ...plain } = row;
      b.rows.push(plain);
      byBatch.set(row.batch, b);
    }
    // Skips belong to the sheet's first batch (they have no batch of their own)
    if (g.skipped.length) {
      const batch = g.blocks[0]?.batch;
      if (batch === undefined) continue;
      const b = byBatch.get(batch) ?? { batch, rows: [], skipped: [] };
      b.skipped.push(...g.skipped.map((s) => ({ ...s, reason: tag(sheet.name, s.reason) })));
      byBatch.set(batch, b);
    }
  }

  const unis = [...new Set(blocks.map((b) => b.university))];
  const months = [...new Set(blocks.map((b) => b.month))].sort();
  return {
    format: "grid",
    sheetNames: sheets.map((s) => s.name),
    description: `Month grid: ${blocks.length} month ${blocks.length === 1 ? "block" : "blocks"} (${months[0]} to ${months[months.length - 1]}) for ${unis.join(", ")}`,
    batches: [...byBatch.values()].sort((a, b) => a.batch - b.batch),
    warnings,
    blocks,
  };
}
