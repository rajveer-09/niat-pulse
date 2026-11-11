// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §9.4 working days and quiet hours.
 * - Working days are set per university (default Monday–Saturday) and skip that university's holidays.
 * - Quiet hours 8 PM – 8 AM IST: anything due in that window waits until 8 AM.
 * India has no daylight saving, so IST is a fixed UTC+05:30.
 */
import { addDays, eachDay, isoWeekday } from "./dates";
import { type CalendarEvent, coversUniversity, type DateStr, hasDates } from "./types";

export const DEFAULT_WORKING_DAYS: readonly number[] = [1, 2, 3, 4, 5, 6];

export interface WorkingCalendar {
  /** ISO weekdays, 1 = Monday … 7 = Sunday. */
  workingDays: readonly number[];
  holidays: ReadonlySet<DateStr>;
}

export function isWorkingDay(date: DateStr, cal: WorkingCalendar): boolean {
  return cal.workingDays.includes(isoWeekday(date)) && !cal.holidays.has(date);
}

const MAX_SCAN_DAYS = 400;

/** The date `n` working days after `date` (n ≥ 1). "1 working day after an event ends" = (end, 1). */
export function addWorkingDays(date: DateStr, n: number, cal: WorkingCalendar): DateStr {
  if (!Number.isInteger(n) || n < 1) throw new RangeError("n must be a positive integer");
  if (cal.workingDays.length === 0) throw new RangeError("no working days configured");
  let d = date;
  let remaining = n;
  for (let i = 0; i < MAX_SCAN_DAYS; i++) {
    d = addDays(d, 1);
    if (isWorkingDay(d, cal) && --remaining === 0) return d;
  }
  throw new RangeError("no working day found within a year");
}

/** `date` itself if it's a working day, otherwise the next one ("the 25th or the next working day"). */
export function onOrNextWorkingDay(date: DateStr, cal: WorkingCalendar): DateStr {
  return isWorkingDay(date, cal) ? date : addWorkingDays(date, 1, cal);
}

/** Holiday dates for one university, from holiday events (all-campus holidays included). */
export function holidaysForUniversity(
  events: readonly CalendarEvent[],
  universityId: string,
): Set<DateStr> {
  const days = new Set<DateStr>();
  for (const e of events) {
    if (e.category !== "holiday" || e.datePrecision !== "day" || !hasDates(e)) continue;
    if (!coversUniversity(e, universityId)) continue;
    for (const d of eachDay(e.startDate, e.endDate)) days.add(d);
  }
  return days;
}

// ---------- Quiet hours ----------

const IST_OFFSET_MS = 330 * 60_000;

export interface QuietHours {
  /** Hour (IST, 0–23) quiet hours start, default 20 (8 PM). */
  startHour: number;
  /** Hour (IST, 0–23) quiet hours end, default 8 (8 AM). */
  endHour: number;
}

export const DEFAULT_QUIET_HOURS: QuietHours = { startHour: 20, endHour: 8 };

/** The instant for a wall-clock time in IST. */
export function istInstant(date: DateStr, hour: number, minute = 0): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour, minute) - IST_OFFSET_MS);
}

/** If `instant` falls in quiet hours, the moment they end; otherwise `instant` unchanged. */
export function deferForQuietHours(instant: Date, quiet: QuietHours = DEFAULT_QUIET_HOURS): Date {
  const local = new Date(instant.getTime() + IST_OFFSET_MS);
  const today = local.toISOString().slice(0, 10);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const start = quiet.startHour * 60;
  const end = quiet.endHour * 60;
  // Quiet hours wrap past midnight when start > end (20:00 → 08:00).
  const wraps = start > end;
  const inQuiet = wraps ? minutes >= start || minutes < end : minutes >= start && minutes < end;
  if (!inQuiet) return instant;
  const endsTomorrow = wraps && minutes >= start;
  return istInstant(endsTomorrow ? addDays(today, 1) : today, quiet.endHour);
}
