// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §15.4 column matching: "University · Activity · Category · Start date · End date · Remarks",
 * names matched loosely. Anything unclear is reported so a person can match it (Phase 6 screen).
 */
import { normaliseName } from "@/domain/text";

export type ImportField = "university" | "activity" | "category" | "start" | "end" | "remarks";

export const REQUIRED_FIELDS: readonly ImportField[] = ["university", "activity"];

const SYNONYMS: Record<ImportField, readonly string[]> = {
  university: ["university", "university name", "campus", "college", "institution", "uni"],
  activity: ["activity", "activity name", "event", "event name", "title", "programme", "program", "activity details"],
  category: ["category", "type", "activity type", "event type"],
  start: ["start date", "start", "from", "from date", "date", "start on", "begins"],
  end: ["end date", "end", "to", "to date", "till", "until", "ends"],
  remarks: ["remarks", "remark", "notes", "note", "comments", "comment"],
}; // prettier-ignore

export interface ColumnMatch {
  /** Field → column index. */
  mapping: Partial<Record<ImportField, number>>;
  /** Required fields with no column. */
  missing: ImportField[];
  /** Headers that matched nothing (shown, then ignored). */
  ignored: string[];
}

export function matchColumns(headers: readonly string[]): ColumnMatch {
  const mapping: Partial<Record<ImportField, number>> = {};
  const ignored: string[] = [];
  headers.forEach((raw, index) => {
    const h = normaliseName(raw);
    if (!h) return;
    const field = (Object.keys(SYNONYMS) as ImportField[]).find(
      (f) => mapping[f] === undefined && SYNONYMS[f].includes(h),
    );
    if (field) mapping[field] = index;
    else ignored.push(raw);
  });
  return { mapping, missing: REQUIRED_FIELDS.filter((f) => mapping[f] === undefined), ignored };
}

/**
 * The header row is the first row (within the first 10) that matches the required fields.
 * Sheets often start with a title row or blank rows.
 */
export function findHeaderRow(rows: readonly (readonly string[])[]): number {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    if (matchColumns(rows[i]).missing.length === 0) return i;
  }
  return -1;
}
