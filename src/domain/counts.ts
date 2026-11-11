// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §14.5 busy bar and §14.6 number definitions.
 *
 * - An event is one university × batch × activity × date range. An all-campus event is stored once,
 *   counts once in overall totals, and once for each university in that university's totals.
 * - A multi-day event counts once in monthly totals and on each day in day counts.
 * - Day counts include exact-date items only: week-level (tentative) items are drawn as a dashed
 *   band across their week, not as activity on each day.
 */
import { isBackground } from "./background";
import { eachDay, maxDate, minDate, overlaps } from "./dates";
import { type CalendarEvent, coversUniversity, type DateStr, hasDates } from "./types";

/** Exact-date events running on a given day. */
export function isOnDay(e: CalendarEvent, day: DateStr): boolean {
  return (
    e.datePrecision === "day" &&
    e.startDate !== null &&
    e.endDate !== null &&
    e.startDate <= day &&
    day <= e.endDate
  );
}

/** Events on each day of [start, end]. Background items are left out by default (§14.5). */
export function dayCounts(
  events: readonly CalendarEvent[],
  start: DateStr,
  end: DateStr,
  { includeBackground = false } = {},
): Map<DateStr, number> {
  const counts = new Map<DateStr, number>(eachDay(start, end).map((d) => [d, 0]));
  for (const e of events) {
    if (e.datePrecision !== "day" || !hasDates(e)) continue;
    if (!includeBackground && isBackground(e)) continue;
    if (!overlaps(e.startDate, e.endDate, start, end)) continue;
    for (const d of eachDay(maxDate(e.startDate, start), minDate(e.endDate, end))) {
      counts.set(d, (counts.get(d) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Bar length as a fraction of the busiest day: 0 when the count is 0, otherwise (0, 1].
 * The UI keeps any non-zero bar at least 2px (§14.5).
 */
export function busyRatios(counts: ReadonlyMap<DateStr, number>): Map<DateStr, number> {
  const max = Math.max(0, ...counts.values());
  return new Map([...counts].map(([d, n]) => [d, max === 0 ? 0 : n / max]));
}

/** Events overlapping a period, each counted once (monthly totals, the month donut). */
export function countInPeriod(events: readonly CalendarEvent[], start: DateStr, end: DateStr) {
  return events.filter((e) => hasDates(e) && overlaps(e.startDate, e.endDate, start, end)).length;
}

/** A university's own total for a period: all-campus events count once for each university. */
export function countForUniversity(
  events: readonly CalendarEvent[],
  universityId: string,
  start: DateStr,
  end: DateStr,
): number {
  return events.filter(
    (e) =>
      coversUniversity(e, universityId) &&
      hasDates(e) &&
      overlaps(e.startDate, e.endDate, start, end),
  ).length;
}

const MIX_KINDS = ["academic", "cocurricular", "extracurricular", "holiday"] as const;

/**
 * Month view pie, holidays included: everything overlapping the period
 * by kind, with whole-number percentages that always add up to 100 (largest remainder). A holiday
 * counts once per entry, so one break listed for 15 campuses counts 15 times, as on the calendar.
 */
export function activityMix(events: readonly CalendarEvent[], start: DateStr, end: DateStr) {
  const counts = { academic: 0, cocurricular: 0, extracurricular: 0, holiday: 0 };
  for (const e of events) {
    if (hasDates(e) && overlaps(e.startDate, e.endDate, start, end)) counts[e.category]++;
  }
  const total = MIX_KINDS.reduce((n, k) => n + counts[k], 0);
  const exact = MIX_KINDS.map((k) => (total ? (counts[k] / total) * 100 : 0));
  const percent = exact.map(Math.floor);
  const short = total ? 100 - percent.reduce((x, y) => x + y, 0) : 0;
  MIX_KINDS.map((_, i) => i)
    .sort((x, y) => exact[y] - percent[y] - (exact[x] - percent[x]))
    .slice(0, short)
    .forEach((i) => percent[i]++);
  return {
    total,
    holidays: counts.holiday,
    activities: total - counts.holiday,
    items: MIX_KINDS.map((category, i) => ({
      category,
      count: counts[category],
      percent: percent[i],
    })),
  };
}

/** §7.1 month donut: events overlapping the period, by category, with whole-number percentages. */
export function categoryBreakdown(events: readonly CalendarEvent[], start: DateStr, end: DateStr) {
  const counts = { academic: 0, cocurricular: 0, extracurricular: 0, holiday: 0 };
  for (const e of events) {
    if (hasDates(e) && overlaps(e.startDate, e.endDate, start, end)) counts[e.category]++;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const percent = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));
  return {
    total,
    items: (Object.keys(counts) as (keyof typeof counts)[]).map((category) => ({
      category,
      count: counts[category],
      percent: percent(counts[category]),
    })),
  };
}
