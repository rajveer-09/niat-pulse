// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §7.5 University-wise rows and the university page. Pure; unit tested.
 */
import { countForUniversity } from "@/domain/counts";
import { diffDays, overlaps } from "@/domain/dates";
import { type BatchHealth, type Health, planningHealth, type Period } from "@/domain/health";
import {
  appliesToBatch,
  type Category,
  coversUniversity,
  type DateStr,
  hasDates,
} from "@/domain/types";

import type { EventMeta, PublicEvent, PublicUniversity } from "./types";

export interface UniversityRow {
  slug: string;
  name: string;
  batches: BatchHealth[];
  /** The worst batch (red > amber > green); null when the university has no batches switched on. */
  worst: Health | null;
  eventCount: number;
  byCategory: Record<Category, number>;
  /**
   * Per batch: how many academic items and activities (co-curricular + extracurricular) fall in
   * the period. The same events planning health looks at (dated, holidays left out), so a 0 here
   * is exactly what makes a batch partly or not planned. Over "3 months" the counts add up.
   */
  batchCounts: Record<number, PlanCounts>;
  lastUpdated: string | null;
  /** Not updated for more than 7 days (§7.5: amber ⚠). */
  stale: boolean;
}

export interface PlanCounts {
  academic: number;
  activities: number;
  /** Holiday entries in the period. Not part of planning health. */
  holidays: number;
}

/** The university's own totals for the period, across all its batches. */
export const rowCounts = (r: Pick<UniversityRow, "byCategory">): PlanCounts => ({
  academic: r.byCategory.academic,
  activities: r.byCategory.cocurricular + r.byCategory.extracurricular,
  holidays: r.byCategory.holiday,
});

const RANK: Record<Health, number> = { not_planned: 0, partly: 1, planned: 2 };

export function universityRows(input: {
  universities: readonly PublicUniversity[];
  events: readonly PublicEvent[];
  meta: Record<string, EventMeta>;
  period: Period;
  now: Date;
}): UniversityRow[] {
  const { universities, events, meta, period, now } = input;
  const batches = universities.flatMap((u) =>
    u.batches.map((batch) => ({ universityId: u.slug, batch, active: true })),
  );
  const health = planningHealth(batches, events, period);
  return universities.map((u) => {
    const mineBatches = health.filter((h) => h.universityId === u.slug);
    const inPeriod = events.filter(
      (e) =>
        coversUniversity(e, u.slug) &&
        hasDates(e) &&
        overlaps(e.startDate, e.endDate, period.start, period.end),
    );
    const byCategory = { academic: 0, cocurricular: 0, extracurricular: 0, holiday: 0 };
    for (const e of inPeriod) byCategory[e.category]++;
    let lastUpdated: string | null = null;
    for (const e of events) {
      if (e.scope === "all" || !e.universityIds.includes(u.slug)) continue;
      const t = meta[e.id]?.updatedAt;
      if (t && (!lastUpdated || t > lastUpdated)) lastUpdated = t;
    }
    const worst = worstOf(mineBatches);
    const batchCounts: Record<number, PlanCounts> = {};
    for (const b of u.batches) {
      const c = { academic: 0, activities: 0, holidays: 0 };
      for (const e of inPeriod) {
        if (!appliesToBatch(e, b)) continue;
        if (e.category === "holiday") c.holidays++;
        else if (e.category === "academic") c.academic++;
        else c.activities++;
      }
      batchCounts[b] = c;
    }
    return {
      slug: u.slug,
      name: u.name,
      batches: mineBatches,
      worst,
      eventCount: countForUniversity(events, u.slug, period.start, period.end),
      byCategory,
      batchCounts,
      lastUpdated,
      stale: lastUpdated ? now.getTime() - new Date(lastUpdated).getTime() > 7 * 86_400_000 : true,
    };
  });
}

export type UniversitySort = "attention" | "az" | "most" | "fewest";

export function sortRows(rows: readonly UniversityRow[], sort: UniversitySort): UniversityRow[] {
  const r = [...rows];
  const az = (a: UniversityRow, b: UniversityRow) => a.name.localeCompare(b.name);
  if (sort === "az") return r.sort(az);
  if (sort === "most") return r.sort((a, b) => b.eventCount - a.eventCount || az(a, b));
  if (sort === "fewest") return r.sort((a, b) => a.eventCount - b.eventCount || az(a, b));
  return r.sort(
    (a, b) => (a.worst ? RANK[a.worst] : 3) - (b.worst ? RANK[b.worst] : 3) || az(a, b),
  );
}

/** The global filters as they apply here: one university, one batch, or a name search. */
export interface RowFilter {
  uni: string | null;
  batch: number | null;
  q: string;
}

const worstOf = (batches: readonly BatchHealth[]): Health | null =>
  batches.length
    ? batches.reduce<Health>((w, b) => (RANK[b.health] < RANK[w] ? b.health : w), "planned")
    : null;

/**
 * Narrows the rows to the global filters. A batch filter keeps only universities running that
 * batch and judges them on it alone; the search matches university names.
 */
export function filterRows(rows: readonly UniversityRow[], f: RowFilter): UniversityRow[] {
  const q = f.q.trim().toLowerCase();
  return rows.flatMap((r) => {
    if (f.uni && r.slug !== f.uni) return [];
    if (q && !r.name.toLowerCase().includes(q)) return [];
    if (f.batch === null) return [r];
    const batches = r.batches.filter((b) => b.batch === f.batch);
    return batches.length ? [{ ...r, batches, worst: worstOf(batches) }] : [];
  });
}

/**
 * Splits rows into what needs planning (not planned first, then partly), what's fully planned,
 * and universities with no batch switched on. Each group keeps the chosen order inside it.
 */
export function groupRows(
  rows: readonly UniversityRow[],
  sort: Exclude<UniversitySort, "attention">,
) {
  const sorted = sortRows(rows, sort);
  return {
    needs: sorted
      .filter((r) => r.worst === "not_planned" || r.worst === "partly")
      .sort((a, b) => RANK[a.worst!] - RANK[b.worst!]),
    planned: sorted.filter((r) => r.worst === "planned"),
    unset: sorted.filter((r) => r.worst === null),
  };
}

export function summarise(rows: readonly UniversityRow[]): Record<Health, number> {
  const out: Record<Health, number> = { planned: 0, partly: 0, not_planned: 0 };
  for (const r of rows) if (r.worst) out[r.worst]++;
  return out;
}

/** §7.5 plain-language reason for a batch chip. */
export function healthReason(h: BatchHealth, monthName: string): string | null {
  if (h.health === "planned") return null;
  if (!h.academic && !h.activity)
    return `Nothing on the calendar for Batch ${h.batch} in ${monthName} yet.`;
  if (!h.activity) return `No co-curricular or extracurricular planned for ${monthName}.`;
  return `No academics planned for ${monthName}.`;
}

/** The next few events for a university (and batch), starting today or later. */
export function nextEvents(
  events: readonly PublicEvent[],
  slug: string,
  today: DateStr,
  batch?: number,
  limit = 3,
) {
  return events
    .filter(
      (e) =>
        coversUniversity(e, slug) &&
        (batch === undefined || appliesToBatch(e, batch)) &&
        e.category !== "holiday",
    )
    .filter((e) => !e.startDate || e.startDate >= today)
    .sort((a, b) => (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999"))
    .slice(0, limit);
}

/** "today", "yesterday", "2 days ago", "3 weeks ago" */
export function relativeDay(iso: string | null, now: Date): string {
  if (!iso) return "never";
  const days = diffDays(iso.slice(0, 10), now.toISOString().slice(0, 10));
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return `${Math.round(days / 7)} weeks ago`;
}
