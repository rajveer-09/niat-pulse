// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §14.3 background items: long-running or all-campus items take one line, not a card per campus.
 *
 *   background = lasts more than 14 days
 *             OR (covers several universities AND lasts more than 3 days)
 */
import { durationDays } from "./dates";
import { type CalendarEvent, hasDates } from "./types";

export function coversSeveralUniversities(e: CalendarEvent): boolean {
  return e.scope === "all" || e.universityIds.length > 1;
}

export function isBackground(e: CalendarEvent): boolean {
  if (!hasDates(e)) return false;
  const days = durationDays(e.startDate, e.endDate);
  return days > 14 || (coversSeveralUniversities(e) && days > 3);
}

/**
 * Split events for Today's snapshot and Day-wise. When one university is selected, background
 * items show as normal cards (§6.7), so pass `universitySelected: true` to keep them in `main`.
 */
export function splitBackground<T extends CalendarEvent>(
  events: readonly T[],
  universitySelected = false,
): { main: T[]; background: T[] } {
  if (universitySelected) return { main: [...events], background: [] };
  const main: T[] = [];
  const background: T[] = [];
  for (const e of events) (isBackground(e) ? background : main).push(e);
  return { main, background };
}
