// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Date arithmetic on "YYYY-MM-DD" strings. Internally uses UTC midnight so no local time zone or
 * daylight-saving rule can shift a day. ISO strings compare correctly with < and >.
 */
import type { DateStr } from "./types";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

export function makeDate(year: number, month: number, day: number): DateStr {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** True only for real calendar dates in "YYYY-MM-DD" form (rejects 2026-02-30). */
export function isDateStr(value: unknown): value is DateStr {
  if (typeof value !== "string") return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

export function parts(date: DateStr): { year: number; month: number; day: number } {
  const m = DATE_RE.exec(date);
  if (!m) throw new RangeError(`Not a YYYY-MM-DD date: ${date}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

function toMs(date: DateStr): number {
  const { year, month, day } = parts(date);
  return Date.UTC(year, month - 1, day);
}

function fromMs(ms: number): DateStr {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: DateStr, days: number): DateStr {
  return fromMs(toMs(date) + days * DAY_MS);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffDays(a: DateStr, b: DateStr): number {
  return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}

/** Inclusive length: "Nov 4 – 7" is 4 days. */
export function durationDays(start: DateStr, end: DateStr): number {
  return diffDays(start, end) + 1;
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: DateStr): number {
  const d = new Date(toMs(date)).getUTCDay();
  return d === 0 ? 7 : d;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** "2026-11-08" → "2026-11" */
export function monthOf(date: DateStr): string {
  return date.slice(0, 7);
}

/** First and last day of a "YYYY-MM" month. */
export function monthRange(month: string): { start: DateStr; end: DateStr } {
  const [y, m] = month.split("-").map(Number);
  return { start: makeDate(y, m, 1), end: makeDate(y, m, daysInMonth(y, m)) };
}

/** Every date from start to end inclusive. */
export function eachDay(start: DateStr, end: DateStr): DateStr[] {
  const n = durationDays(start, end);
  return Array.from({ length: Math.max(n, 0) }, (_, i) => addDays(start, i));
}

/** Do two inclusive ranges share at least one day? */
export function overlaps(aStart: DateStr, aEnd: DateStr, bStart: DateStr, bEnd: DateStr): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function minDate(a: DateStr, b: DateStr): DateStr {
  return a < b ? a : b;
}

export function maxDate(a: DateStr, b: DateStr): DateStr {
  return a > b ? a : b;
}
