// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * What each screen shows, worked out from the (already filtered) events. Pure functions, unit tested.
 */
import { isBackground, splitBackground } from "@/domain/background";
import { isOnDay } from "@/domain/counts";
import {
  addDays,
  daysInMonth,
  diffDays,
  eachDay,
  isoWeekday,
  maxDate,
  minDate,
  monthRange,
  overlaps,
  parts,
} from "@/domain/dates";
import { type DayCard, groupHolidays } from "@/domain/grouping";
import { type Category, CATEGORY_LABELS, type DateStr, hasDates } from "@/domain/types";

import type { PublicEvent, PublicNote } from "./types";

export const ALL_CAMPUSES = "All campuses";

/** Display name for where an event is: one university, "Aurora, NIU", or "All campuses". */
export function placeLabel(e: PublicEvent, name: (slug: string) => string, max = 2): string {
  if (e.scope === "all") return ALL_CAMPUSES;
  const names = e.universityIds.map(name);
  return names.length <= max
    ? names.join(", ")
    : `${names.slice(0, max).join(", ")} +${names.length - max}`;
}

/** Events running on a day: exact-date items, plus tentative week items whose week includes it. */
export function eventsOnDay<T extends PublicEvent>(events: readonly T[], day: DateStr): T[] {
  return events.filter(
    (e) =>
      isOnDay(e, day) || (e.datePrecision === "week" && e.startDate! <= day && day <= e.endDate!),
  );
}

/** §7.1 order for Happening now: events ending today first, then university A–Z. */
export function sortHappeningNow<T extends PublicEvent>(
  events: readonly T[],
  today: DateStr,
  name: (slug: string) => string,
): T[] {
  return [...events].sort((a, b) => {
    const endsA = a.endDate === today ? 0 : 1;
    const endsB = b.endDate === today ? 0 : 1;
    return (
      endsA - endsB ||
      placeLabel(a, name).localeCompare(placeLabel(b, name)) ||
      a.title.localeCompare(b.title)
    );
  });
}

export function universitiesCovered(
  events: readonly PublicEvent[],
  totalUniversities: number,
): number {
  if (events.some((e) => e.scope === "all")) return totalUniversities;
  return new Set(events.flatMap((e) => e.universityIds)).size;
}

export interface DaySummary<T extends PublicEvent> {
  date: DateStr;
  count: number;
  cards: DayCard<T>[];
}

export interface TodaySnapshot<T extends PublicEvent> {
  /** Exact-date events running today, background items left out (§7.1 Happening now tile). */
  happening: T[];
  background: T[];
  universities: number;
  /** Cards for Happening now: holidays grouped, ending today first, then A–Z. */
  cards: DayCard<T>[];
  /** Events *starting* tomorrow through today + 7 (§7.1 Next 7 days tile). */
  startingNext7: number;
  /** One row per day, tomorrow onwards, for "Coming up · next 7 days". */
  next7: DaySummary<T>[];
  /** When nothing runs today: the next day that has activities. */
  nextBusyDay: DaySummary<T> | null;
}

export function todaySnapshot<T extends PublicEvent>(
  events: readonly T[],
  today: DateStr,
  opts: {
    name: (slug: string) => string;
    universitySelected: boolean;
    totalUniversities: number;
    horizonEnd: DateStr;
  },
): TodaySnapshot<T> {
  const running = events.filter((e) => isOnDay(e, today));
  const { main, background } = splitBackground(running, opts.universitySelected);
  const sorted = sortHappeningNow(main, today, opts.name);

  const day = (date: DateStr): DaySummary<T> => {
    const on = events.filter(
      (e) => isOnDay(e, date) && (opts.universitySelected || !isBackground(e)),
    );
    return { date, count: on.length, cards: groupHolidays(sortHappeningNow(on, date, opts.name)) };
  };
  const next7 = Array.from({ length: 7 }, (_, i) => day(addDays(today, i + 1)));

  let nextBusyDay: DaySummary<T> | null = null;
  if (main.length === 0) {
    for (let d = addDays(today, 1); d <= opts.horizonEnd; d = addDays(d, 1)) {
      const s = day(d);
      if (s.count > 0) {
        nextBusyDay = s;
        break;
      }
    }
  }

  const tomorrow = addDays(today, 1);
  const weekOut = addDays(today, 7);
  return {
    happening: main,
    background,
    universities: universitiesCovered(main, opts.totalUniversities),
    cards: groupHolidays(sorted),
    startingNext7: events.filter(
      (e) => e.datePrecision === "day" && e.startDate! >= tomorrow && e.startDate! <= weekOut,
    ).length,
    next7,
    nextBusyDay,
  };
}

// ---------- Day-wise grouping (§7.2) ----------

export type GroupBy = "university" | "category" | "batch";

export interface EventGroup<T> {
  key: string;
  label: string;
  events: T[];
}

export function groupEvents<T extends PublicEvent>(
  events: readonly T[],
  by: GroupBy,
  name: (slug: string) => string,
): EventGroup<T>[] {
  const groups = new Map<string, EventGroup<T>>();
  const add = (key: string, label: string, e: T) => {
    const g = groups.get(key) ?? { key, label, events: [] };
    g.events.push(e);
    groups.set(key, g);
  };
  for (const e of events) {
    if (by === "category") add(e.category, CATEGORY_LABELS[e.category], e);
    else if (by === "batch")
      add(
        e.batch === null ? "all" : String(e.batch),
        e.batch === null ? "All batches" : `Batch ${e.batch}`,
        e,
      );
    else if (e.scope === "all") add("~all", ALL_CAMPUSES, e);
    else for (const slug of e.universityIds) add(slug, name(slug), e);
  }
  const order: Record<string, number> = {
    "~all": -1,
    all: -1,
    academic: 0,
    cocurricular: 1,
    extracurricular: 2,
    holiday: 3,
  };
  return [...groups.values()].sort(
    (a, b) =>
      (order[a.key] ?? 10) - (order[b.key] ?? 10) ||
      a.label.localeCompare(b.label, undefined, { numeric: true }),
  );
}

// ---------- Month view (§7.3) ----------

export interface GridDay {
  date: DateStr;
  inMonth: boolean;
}

/** Calendar weeks covering a month, starting on Monday (1) or Sunday (7). */
export function monthWeeks(month: string, weekStart: 1 | 7 = 1): GridDay[][] {
  const { start, end } = monthRange(month);
  const lead = (isoWeekday(start) - weekStart + 7) % 7;
  let d = addDays(start, -lead);
  const weeks: GridDay[][] = [];
  while (d <= end) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => ({
        date: addDays(d, i),
        inMonth: addDays(d, i).slice(0, 7) === month,
      })),
    );
    d = addDays(d, 7);
  }
  return weeks;
}

export interface DayDensity {
  total: number;
  byCategory: Record<Category, number>;
  /** Campuses with a holiday that day ("Holiday ×6"). */
  holidayCampuses: number;
  holidayAllCampuses: boolean;
}

/** All-universities mode: counts per day by category; background items left out (§7.3). */
export function dayDensity(
  events: readonly PublicEvent[],
  days: readonly DateStr[],
): Map<DateStr, DayDensity> {
  const out = new Map<DateStr, DayDensity>();
  const exact = events.filter((e) => e.datePrecision === "day" && hasDates(e) && !isBackground(e));
  for (const date of days) {
    const on = exact.filter((e) => e.startDate! <= date && date <= e.endDate!);
    const byCategory = { academic: 0, cocurricular: 0, extracurricular: 0, holiday: 0 };
    for (const e of on) byCategory[e.category]++;
    const holidays = on.filter((e) => e.category === "holiday");
    out.set(date, {
      total: on.length,
      byCategory,
      holidayCampuses: new Set(holidays.flatMap((e) => e.universityIds)).size,
      holidayAllCampuses: holidays.some((e) => e.scope === "all"),
    });
  }
  return out;
}

export interface BarSegment<T> {
  event: T;
  /** Column 0–6 within the week. */
  start: number;
  span: number;
  lane: number;
  /** The bar continues from the previous week / into the next. */
  continuesLeft: boolean;
  continuesRight: boolean;
}

/**
 * One-university mode: event bars that run across the days they cover (§7.3), packed into lanes.
 * Longer events take the top lanes so short ones fill the gaps.
 */
export function weekBars<T extends PublicEvent>(
  events: readonly T[],
  week: readonly GridDay[],
): BarSegment<T>[] {
  const first = week[0].date;
  const last = week[6].date;
  const inWeek = events
    .filter(
      (e) =>
        e.datePrecision === "day" && hasDates(e) && overlaps(e.startDate!, e.endDate!, first, last),
    )
    .map((event) => {
      const s = maxDate(event.startDate!, first);
      const t = minDate(event.endDate!, last);
      return {
        event,
        start: diffDays(first, s),
        span: diffDays(s, t) + 1,
        continuesLeft: event.startDate! < first,
        continuesRight: event.endDate! > last,
      };
    })
    .sort(
      (a, b) => a.start - b.start || b.span - a.span || a.event.title.localeCompare(b.event.title),
    );

  const laneEnds: number[] = []; // last occupied column per lane
  return inWeek.map((seg) => {
    let lane = laneEnds.findIndex((end) => end < seg.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = seg.start + seg.span - 1;
    return { ...seg, lane };
  });
}

/** How many bars are hidden on each day of the week when only `maxLanes` lanes are drawn. */
export function hiddenPerDay(segments: readonly BarSegment<unknown>[], maxLanes: number): number[] {
  const hidden = Array(7).fill(0);
  for (const s of segments) {
    if (s.lane < maxLanes) continue;
    for (let c = s.start; c < s.start + s.span; c++) hidden[c]++;
  }
  return hidden;
}

/**
 * Tentative week items and week-level notes overlapping a week row: dashed bands (§7.3).
 * Items with the same title and week merge into one band ("Hackathon · 8 campuses") so the month
 * never fills up with copies.
 */
export function weekBands<E extends PublicEvent>(
  events: readonly E[],
  notes: readonly PublicNote[],
  week: readonly GridDay[],
) {
  const first = week[0].date;
  const last = week[6].date;
  const merged = new Map<
    string,
    { id: string; title: string; startDate: DateStr; endDate: DateStr; events: E[] }
  >();
  for (const e of events) {
    if (e.datePrecision !== "week" || !overlaps(e.startDate!, e.endDate!, first, last)) continue;
    const key = `${e.title.toLowerCase()}|${e.startDate}|${e.endDate}`;
    const band = merged.get(key) ?? {
      id: e.id,
      title: e.title,
      startDate: e.startDate!,
      endDate: e.endDate!,
      events: [],
    };
    band.events.push(e);
    merged.set(key, band);
  }
  for (const n of notes) {
    if (n.hasEvent || !n.startDate || !n.endDate || diffDays(n.startDate, n.endDate) > 6) continue;
    if (!overlaps(n.startDate, n.endDate, first, last)) continue;
    merged.set(`note|${n.id}`, {
      id: n.id,
      title: n.title,
      startDate: n.startDate,
      endDate: n.endDate,
      events: [],
    });
  }
  return [...merged.values()].map((b) => ({
    ...b,
    campuses: new Set(b.events.flatMap((e) => (e.scope === "all" ? ["*"] : e.universityIds))).size,
    start: diffDays(first, maxDate(b.startDate, first)),
    span: diffDays(maxDate(b.startDate, first), minDate(b.endDate, last)) + 1,
  }));
}

/**
 * §7.3 right rail "Not on the calendar yet": that month's items with no dates. Undated notes show
 * every month; month-level notes (e.g. NIDAR · January) only in their month.
 */
export function notOnCalendarYet<T extends PublicEvent>(
  events: readonly T[],
  notes: readonly PublicNote[],
  month: string,
) {
  const { start, end } = monthRange(month);
  const groups = new Map<string, { title: string; events: T[] }>();
  for (const e of events) {
    if (e.datePrecision !== "none") continue;
    const key = e.title.toLowerCase();
    const g = groups.get(key) ?? { title: e.title, events: [] };
    g.events.push(e);
    groups.set(key, g);
  }
  const railNotes = notes.filter((n) => {
    if (n.hasEvent) return false;
    if (!n.startDate || !n.endDate) return true;
    return diffDays(n.startDate, n.endDate) > 6 && overlaps(n.startDate, n.endDate, start, end);
  });
  return {
    groups: [...groups.values()].sort(
      (a, b) => b.events.length - a.events.length || a.title.localeCompare(b.title),
    ),
    notes: railNotes,
  };
}

// ---------- Events list (§7.4) ----------

export type Period = "week" | "month" | "horizon";

export function periodRange(
  period: Period,
  today: DateStr,
  horizon: { start: DateStr; end: DateStr },
  weekStart: 1 | 7 = 1,
) {
  if (period === "week") {
    const start = addDays(today, -((isoWeekday(today) - weekStart + 7) % 7));
    return { start, end: addDays(start, 6) };
  }
  if (period === "month") return monthRange(today.slice(0, 7));
  return { start: horizon.start, end: horizon.end };
}

export interface WeekGroup<T> {
  start: DateStr;
  end: DateStr;
  events: T[];
}

/** Group events by the week they start in (undated last), for the Events list's sticky headers. */
export function groupByWeek<T extends PublicEvent>(
  events: readonly T[],
  weekStart: 1 | 7 = 1,
): { weeks: WeekGroup<T>[]; undated: T[] } {
  const weeks = new Map<DateStr, WeekGroup<T>>();
  const undated: T[] = [];
  for (const e of events) {
    if (!e.startDate) {
      undated.push(e);
      continue;
    }
    const start = addDays(e.startDate, -((isoWeekday(e.startDate) - weekStart + 7) % 7));
    const g = weeks.get(start) ?? { start, end: addDays(start, 6), events: [] };
    g.events.push(e);
    weeks.set(start, g);
  }
  return { weeks: [...weeks.values()].sort((a, b) => a.start.localeCompare(b.start)), undated };
}

/** "Sun 8" style label pieces, and whether a date is a weekend. */
export function dayLabel(date: DateStr) {
  const w = isoWeekday(date);
  return {
    weekday: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][w - 1],
    day: parts(date).day,
    weekend: w >= 6,
  };
}

export function monthLabel(month: string, style: "long" | "short" = "long") {
  const [y, m] = month.split("-").map(Number);
  const long = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return style === "long" ? `${long[m - 1]} ${y}` : long[m - 1].slice(0, 3);
}

export { daysInMonth };

export interface DayStrip {
  /** Consecutive days from a Monday. Phones show the first 7, tablets 14, desktops all 21. */
  days: DateStr[];
  /** Weeks moved from the selected day's week, after clamping to the horizon. */
  weeks: number;
  canBack: boolean;
  canForward: boolean;
}

/**
 * §7.2 Day-wise strip: a fixed row of days (no sideways scrolling) that ‹ › move a week at a
 * time. It starts on the selected day's Monday, moved `weeks` weeks, and never leaves the horizon.
 */
export function dayStrip(
  selected: DateStr,
  weeks: number,
  horizon: { start: DateStr; end: DateStr },
  size = 21,
): DayStrip {
  const monday = (d: DateStr) => addDays(d, 1 - isoWeekday(d));
  const home = monday(selected);
  const first = monday(horizon.start);
  const last = monday(horizon.end);
  let start = addDays(home, 7 * weeks);
  if (start < first) start = first;
  if (start > last) start = last;
  return {
    days: Array.from({ length: size }, (_, i) => addDays(start, i)),
    weeks: diffDays(home, start) / 7,
    canBack: start > first,
    canForward: start < last,
  };
}

export type Checkpoint = "done" | "today" | "upcoming";

/**
 * A multi-day event's checkpoints for its card: one per day, done before `ref`, today on it,
 * upcoming after, and how far along the line is (0 to 1). Null for one-day, tentative or long
 * (over 10 days) events, which keep the plain bar.
 */
export function dayCheckpoints(
  e: PublicEvent,
  ref: DateStr,
): { points: Checkpoint[]; reached: number } | null {
  if (e.datePrecision !== "day" || !e.startDate || !e.endDate) return null;
  const days = eachDay(e.startDate, e.endDate);
  if (days.length < 2 || days.length > 10) return null;
  const points = days.map((d): Checkpoint => (d < ref ? "done" : d === ref ? "today" : "upcoming"));
  const reached =
    ref <= e.startDate ? 0 : ref >= e.endDate ? 1 : diffDays(e.startDate, ref) / (days.length - 1);
  return { points, reached };
}
