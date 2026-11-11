// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Student "My campus" helpers (UI_REVAMP_PLAN.md §4): next holiday, next exam, long weekends.
 * Pure; unit tested.
 */
import { isExam } from "@/domain/clash";
import { addDays, diffDays, eachDay, isoWeekday } from "@/domain/dates";
import { appliesToBatch, coversUniversity, type DateStr, hasDates } from "@/domain/types";

import type { PublicEvent } from "./types";

/** The next day (today or later) with a holiday, and the holidays on it. */
export function nextHoliday(events: readonly PublicEvent[], today: DateStr, slug?: string) {
  const holidays = events.filter(
    (e) =>
      e.category === "holiday" &&
      e.datePrecision === "day" &&
      hasDates(e) &&
      e.endDate! >= today &&
      (!slug || coversUniversity(e, slug)),
  );
  if (holidays.length === 0) return null;
  const date = holidays.reduce((d, e) => {
    const start = e.startDate! < today ? today : e.startDate!;
    return start < d ? start : d;
  }, "9999-12-31");
  const on = holidays.filter((e) => e.startDate! <= date && date <= e.endDate!);
  const campuses = on.some((e) => e.scope === "all")
    ? null
    : new Set(on.flatMap((e) => e.universityIds)).size;
  return {
    date,
    inDays: diffDays(today, date),
    titles: [...new Set(on.map((e) => e.title))],
    campuses,
  };
}

/** The next exam for a campus and batch, starting today or later. */
export function nextExam(
  events: readonly PublicEvent[],
  today: DateStr,
  slug: string,
  batch: number | null,
) {
  const exams = events
    .filter(
      (e) =>
        isExam(e) &&
        e.datePrecision === "day" &&
        e.startDate! >= today &&
        coversUniversity(e, slug) &&
        (batch === null || appliesToBatch(e, batch)),
    )
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!));
  const e = exams[0];
  return e ? { event: e, inDays: diffDays(today, e.startDate!) } : null;
}

export interface LongWeekend {
  start: DateStr;
  end: DateStr;
  days: number;
  holidays: string[];
}

/**
 * Runs of 3 or more days off in a row (non-working days plus holidays) that include at least one
 * holiday, from `from` to `to`. Uses the university's own working days (§9.4).
 */
export function longWeekends(
  events: readonly PublicEvent[],
  slug: string,
  workingDays: readonly number[],
  from: DateStr,
  to: DateStr,
): LongWeekend[] {
  const holidayTitle = new Map<DateStr, string>();
  for (const e of events) {
    if (
      e.category !== "holiday" ||
      e.datePrecision !== "day" ||
      !hasDates(e) ||
      !coversUniversity(e, slug)
    )
      continue;
    for (const d of eachDay(e.startDate!, e.endDate!))
      if (!holidayTitle.has(d)) holidayTitle.set(d, e.title);
  }
  const off = (d: DateStr) => holidayTitle.has(d) || !workingDays.includes(isoWeekday(d));
  const out: LongWeekend[] = [];
  let d = from;
  // Start a run that may have begun before `from`
  while (off(addDays(d, -1)) && diffDays(addDays(d, -1), from) < 6) d = addDays(d, -1);
  while (d <= to) {
    if (!off(d)) {
      d = addDays(d, 1);
      continue;
    }
    const start = d;
    while (off(addDays(d, 1))) d = addDays(d, 1);
    const days = eachDay(start, d);
    const titles = [
      ...new Set(days.map((x) => holidayTitle.get(x)).filter((t): t is string => !!t)),
    ];
    if (days.length >= 3 && titles.length > 0 && d >= from)
      out.push({ start, end: d, days: days.length, holidays: titles });
    d = addDays(d, 1);
  }
  return out;
}
