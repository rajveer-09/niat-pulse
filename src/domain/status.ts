// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §14.1 event status and §6.2 status pills.
 *
 * One deliberate refinement of §14.1's order: a recorded status (Done / Didn't happen /
 * Rescheduled) is checked first, so an item cancelled before its dates were fixed shows
 * "Didn't happen" rather than "Dates not fixed yet".
 */
import type { CalendarEvent, DateStr } from "./types";

export type EventStatus =
  | "upcoming"
  | "ongoing"
  | "awaiting_confirmation"
  | "done"
  | "didnt_happen"
  | "rescheduled"
  | "dates_not_fixed"
  | "tentative";

/** What public viewers see: "Awaiting confirmation" is internal and shows as "Ended" (§6.2). */
export type PublicStatus = Exclude<EventStatus, "awaiting_confirmation"> | "ended";

/** §4 rule 2: four colour meanings. */
export type StatusTone = "green" | "amber" | "red" | "grey";

export interface StatusContext {
  /** Today in IST. */
  today: DateStr;
  /** The day being looked at (Day-wise). Defaults to today. */
  day?: DateStr;
}

/**
 * Today and future days: status relative to the selected day.
 * Past days: the event's real status as of today, so it is never assumed Done (§7.2, §14.1).
 */
export function referenceDay({ today, day }: StatusContext): DateStr {
  return day === undefined || day < today ? today : day;
}

export function eventStatus(event: CalendarEvent, ctx: StatusContext): EventStatus {
  if (event.recordedStatus) return event.recordedStatus;
  if (event.datePrecision === "none" || !event.startDate || !event.endDate) {
    return "dates_not_fixed";
  }
  if (event.datePrecision === "week") return "tentative";
  const day = referenceDay(ctx);
  if (day < event.startDate) return "upcoming";
  if (day <= event.endDate) return "ongoing";
  return "awaiting_confirmation";
}

export function toPublicStatus(status: EventStatus): PublicStatus {
  return status === "awaiting_confirmation" ? "ended" : status;
}

export const STATUS_TONE: Record<EventStatus | "ended", StatusTone> = {
  upcoming: "grey",
  ongoing: "green",
  awaiting_confirmation: "amber",
  done: "grey",
  didnt_happen: "red",
  rescheduled: "grey",
  dates_not_fixed: "amber",
  tentative: "grey",
  ended: "grey",
};

/** §6.2 icon + word. Colour is never the only signal. */
export const STATUS_LABEL: Record<EventStatus | "ended", { icon: string; label: string }> = {
  upcoming: { icon: "○", label: "Upcoming" },
  ongoing: { icon: "●", label: "Ongoing" },
  awaiting_confirmation: { icon: "◔", label: "Awaiting confirmation" },
  done: { icon: "✓", label: "Done" },
  didnt_happen: { icon: "✕", label: "Didn't happen" },
  rescheduled: { icon: "↻", label: "Rescheduled" },
  dates_not_fixed: { icon: "◇", label: "Dates not fixed yet" },
  tentative: { icon: "◇", label: "Tentative" },
  ended: { icon: "✓", label: "Ended" },
};
