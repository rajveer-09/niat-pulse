// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Reading uploaded sheets on the server (§13.4): .xlsx and .csv only, at most 5 MB, no macro files.
 */
import ExcelJS from "exceljs";
import Papa from "papaparse";

import type { CellValue } from "./cellDate";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
/** Generous for a plan sheet (a year of months × universities); stops runaway sheets. */
const MAX_SHEET_ROWS = 20_000;
const MAX_SHEET_COLUMNS = 500;

export interface SheetData {
  name: string;
  rows: CellValue[][];
}

export class ImportFileError extends Error {}

function toCellValue(v: ExcelJS.CellValue): CellValue {
  if (v === null || v === undefined) return null;
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    if ("result" in v)
      return toCellValue((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v) return String((v as ExcelJS.CellHyperlinkValue).text);
    if ("error" in v) return null;
  }
  return String(v);
}

export async function readWorkbook(buffer: Buffer, fileName: string): Promise<SheetData[]> {
  if (buffer.byteLength > MAX_IMPORT_BYTES) {
    throw new ImportFileError("The file is larger than 5 MB.");
  }
  const ext = fileName.toLowerCase().split(".").pop();

  if (ext === "csv") {
    const parsed = Papa.parse<string[]>(buffer.toString("utf8").replace(/^﻿/, ""), {
      skipEmptyLines: false,
    });
    return [{ name: fileName, rows: parsed.data.map((r) => r.map((c) => (c === "" ? null : c))) }];
  }

  if (ext !== "xlsx") {
    throw new ImportFileError("Only .xlsx and .csv files can be imported.");
  }
  // An .xlsx is a zip archive; a macro-enabled workbook contains vbaProject.bin.
  if (buffer.subarray(0, 4).toString("binary") !== "PK\u0003\u0004") {
    throw new ImportFileError("This doesn't look like an Excel (.xlsx) file.");
  }
  if (buffer.includes("vbaProject.bin")) {
    throw new ImportFileError("Files with macros can't be imported. Save it as a plain .xlsx.");
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  return workbook.worksheets.map((ws) => {
    // The area that holds values. Formatting alone can stretch a sheet's rowCount/columnCount to
    // thousands of empty cells, and reading all of them took minutes on real client files.
    let lastRow = 0;
    let lastCol = 0;
    ws.eachRow({ includeEmpty: false }, (row, r) => {
      row.eachCell({ includeEmpty: false }, (cell, c) => {
        if (cell.value === null || cell.value === undefined || cell.value === "") return;
        if (r > lastRow) lastRow = r;
        if (c > lastCol) lastCol = c;
      });
    });
    if (lastRow > MAX_SHEET_ROWS || lastCol > MAX_SHEET_COLUMNS) {
      throw new ImportFileError(
        `Sheet “${ws.name}” has values out to row ${lastRow}, column ${lastCol}. That's more than a plan sheet should have; remove the stray cells or split the file.`,
      );
    }

    const rows: CellValue[][] = [];
    for (let r = 1; r <= lastRow; r++) {
      const row = ws.findRow(r);
      const cells: CellValue[] = [];
      // getCell() returns the master cell's value for merged cells.
      if (row) for (let c = 1; c <= lastCol; c++) cells.push(toCellValue(row.getCell(c).value));
      rows.push(cells);
    }
    return { name: ws.name, rows };
  });
}

/** "Batch 2025", "2026 batch", "B2025" → 2025. */
export function batchFromName(name: string): number | null {
  const m = /(?:^|[^0-9])(20\d{2})(?![0-9])/.exec(name);
  return m ? Number(m[1]) : null;
}
