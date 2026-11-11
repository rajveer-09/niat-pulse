// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Plain-language wording for dates (§6.1, §20). Never "TBD" or "N/A". Day first everywhere
 * so the format is the same on every screen: "7 Nov", "4–7 Nov", "30 Nov – 2 Dec".
 */
import { diffDays, durationDays, isoWeekday, parts } from "./dates";
import type { CalendarEvent, DateStr } from "./types";
import { weekLabel } from "./weekText";

export const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const DATES_NOT_FIXED = "Dates not fixed yet";

/** "7 Nov" */
export function formatDay(date: DateStr): string {
  const { month, day } = parts(date);
  return `${day} ${MONTH_SHORT[month - 1]}`;
}

/** "1 event", "3 events"; pass the plural when it isn't just an added s ("1 activity"). */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "Sat 7 Nov" */
export function formatDayWithWeekday(date: DateStr): string {
  const { month, day } = parts(date);
  return `${WEEKDAY_SHORT[isoWeekday(date) - 1]} ${day} ${MONTH_SHORT[month - 1]}`;
}

/**
 * Card dates (§6.1): "7 Nov" · "4–7 Nov" · "30 Nov – 2 Dec" · "Dates not fixed yet".
 * Across a year boundary the years are shown: "30 Dec 2026 – 2 Jan 2027".
 */
export function formatDateRange(start: DateStr | null, end: DateStr | null): string {
  if (!start || !end) return DATES_NOT_FIXED;
  if (start === end) return formatDay(start);
  const a = parts(start);
  const b = parts(end);
  if (a.year !== b.year) return `${formatDay(start)} ${a.year} – ${formatDay(end)} ${b.year}`;
  if (a.month === b.month) return `${a.day}–${b.day} ${MONTH_SHORT[a.month - 1]}`;
  return `${formatDay(start)} – ${formatDay(end)}`;
}

/** Dates as an event card shows them, including week-only items ("2nd week of Nov"). */
export function formatEventDates(event: CalendarEvent): string {
  if (event.datePrecision === "week" && event.startDate) return weekLabel(event.startDate);
  return formatDateRange(event.startDate, event.endDate);
}

/**
 * §6.1 progress hint relative to a day: "Starts tomorrow" · "Starts in 3 days" · "Today" ·
 * "Day 2 of 4" · "Last day" · "Ended yesterday" · "Ended 2 days ago".
 * null when there's nothing useful to add (no exact dates, or more than a week away).
 */
export function progressHint(event: CalendarEvent, day: DateStr): string | null {
  if (event.datePrecision !== "day" || !event.startDate || !event.endDate) return null;
  const { startDate: start, endDate: end } = event;
  if (day < start) {
    const n = diffDays(day, start);
    if (n === 1) return "Starts tomorrow";
    return n <= 6 ? `Starts in ${n} days` : null;
  }
  if (day > end) {
    const n = diffDays(end, day);
    return n === 1 ? "Ended yesterday" : `Ended ${n} days ago`;
  }
  if (start === end) return "Today";
  if (day === end) return "Last day";
  return `Day ${diffDays(start, day) + 1} of ${durationDays(start, end)}`;
}

/**
 * §6.5 drawer dates with weekdays: "Wed 4 – Sat 7 Nov · 4 days" · "Mon 30 Nov – Wed 2 Dec · 3 days" ·
 * "Sat 7 Nov".
 */
export function formatLongRange(start: DateStr | null, end: DateStr | null): string {
  if (!start || !end) return DATES_NOT_FIXED;
  if (start === end) return formatDayWithWeekday(start);
  const a = parts(start);
  const b = parts(end);
  const days = `${durationDays(start, end)} days`;
  const wd = (d: DateStr) => WEEKDAY_SHORT[isoWeekday(d) - 1];
  if (a.year === b.year && a.month === b.month) {
    return `${wd(start)} ${a.day} – ${wd(end)} ${b.day} ${MONTH_SHORT[b.month - 1]} · ${days}`;
  }
  return `${formatDayWithWeekday(start)} – ${formatDayWithWeekday(end)} · ${days}`;
}

/** Header date: "Sat 7 Nov 2026" (no comma, like "Sat 7 Nov"). */
export function formatHeaderDate(date: DateStr): string {
  const { year, month, day } = parts(date);
  return `${WEEKDAY_SHORT[isoWeekday(date) - 1]} ${day} ${MONTH_SHORT[month - 1]} ${year}`;
}

/** Greeting date: "Saturday, 7 November". */
export function formatGreetingDate(date: DateStr): string {
  const long = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]; // prettier-ignore
  const { month, day } = parts(date);
  return `${long[isoWeekday(date) - 1]}, ${day} ${months[month - 1]}`;
}
