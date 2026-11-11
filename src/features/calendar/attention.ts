// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §7.6 Needs attention and the §7.1 tile count. Pure; unit tested.
 */
import { addDays, diffDays, monthRange } from "@/domain/dates";
import { type BatchHealth, planningHealth } from "@/domain/health";
import { eventStatus } from "@/domain/status";
import { coversUniversity, type DateStr } from "@/domain/types";
import { addWorkingDays, DEFAULT_WORKING_DAYS, holidaysForUniversity } from "@/domain/workingDays";

import type { EventMeta, PublicEvent, PublicUniversity } from "./types";

export interface AwaitingItem {
  event: PublicEvent;
  /** More than 1 working day since the event ended (§7.1, §9.4). */
  overdue: boolean;
  daysSinceEnd: number;
}

export interface AttentionResult {
  didntHappen: PublicEvent[];
  awaiting: AwaitingItem[];
  /** Batches that aren't fully planned this month: red first, then amber. */
  notPlanned: BatchHealth[];
  datesNotFixed: { title: string; events: PublicEvent[] }[];
  /** The §7.1 tile: unresolved didn't happen + overdue confirmations + red batches this month. */
  count: number;
}

export function needsAttention(input: {
  events: readonly PublicEvent[];
  meta: Record<string, EventMeta>;
  universities: readonly PublicUniversity[];
  today: DateStr;
  /** A campus contact's universities: only their items are shown (§7.6). null = everything. */
  scopeSlugs: readonly string[] | null;
}): AttentionResult {
  const { events, meta, universities, today, scopeSlugs } = input;
  const mine = (e: PublicEvent) =>
    !scopeSlugs || (e.scope !== "all" && e.universityIds.some((u) => scopeSlugs.includes(u)));

  const workingDaysBySlug = new Map(universities.map((u) => [u.slug, u.workingDays]));
  const holidayCache = new Map<string, Set<DateStr>>();
  const calendarFor = (e: PublicEvent) => {
    const slug = e.scope === "all" ? null : e.universityIds[0];
    if (!slug) return { workingDays: DEFAULT_WORKING_DAYS, holidays: new Set<DateStr>() };
    if (!holidayCache.has(slug)) holidayCache.set(slug, holidaysForUniversity(events, slug));
    return {
      workingDays: workingDaysBySlug.get(slug) ?? DEFAULT_WORKING_DAYS,
      holidays: holidayCache.get(slug)!,
    };
  };

  const didntHappen = events
    .filter((e) => e.recordedStatus === "didnt_happen" && !meta[e.id]?.resolved && mine(e))
    .sort((a, b) => (b.endDate ?? "").localeCompare(a.endDate ?? ""));

  const awaiting = events
    .filter(
      (e) =>
        e.category !== "holiday" &&
        mine(e) &&
        eventStatus(e, { today }) === "awaiting_confirmation",
    )
    .map((event) => {
      const due = addWorkingDays(event.endDate!, 1, calendarFor(event));
      return { event, overdue: today > due, daysSinceEnd: diffDays(event.endDate!, today) };
    })
    .sort((a, b) => b.daysSinceEnd - a.daysSinceEnd);

  const month = monthRange(today.slice(0, 7));
  const batches = universities
    .filter((u) => !scopeSlugs || scopeSlugs.includes(u.slug))
    .flatMap((u) => u.batches.map((batch) => ({ universityId: u.slug, batch, active: true })));
  const rank = { not_planned: 0, partly: 1, planned: 2 };
  const notPlanned = planningHealth(batches, events, month)
    .filter((h) => h.health !== "planned")
    .sort(
      (a, b) => rank[a.health] - rank[b.health] || a.universityId.localeCompare(b.universityId),
    );

  const groups = new Map<string, { title: string; events: PublicEvent[] }>();
  for (const e of events) {
    if (e.datePrecision !== "none" || e.recordedStatus || !mine(e)) continue;
    const key = e.title.toLowerCase();
    const g = groups.get(key) ?? { title: e.title, events: [] };
    g.events.push(e);
    groups.set(key, g);
  }
  const datesNotFixed = [...groups.values()].sort((a, b) => b.events.length - a.events.length);

  return {
    didntHappen,
    awaiting,
    notPlanned,
    datesNotFixed,
    count:
      didntHappen.length +
      awaiting.filter((a) => a.overdue).length +
      notPlanned.filter((h) => h.health === "not_planned").length,
  };
}

/** Is a university one the viewer may act on? (used to hide buttons, §4 rule 8) */
export function touchesAny(e: PublicEvent, slugs: readonly string[]): boolean {
  return slugs.some((s) => coversUniversity(e, s));
}

export { addDays };

/**
 * Needs attention after the screen's filters (client, 11 Nov 2026). Event lists keep only events
 * the filters let through (\`shown\`); the planning list follows University and Batch. The count is
 * worked out again from what is left.
 */
export function filterAttention(
  a: AttentionResult,
  f: { shown: ReadonlySet<string>; uni: string | null; batch: number | null },
): AttentionResult {
  const didntHappen = a.didntHappen.filter((e) => f.shown.has(e.id));
  const awaiting = a.awaiting.filter((x) => f.shown.has(x.event.id));
  const notPlanned = a.notPlanned.filter(
    (h) => (!f.uni || h.universityId === f.uni) && (f.batch === null || h.batch === f.batch),
  );
  const datesNotFixed = a.datesNotFixed
    .map((g) => ({ ...g, events: g.events.filter((e) => f.shown.has(e.id)) }))
    .filter((g) => g.events.length > 0);
  return {
    didntHappen,
    awaiting,
    notPlanned,
    datesNotFixed,
    count:
      didntHappen.length +
      awaiting.filter((x) => x.overdue).length +
      notPlanned.filter((h) => h.health === "not_planned").length,
  };
}

/** Open items per campus for the Needs attention chart, most first. */
export interface CampusAttention {
  slug: string;
  didntHappen: number;
  toConfirm: number;
  notPlanned: number;
  datesNotFixed: number;
  total: number;
}

export function attentionByCampus(a: AttentionResult, limit = 8): CampusAttention[] {
  const by = new Map<string, CampusAttention>();
  const row = (slug: string) => {
    let r = by.get(slug);
    if (!r) {
      r = { slug, didntHappen: 0, toConfirm: 0, notPlanned: 0, datesNotFixed: 0, total: 0 };
      by.set(slug, r);
    }
    return r;
  };
  for (const e of a.didntHappen) for (const s of e.universityIds) row(s).didntHappen++;
  for (const { event } of a.awaiting) for (const s of event.universityIds) row(s).toConfirm++;
  for (const h of a.notPlanned) row(h.universityId).notPlanned++;
  for (const g of a.datesNotFixed)
    for (const e of g.events) for (const s of e.universityIds) row(s).datesNotFixed++;
  const all = [...by.values()];
  for (const r of all) r.total = r.didntHappen + r.toConfirm + r.notPlanned + r.datesNotFixed;
  return all
    .filter((r) => r.total > 0)
    .sort((x, y) => y.total - x.total || x.slug.localeCompare(y.slug))
    .slice(0, limit);
}
