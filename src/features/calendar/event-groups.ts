// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The Events page summary (user, 11 Nov 2026): events sorted into completed and not completed
 * groups, and counts by type. Pure; tested.
 */
import { eventStatus } from "@/domain/status";
import type { Category, DateStr } from "@/domain/types";

import type { PublicEvent } from "./types";

export type StatusGroup = "coming" | "ongoing" | "completed" | "to_confirm" | "missed";

export const STATUS_GROUPS: readonly StatusGroup[] = [
  "coming",
  "ongoing",
  "completed",
  "to_confirm",
  "missed",
];

export const STATUS_GROUP_LABEL: Record<StatusGroup, string> = {
  coming: "Coming up",
  ongoing: "Ongoing",
  completed: "Completed",
  to_confirm: "To confirm",
  missed: "Didn't happen",
};

/**
 * Coming up: upcoming, tentative or dates not fixed · Ongoing · Completed: marked done (for the
 * public, anything that has ended) · To confirm: ended, not marked yet (team only) · Didn't
 * happen: marked so, or moved to new dates.
 */
export function statusGroup(e: PublicEvent, today: DateStr, team: boolean): StatusGroup {
  switch (eventStatus(e, { today })) {
    case "ongoing":
      return "ongoing";
    case "done":
      return "completed";
    case "awaiting_confirmation":
      return team ? "to_confirm" : "completed";
    case "didnt_happen":
    case "rescheduled":
      return "missed";
    default:
      return "coming";
  }
}

export function statusGroupCounts(
  events: readonly PublicEvent[],
  today: DateStr,
  team: boolean,
): Record<StatusGroup, number> {
  const counts = { coming: 0, ongoing: 0, completed: 0, to_confirm: 0, missed: 0 };
  for (const e of events) counts[statusGroup(e, today, team)]++;
  return counts;
}

export function categoryCounts(events: readonly PublicEvent[]): Record<Category, number> {
  const counts = { academic: 0, cocurricular: 0, extracurricular: 0, holiday: 0 };
  for (const e of events) counts[e.category]++;
  return counts;
}
