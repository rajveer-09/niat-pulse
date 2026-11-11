// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * What the public link may show. Team only, so left out of the public feed on
 * the server and never sent to a public viewer's browser:
 * - activities whose dates aren't fixed yet (tentative week items still show), and
 * - every heads-up note (Today's "Heads-up · dates not fixed & external", the Month rail and
 *   dashed bands).
 * Pure; tested.
 */
import type { CalendarData } from "./types";

export function publicCalendar(data: CalendarData): CalendarData {
  return {
    ...data,
    events: data.events.filter((e) => e.startDate !== null),
    notes: [],
  };
}

/**
 * One campus's public calendar: that university and the events it takes part in (all-campus
 * events included). Events shared with other campuses list only this one, so a visitor's browser
 * never receives another college's data. null for a campus that isn't on the calendar. Pure; tested.
 */
export function campusCalendar(data: CalendarData, slug: string): CalendarData | null {
  const university = data.universities.find((u) => u.slug === slug);
  if (!university) return null;
  return {
    ...data,
    universities: [university],
    events: data.events
      .filter((e) => e.scope === "all" || e.universityIds.includes(slug))
      .map((e) =>
        e.scope === "all" ? { ...e, universityIds: [] } : { ...e, universityIds: [slug] },
      ),
    notes: [],
  };
}
