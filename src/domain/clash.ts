// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §8 clash check: warns (never blocks) when a new or edited event overlaps
 * - an exam for the same batch at the same university,
 * - another event for the same batch at the same university, or
 * - an external event (anywhere).
 * Holidays are not clashes. Copies in the same multi-batch group don't clash with each other.
 */
import { overlaps } from "./dates";
import { type CalendarEvent, hasDates } from "./types";

export type ClashReason = "exam" | "external" | "same_batch";

export interface Clash<T extends CalendarEvent> {
  event: T;
  reason: ClashReason;
}

const EXAM_RE = /\b(exams?|mid ?-?[12]|mids|unit tests?|model practicals?|semester|viva)\b/i;

export function isExam(e: CalendarEvent): boolean {
  return e.category === "academic" && EXAM_RE.test(e.title);
}

function shareUniversity(a: CalendarEvent, b: CalendarEvent): boolean {
  if (a.scope === "all" || b.scope === "all") return true;
  return a.universityIds.some((id) => b.universityIds.includes(id));
}

function shareBatch(a: CalendarEvent, b: CalendarEvent): boolean {
  return a.batch === null || b.batch === null || a.batch === b.batch;
}

export function findClashes<T extends CalendarEvent>(
  candidate: CalendarEvent & { groupId?: string | null },
  existing: readonly (T & { groupId?: string | null })[],
): Clash<T>[] {
  const groupId = candidate.groupId ?? null;
  if (!hasDates(candidate) || candidate.category === "holiday") return [];
  const clashes: Clash<T>[] = [];
  for (const other of existing) {
    if (other.id === candidate.id) continue;
    if (groupId && other.groupId === groupId) continue;
    if (other.category === "holiday" || other.recordedStatus === "didnt_happen") continue;
    if (!hasDates(other)) continue;
    if (!overlaps(candidate.startDate, candidate.endDate, other.startDate, other.endDate)) continue;

    const sameGroup = shareUniversity(candidate, other) && shareBatch(candidate, other);
    if (sameGroup && isExam(other)) clashes.push({ event: other, reason: "exam" });
    else if (other.isExternal) clashes.push({ event: other, reason: "external" });
    else if (sameGroup) clashes.push({ event: other, reason: "same_batch" });
  }
  const order: Record<ClashReason, number> = { exam: 0, external: 1, same_batch: 2 };
  return clashes.sort((a, b) => order[a.reason] - order[b.reason]);
}
