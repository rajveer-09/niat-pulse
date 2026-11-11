// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §14.2 planning health per university × batch × period, and §7.5 batch chips.
 *
 *   academic = any Academic event in the period
 *   activity = any Co-curricular or Extracurricular event in the period
 *              (holidays and "dates not fixed" items don't count; tentative week items do)
 *   both → planned (green) · one → partly planned (amber) · neither → not planned (red)
 *   batch not switched on for the university → no chip at all
 *
 * All-campus events count for every university they cover; a null batch counts for every batch.
 */
import { overlaps } from "./dates";
import {
  appliesToBatch,
  type CalendarEvent,
  coversUniversity,
  type DateStr,
  hasDates,
} from "./types";

export type Health = "planned" | "partly" | "not_planned";

export interface UniversityBatch {
  universityId: string;
  batch: number;
  active: boolean;
}

export interface BatchHealth {
  universityId: string;
  batch: number;
  academic: boolean;
  activity: boolean;
  health: Health;
}

export interface Period {
  start: DateStr;
  end: DateStr;
}

export function healthFrom(academic: boolean, activity: boolean): Health {
  if (academic && activity) return "planned";
  if (academic || activity) return "partly";
  return "not_planned";
}

/** Health for every active university-batch, in the order given. Inactive batches are left out. */
export function planningHealth(
  universityBatches: readonly UniversityBatch[],
  events: readonly CalendarEvent[],
  period: Period,
): BatchHealth[] {
  const relevant = events.filter(
    (e) =>
      e.category !== "holiday" &&
      hasDates(e) &&
      overlaps(e.startDate, e.endDate, period.start, period.end),
  );
  return universityBatches
    .filter((ub) => ub.active)
    .map(({ universityId, batch }) => {
      let academic = false;
      let activity = false;
      for (const e of relevant) {
        if (!coversUniversity(e, universityId) || !appliesToBatch(e, batch)) continue;
        if (e.category === "academic") academic = true;
        else activity = true;
        if (academic && activity) break;
      }
      return { universityId, batch, academic, activity, health: healthFrom(academic, activity) };
    });
}

/** §7.1 "Fully planned" tile: universities whose every active batch is green. */
export function fullyPlannedUniversities(health: readonly BatchHealth[]): Set<string> {
  const byUniversity = new Map<string, boolean>();
  for (const h of health) {
    byUniversity.set(
      h.universityId,
      (byUniversity.get(h.universityId) ?? true) && h.health === "planned",
    );
  }
  return new Set([...byUniversity].filter(([, ok]) => ok).map(([id]) => id));
}

/** §7.5 summary line: "31 fully planned · 7 partly planned · 4 not planned" (worst batch wins). */
export function summariseUniversities(health: readonly BatchHealth[]): Record<Health, number> {
  const rank: Record<Health, number> = { planned: 0, partly: 1, not_planned: 2 };
  const worst = new Map<string, Health>();
  for (const h of health) {
    const current = worst.get(h.universityId);
    if (!current || rank[h.health] > rank[current]) worst.set(h.universityId, h.health);
  }
  const counts: Record<Health, number> = { planned: 0, partly: 0, not_planned: 0 };
  for (const h of worst.values()) counts[h]++;
  return counts;
}
