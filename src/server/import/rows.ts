// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Sheet rows → clean import rows. Never guesses silently: anything it can't read is skipped with a
 * plain-language reason that appears in the import report (§15.4).
 */
import { type CategoryKeyword, suggestCategory } from "@/domain/category";
import { normaliseName } from "@/domain/text";
import type { Category, DatePrecision, DateStr } from "@/domain/types";

import { type CellValue, parseCellDate } from "./cellDate";
import type { ImportField } from "./columns";

export interface ImportRow {
  /** 1-based row number as the person sees it in the sheet. */
  line: number;
  universityName: string;
  title: string;
  category: Category;
  isExternal: boolean;
  startDate: DateStr | null;
  endDate: DateStr | null;
  datePrecision: DatePrecision;
  remarks: string | null;
}

export interface SkippedRow {
  line: number;
  reason: string;
}

const MAX_TEXT = 1000;

const CATEGORY_WORDS: Record<string, Category | "external"> = {
  academic: "academic",
  academics: "academic",
  "co curricular": "cocurricular",
  cocurricular: "cocurricular",
  "extra curricular": "extracurricular",
  extracurricular: "extracurricular",
  holiday: "holiday",
  holidays: "holiday",
  vacation: "holiday",
  external: "external",
  "external event": "external",
};

export function cellText(value: CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim().replace(/\s+/g, " ");
}

interface Options {
  reference: DateStr;
  keywords: readonly CategoryKeyword[];
}

export function toImportRows(
  rows: readonly (readonly CellValue[])[],
  headerIndex: number,
  mapping: Partial<Record<ImportField, number>>,
  { reference, keywords }: Options,
): { rows: ImportRow[]; skipped: SkippedRow[] } {
  const out: ImportRow[] = [];
  const skipped: SkippedRow[] = [];
  const get = (row: readonly CellValue[], f: ImportField) =>
    mapping[f] === undefined ? null : (row[mapping[f]!] ?? null);

  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    const line = i + 1;
    const universityName = cellText(get(row, "university"));
    const title = cellText(get(row, "activity"));
    const remarksText = cellText(get(row, "remarks"));
    if (!universityName && !title) continue; // blank row
    const skip = (reason: string) => skipped.push({ line, reason });

    if (!universityName) {
      skip("Missing university");
      continue;
    }
    if (!title) {
      skip("Missing activity");
      continue;
    }
    if (title.length > MAX_TEXT || remarksText.length > MAX_TEXT) {
      skip("Text longer than 1,000 characters");
      continue;
    }

    // Category: the column if it's recognisable, otherwise suggested from the title.
    const categoryWord = CATEGORY_WORDS[normaliseName(cellText(get(row, "category")))];
    const suggestion = suggestCategory(title, keywords);
    let category: Category | null =
      categoryWord && categoryWord !== "external" ? categoryWord : (suggestion?.category ?? null);
    const isExternal = categoryWord === "external" || (suggestion?.isExternal ?? false);
    if (!category && isExternal) category = "cocurricular";
    if (!category) {
      skip(`Category unclear for “${title}”`);
      continue;
    }

    // Dates
    const start = parseCellDate(get(row, "start"), reference);
    const end = parseCellDate(get(row, "end"), reference);
    let startDate: DateStr | null = null;
    let endDate: DateStr | null = null;
    let datePrecision: DatePrecision = "none";

    if (start.kind === "invalid" || end.kind === "invalid") {
      const raw = start.kind === "invalid" ? start.raw : end.kind === "invalid" ? end.raw : "";
      skip(`Couldn't read the date “${raw}”`);
      continue;
    }
    if (start.kind === "week" || end.kind === "week") {
      const range = start.kind === "week" ? start.range : end.kind === "week" ? end.range : null;
      if (!range || start.kind === "date" || end.kind === "date") {
        skip("Mixes an exact date with a week");
        continue;
      }
      [startDate, endDate, datePrecision] = [range.start, range.end, "week"];
    } else if (start.kind === "date" || end.kind === "date") {
      startDate = start.kind === "date" ? start.date : (end as { date: DateStr }).date;
      endDate = end.kind === "date" ? end.date : startDate;
      datePrecision = "day";
      if (endDate < startDate) {
        skip("End date is before start date");
        continue;
      }
    }

    out.push({
      line,
      universityName,
      title,
      category,
      isExternal,
      startDate,
      endDate,
      datePrecision,
      remarks: remarksText || null,
    });
  }
  return { rows: out, skipped };
}
