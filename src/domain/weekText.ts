// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Week-level dates (§8 "Week only", §15.4): "2nd week of Nov", "Nov 3rd week", "week 2 of December".
 *
 * Week n of a month = days 1–7, 8–14, 15–21, 22–28, 29–end (plan §7 question 3). A 5th week exists
 * only in months with 29+ days.
 */
import { daysInMonth, makeDate, parts } from "./dates";
import type { DateStr } from "./types";

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
}; // prettier-ignore

const ORDINALS: Record<string, number> = {
  "1st": 1, first: 1, "2nd": 2, second: 2, "3rd": 3, third: 3, "4th": 4, fourth: 4,
  "5th": 5, fifth: 5,
}; // prettier-ignore

const ORDINAL_NAMES = ["1st", "2nd", "3rd", "4th", "5th"] as const;
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; // prettier-ignore

export interface WeekRange {
  year: number;
  month: number;
  week: number;
  start: DateStr;
  end: DateStr;
}

/** The days covered by week `week` of a month, or null if that week doesn't exist. */
export function weekRange(year: number, month: number, week: number): WeekRange | null {
  if (!Number.isInteger(week) || week < 1 || week > 5) return null;
  const dim = daysInMonth(year, month);
  const first = 7 * (week - 1) + 1;
  if (first > dim) return null;
  return {
    year,
    month,
    week,
    start: makeDate(year, month, first),
    end: makeDate(year, month, Math.min(7 * week, dim)),
  };
}

/** "2nd week of Nov" for the start date of a week range. */
export function weekLabel(start: DateStr): string {
  const { month, day } = parts(start);
  const week = Math.min(Math.floor((day - 1) / 7) + 1, 5);
  return `${ORDINAL_NAMES[week - 1]} week of ${MONTH_SHORT[month - 1]}`;
}

/**
 * Parse week-level text. Returns null when it isn't week text, or when it's ambiguous
 * ("Nov 3rd week or Dec 1st week" names two months, so it stays a note, not an event).
 *
 * Without an explicit year, the year is the one that puts the month nearest the reference date
 * (looking up to 2 months back and 9 ahead): with reference Nov 2026, "Jan" means Jan 2027.
 */
export function parseWeekText(text: string, reference: DateStr): WeekRange | null {
  const s = text.toLowerCase().replace(/[.,]/g, " ");
  if (!/\b(week|wk)s?\b/.test(s)) return null;

  const monthMatches = [...s.matchAll(/\b([a-z]+)\b/g)]
    .map((m) => MONTHS[m[1]])
    .filter((m): m is number => m !== undefined);
  if (new Set(monthMatches).size !== 1) return null;
  const month = monthMatches[0];

  const ordinal = [...s.matchAll(/\b(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth)\b/g)];
  const numbered = [...s.matchAll(/\b(?:week|wk)\s*(?:no\.?\s*)?([1-5])\b/g)];
  const weeks = new Set([
    ...ordinal.map((m) => ORDINALS[m[1]]),
    ...numbered.map((m) => Number(m[1])),
  ]);
  if (weeks.size !== 1) return null;
  const week = [...weeks][0];

  const yearMatch = /\b(20\d{2})\b/.exec(s);
  let year: number;
  if (yearMatch) {
    year = Number(yearMatch[1]);
  } else {
    const ref = parts(reference);
    const diff = month - ref.month;
    year = diff < -2 ? ref.year + 1 : diff > 9 ? ref.year - 1 : ref.year;
  }
  return weekRange(year, month, week);
}
