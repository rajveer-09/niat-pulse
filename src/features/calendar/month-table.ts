// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Month view's table (user, 11 Nov 2026): the month's events by type with their dates. The same
 * activity on the same dates at several campuses is one row. Pure; tested.
 */
import { overlaps } from "@/domain/dates";
import type { Category, DateStr } from "@/domain/types";

import type { PublicEvent } from "./types";

export interface MonthTableRow {
  key: string;
  title: string;
  category: Category;
  startDate: DateStr;
  endDate: DateStr;
  tentative: boolean;
  /** Campus slugs ([] = every campus). */
  campuses: string[];
  allCampuses: boolean;
  batches: number[];
  /** The first event, to open on click. */
  firstId: string;
  eventCount: number;
}

const norm = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function monthTable(
  events: readonly PublicEvent[],
  start: DateStr,
  end: DateStr,
): MonthTableRow[] {
  const rows = new Map<string, MonthTableRow>();
  for (const e of events) {
    if (!e.startDate || !e.endDate || !overlaps(e.startDate, e.endDate, start, end)) continue;
    const key = `${e.category}|${norm(e.title)}|${e.startDate}|${e.endDate}`;
    let r = rows.get(key);
    if (!r) {
      r = {
        key,
        title: e.title,
        category: e.category,
        startDate: e.startDate,
        endDate: e.endDate,
        tentative: e.datePrecision === "week",
        campuses: [],
        allCampuses: false,
        batches: [],
        firstId: e.id,
        eventCount: 0,
      };
      rows.set(key, r);
    }
    r.eventCount++;
    if (e.scope === "all") r.allCampuses = true;
    for (const u of e.universityIds) if (!r.campuses.includes(u)) r.campuses.push(u);
    if (e.batch !== null && !r.batches.includes(e.batch)) r.batches.push(e.batch);
  }
  return [...rows.values()]
    .map((r) => ({ ...r, batches: [...r.batches].sort() }))
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        a.endDate.localeCompare(b.endDate) ||
        a.title.localeCompare(b.title),
    );
}
