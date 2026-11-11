// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * "Sundays are holidays" (admin setting). When it's on, every Sunday shows as a
 * holiday at every campus. It's a rule, not stored holidays, so nothing stops anyone adding an
 * activity or a class on a Sunday: those show as usual, beside the Sunday label. Pure; tested.
 */
import { isoWeekday } from "./dates";
import type { DateStr } from "./types";

export const SUNDAY_HOLIDAY = "Sunday holiday";

export function isSundayOff(date: DateStr, sundaysOff: boolean): boolean {
  return sundaysOff && isoWeekday(date) === 7;
}
