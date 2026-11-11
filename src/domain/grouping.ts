// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §6.8 / §14.4: holidays on the same day at several campuses become one card
 * ("Holiday · 6 campuses"). A holiday at a single campus stays a normal card.
 */
import type { CalendarEvent } from "./types";

export type DayCard<T extends CalendarEvent> =
  | { kind: "event"; event: T }
  | {
      kind: "holiday_group";
      events: T[];
      /** Distinct universities covered, unless `allCampuses`. */
      universityIds: string[];
      allCampuses: boolean;
    };

export function groupHolidays<T extends CalendarEvent>(eventsOnDay: readonly T[]): DayCard<T>[] {
  const holidays = eventsOnDay.filter((e) => e.category === "holiday");
  const allCampuses = holidays.some((e) => e.scope === "all");
  const universityIds = [...new Set(holidays.flatMap((e) => e.universityIds))];
  const grouped = holidays.length > 0 && (allCampuses || universityIds.length > 1);

  if (!grouped) return eventsOnDay.map((event) => ({ kind: "event", event }));

  const cards: DayCard<T>[] = [];
  let groupPlaced = false;
  for (const event of eventsOnDay) {
    if (event.category !== "holiday") {
      cards.push({ kind: "event", event });
    } else if (!groupPlaced) {
      cards.push({ kind: "holiday_group", events: holidays, universityIds, allCampuses });
      groupPlaced = true;
    }
  }
  return cards;
}
