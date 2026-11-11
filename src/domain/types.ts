// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Domain types: plain data, independent of the database and React. The server maps DB rows into
 * these; the browser receives them (trimmed for the public, §13.1) and runs the same rules.
 */

/** A calendar date in IST, "YYYY-MM-DD". */
export type DateStr = string;

export type Category = "academic" | "cocurricular" | "extracurricular" | "holiday";
export type Scope = "one" | "several" | "all";
export type DatePrecision = "day" | "week" | "none";
export type RecordedStatus = "done" | "didnt_happen" | "rescheduled";

export const CATEGORIES: readonly Category[] = [
  "academic",
  "cocurricular",
  "extracurricular",
  "holiday",
];

export const CATEGORY_LABELS: Record<Category, string> = {
  academic: "Academic",
  cocurricular: "Co-curricular",
  extracurricular: "Extracurricular",
  holiday: "Holiday",
};

/** The fields the rules need. Public and internal event shapes both extend this. */
export interface CalendarEvent {
  id: string;
  scope: Scope;
  /** Universities covered for scope 'one' / 'several'. Empty for 'all' (= every active university). */
  universityIds: readonly string[];
  /** null = every batch the university has. */
  batch: number | null;
  title: string;
  category: Category;
  isExternal: boolean;
  startDate: DateStr | null;
  endDate: DateStr | null;
  datePrecision: DatePrecision;
  recordedStatus: RecordedStatus | null;
}

/** An event that has dates (precision 'day' or 'week'). */
export type DatedEvent = CalendarEvent & { startDate: DateStr; endDate: DateStr };

export function hasDates(e: CalendarEvent): e is DatedEvent {
  return e.datePrecision !== "none" && e.startDate !== null && e.endDate !== null;
}

/** Does this event cover the given university? (Scope 'all' covers every university.) */
export function coversUniversity(e: CalendarEvent, universityId: string): boolean {
  return e.scope === "all" || e.universityIds.includes(universityId);
}

/** Does this event apply to the given batch? (A null batch applies to every batch.) */
export function appliesToBatch(e: CalendarEvent, batch: number): boolean {
  return e.batch === null || e.batch === batch;
}
