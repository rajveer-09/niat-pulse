// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Reading a date out of a sheet cell (§15.4).
 *
 * - Real date cells (JS Date at UTC midnight, as ExcelJS gives them) and Excel serial numbers.
 * - Text: "2026-11-04", Indian day-first "04/11/2026" "4-11-26" "4.11.2026", "4 Nov 2026",
 *   "Nov 4, 2026", "4-Nov-26", "4 Nov" / "Nov 4" (year inferred from the reference date).
 * - Week text ("2nd week of Nov") → a week range.
 * - Blank → no date ("Dates not fixed yet"). "TBD", "NA", "-" and similar count as blank.
 */
import { isDateStr, makeDate, parts } from "@/domain/dates";
import type { DateStr } from "@/domain/types";
import { parseWeekText, type WeekRange } from "@/domain/weekText";

export type CellValue = string | number | boolean | Date | null;

export type CellDate =
  | { kind: "date"; date: DateStr }
  | { kind: "week"; range: WeekRange }
  | { kind: "blank" }
  | { kind: "invalid"; raw: string };

const BLANK_WORDS = new Set(["", "-", "--", "na", "n a", "nil", "tbd", "tba", "to be decided", "not fixed", "dates not fixed", "pending", "yet to decide"]); // prettier-ignore

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}; // prettier-ignore

/** Excel's day 0 is 1899-12-30 (it counts 1900 as a leap year). */
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);

function fromExcelSerial(serial: number): DateStr | null {
  if (!Number.isFinite(serial) || serial < 20000 || serial > 80000) return null; // ~1954–2119
  return new Date(EXCEL_EPOCH_MS + Math.floor(serial) * 86_400_000).toISOString().slice(0, 10);
}

function fullYear(y: number): number {
  return y < 100 ? 2000 + y : y;
}

function checked(year: number, month: number, day: number): DateStr | null {
  const d = makeDate(fullYear(year), month, day);
  return isDateStr(d) ? d : null;
}

/** Year for a day-and-month with no year: nearest to the reference (2 months back, 9 ahead). */
function inferYear(month: number, reference: DateStr): number {
  const ref = parts(reference);
  const diff = month - ref.month;
  return diff < -2 ? ref.year + 1 : diff > 9 ? ref.year - 1 : ref.year;
}

function monthIndex(word: string): number | undefined {
  return MONTHS[word.slice(0, 4) === "sept" ? "sept" : word.slice(0, 3)];
}

export function parseTextDate(text: string, reference: DateStr): DateStr | null {
  const s = text
    .trim()
    .toLowerCase()
    .replace(/(\d)(st|nd|rd|th)\b/g, "$1")
    .replace(/,/g, " ");
  let m: RegExpExecArray | null;

  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return checked(+m[1], +m[2], +m[3]);
  // Day first: 04/11/2026, 4-11-26, 4.11.2026
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s)))
    return checked(+m[3], +m[2], +m[1]);
  // 4 Nov 2026 · 4-Nov-26 · 4 November
  if ((m = /^(\d{1,2})[\s-]+([a-z]{3,9})\.?(?:[\s-]+(\d{2}|\d{4}))?$/.exec(s))) {
    const month = monthIndex(m[2]);
    if (!month) return null;
    return checked(m[3] ? +m[3] : inferYear(month, reference), month, +m[1]);
  }
  // Nov 4 2026 · November 4
  if ((m = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:\s+(\d{4}))?$/.exec(s))) {
    const month = monthIndex(m[1]);
    if (!month) return null;
    return checked(m[3] ? +m[3] : inferYear(month, reference), month, +m[2]);
  }
  return null;
}

export function parseCellDate(value: CellValue, reference: DateStr): CellDate {
  if (value === null || value === undefined || typeof value === "boolean") return { kind: "blank" };
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return { kind: "invalid", raw: String(value) };
    return { kind: "date", date: value.toISOString().slice(0, 10) };
  }
  if (typeof value === "number") {
    const d = fromExcelSerial(value);
    return d ? { kind: "date", date: d } : { kind: "invalid", raw: String(value) };
  }
  const text = value.trim();
  if (
    BLANK_WORDS.has(
      text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim(),
    ) ||
    /^[-–—\s]*$/.test(text)
  ) {
    return { kind: "blank" };
  }
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const d = fromExcelSerial(Number(text));
    if (d) return { kind: "date", date: d };
  }
  const date = parseTextDate(text, reference);
  if (date) return { kind: "date", date };
  const week = parseWeekText(text, reference);
  if (week) return { kind: "week", range: week };
  return { kind: "invalid", raw: text };
}
