// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The admin Analytics page: how the term is going overall and campus by
 * campus. Pure; unit tested. Statuses come from the same rules as every other screen (eventStatus,
 * needsAttention), so the numbers always match Today and Needs attention.
 */
import { eventStatus } from "@/domain/status";
import { type Category, CATEGORIES, coversUniversity, type DateStr } from "@/domain/types";

import { needsAttention } from "./attention";
import type { EventMeta, PublicEvent, PublicUniversity } from "./types";

export interface CampusStats {
  slug: string;
  name: string;
  /** Activities that cover this campus (holidays not counted). */
  total: number;
  done: number;
  didntHappen: number;
  /** Ended and not yet marked; `late` of them past the 1-working-day window. */
  awaiting: number;
  late: number;
  /** Still to come: upcoming, on now, tentative or dates not fixed. */
  ahead: number;
  /** Done out of everything that has ended (done, didn't happen, waiting); null before anything ends. */
  completion: number | null;
}

export interface AdminAnalytics {
  /** Activities (holidays are counted separately). */
  total: number;
  holidays: number;
  campusesWithActivities: number;
  outcomes: { done: number; didntHappen: number; rescheduled: number; awaiting: number };
  late: number;
  ahead: { onNow: number; upcoming: number; unscheduled: number };
  /** Done out of done + didn't happen + waiting. */
  completion: number | null;
  /** Activities by the month they start in, every month in the range (zero months included). */
  byMonth: { month: string; count: number }[];
  /** Largest first. */
  byCategory: { category: Exclude<Category, "holiday">; count: number }[];
  /** Why activities didn't happen (the latest remark's reason), largest first. */
  reasons: { reason: string | null; count: number }[];
  campuses: CampusStats[];
}

const ratio = (done: number, ended: number) => (ended > 0 ? done / ended : null);

export function adminAnalytics(input: {
  events: readonly PublicEvent[];
  meta: Record<string, EventMeta>;
  universities: readonly PublicUniversity[];
  months: readonly string[];
  today: DateStr;
}): AdminAnalytics {
  const { events, meta, universities, months, today } = input;
  const activities = events.filter((e) => e.category !== "holiday");
  const status = new Map(activities.map((e) => [e.id, eventStatus(e, { today })]));
  const lateIds = new Set(
    needsAttention({ events, meta, universities, today, scopeSlugs: null })
      .awaiting.filter((a) => a.overdue)
      .map((a) => a.event.id),
  );

  const count = (list: readonly PublicEvent[], ...wanted: string[]) =>
    list.filter((e) => wanted.includes(status.get(e.id)!)).length;
  const outcomes = {
    done: count(activities, "done"),
    didntHappen: count(activities, "didnt_happen"),
    rescheduled: count(activities, "rescheduled"),
    awaiting: count(activities, "awaiting_confirmation"),
  };

  const byMonth = months.map((month) => ({
    month,
    count: activities.filter((e) => e.startDate?.startsWith(month)).length,
  }));

  const byCategory = CATEGORIES.filter((c): c is Exclude<Category, "holiday"> => c !== "holiday")
    .map((category) => ({
      category,
      count: activities.filter((e) => e.category === category).length,
    }))
    .sort((a, b) => b.count - a.count);

  const reasonCounts = new Map<string | null, number>();
  for (const e of activities)
    if (status.get(e.id) === "didnt_happen") {
      const reason = meta[e.id]?.lastRemark?.reason ?? null;
      reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
    }
  const reasons = [...reasonCounts].map(([reason, n]) => ({ reason, count: n }));
  reasons.sort((a, b) => b.count - a.count);

  const campuses = universities.map((u): CampusStats => {
    const mine = activities.filter((e) => coversUniversity(e, u.slug));
    const done = count(mine, "done");
    const didntHappen = count(mine, "didnt_happen");
    const awaiting = count(mine, "awaiting_confirmation");
    return {
      slug: u.slug,
      name: u.name,
      total: mine.length,
      done,
      didntHappen,
      awaiting,
      late: mine.filter((e) => lateIds.has(e.id)).length,
      ahead: count(mine, "upcoming", "ongoing", "tentative", "dates_not_fixed"),
      completion: ratio(done, done + didntHappen + awaiting),
    };
  });

  return {
    total: activities.length,
    holidays: events.length - activities.length,
    campusesWithActivities: campuses.filter((c) => c.total > 0).length,
    outcomes,
    late: lateIds.size,
    ahead: {
      onNow: count(activities, "ongoing"),
      upcoming: count(activities, "upcoming"),
      unscheduled: count(activities, "tentative", "dates_not_fixed"),
    },
    completion: ratio(outcomes.done, outcomes.done + outcomes.didntHappen + outcomes.awaiting),
    byMonth,
    byCategory,
    reasons,
    campuses,
  };
}
