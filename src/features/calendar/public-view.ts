// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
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
