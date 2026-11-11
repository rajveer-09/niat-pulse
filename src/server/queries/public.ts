// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import "server-only";

import { timingSafeEqual } from "node:crypto";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import type { Horizon } from "@/domain/horizon";
import { titleCase } from "@/domain/titles";
import type { Category, DatePrecision, DateStr, RecordedStatus, Scope } from "@/domain/types";
import type {
  CalendarData,
  PublicEvent,
  PublicNote,
  PublicUniversity,
} from "@/features/calendar/types";
import { campusCalendar, publicCalendar } from "@/features/calendar/public-view";
import { getDb } from "@/server/db/client";
import { notes, settings, universities, universityBatches } from "@/server/db/schema";

/**
 * The public data feed (§13.1). Everything here is safe for anyone with the link. Columns are
 * listed one by one; never `select *`, so a new private column can't leak in later.
 */

export const CALENDAR_TAG = "calendar";
export const SETTINGS_TAG = "settings";

interface PublicSettings {
  enabled: boolean;
  token: string | null;
  weekStart: 1 | 7;
  sundaysOff: boolean;
}

async function getPublicSettings(): Promise<PublicSettings> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("minutes");
  const rows = await getDb()
    .select({ key: settings.key, value: settings.value })
    .from(settings)
    .where(
      inArray(settings.key, ["public_view", "public_link_token", "week_start", "sundays_off"]),
    );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    enabled: (map.get("public_view") as { enabled?: boolean } | undefined)?.enabled !== false,
    token: (map.get("public_link_token") as string | undefined) ?? null,
    weekStart: map.get("week_start") === "sunday" ? 7 : 1,
    sundaysOff: (map.get("sundays_off") as { enabled?: boolean } | undefined)?.enabled === true,
  };
}

export type PublicAccess = "ok" | "off" | "invalid";

/** Is this public link valid and is the public view switched on? (§12 Public link, §20 wording) */
export async function checkPublicAccess(token: string): Promise<PublicAccess> {
  const s = await getPublicSettings();
  if (!s.token) return "invalid";
  const a = Buffer.from(token);
  const b = Buffer.from(s.token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "invalid";
  return s.enabled ? "ok" : "off";
}

/** Whether the public calendar is switched on (Admin › Public link), for the site-root pages. */
export async function isPublicViewOn(): Promise<boolean> {
  return (await getPublicSettings()).enabled;
}

/** The current public link token, for the developer landing page and scripts only. */
export async function getPublicLinkToken(): Promise<string | null> {
  return (await getPublicSettings()).token;
}

interface EventRow extends Record<string, unknown> {
  id: string;
  scope: Scope;
  batch: number | null;
  title: string;
  category: Category;
  is_external: boolean;
  start_date: DateStr | null;
  end_date: DateStr | null;
  date_precision: DatePrecision;
  recorded_status: RecordedStatus | null;
  mode: "campus" | "online";
  audience: "all" | "selected";
  audience_note: string | null;
  university_slugs: string[];
  rescheduled_start: DateStr | null;
  rescheduled_end: DateStr | null;
}

/**
 * The public link: everything the public calendar needs for the horizon, shared by every public
 * viewer, cached and cleared by tag on every change (§13.1). Undated activities and heads-up
 * notes are left out here (team only), so they never reach a public browser.
 */
export async function getPublicCalendar(horizon: Horizon): Promise<CalendarData> {
  "use cache";
  cacheTag(CALENDAR_TAG);
  cacheLife("minutes");
  return publicCalendar(await loadCalendar(horizon));
}

/**
 * One campus's public calendar (client, 11 Nov 2026): the public picks a campus first and only ever
 * receives that campus's events, never every college's. null for a campus that isn't on the
 * calendar. Cached per campus, cleared with the rest of the calendar.
 */
export async function getPublicCampusCalendar(
  slug: string,
  horizon: Horizon,
): Promise<CalendarData | null> {
  "use cache";
  cacheTag(CALENDAR_TAG);
  cacheLife("minutes");
  return campusCalendar(await getPublicCalendar(horizon), slug);
}

/** A campus's display name for page titles, or null if it isn't on the calendar. */
export async function getPublicCampusName(slug: string): Promise<string | null> {
  "use cache";
  cacheTag(CALENDAR_TAG);
  cacheLife("hours");
  const [row] = await getDb()
    .select({ name: universities.name })
    .from(universities)
    .where(and(eq(universities.slug, slug), eq(universities.active, true)))
    .limit(1);
  return row ? titleCase(row.name) : null;
}

/** The campuses a visitor can choose from: names, places and batches only, no events. */
export async function getPublicCampuses(horizon: Horizon): Promise<PublicUniversity[]> {
  "use cache";
  cacheTag(CALENDAR_TAG);
  cacheLife("minutes");
  return (await getPublicCalendar(horizon)).universities.filter((u) => u.batches.length > 0);
}

/**
 * The calendar straight from the database. The signed-in app uses this, not the cache: two saves
 * close together could otherwise race, an older background refill landing after the newer
 * invalidation and showing a stale status until the cache expired.
 */
export async function loadCalendar(horizon: Horizon): Promise<CalendarData> {
  const db = getDb();

  const [uniRows, batchRows, eventResult, noteRows, s] = await Promise.all([
    db
      .select({
        id: universities.id,
        slug: universities.slug,
        name: universities.name,
        workingDays: universities.workingDays,
        city: universities.city,
        state: universities.state,
      })
      .from(universities)
      .where(eq(universities.active, true))
      .orderBy(asc(universities.name)),
    db
      .select({ universityId: universityBatches.universityId, batch: universityBatches.batch })
      .from(universityBatches)
      .where(eq(universityBatches.active, true)),
    db.execute<EventRow>(sql`
      select e.id, e.scope, e.batch, e.title, e.category, e.is_external,
             e.start_date::text as start_date, e.end_date::text as end_date, e.date_precision,
             e.recorded_status, e.mode, e.audience, e.audience_note,
             coalesce((select array_agg(u.slug order by u.name)
                       from event_universities eu join universities u on u.id = eu.university_id
                       where eu.event_id = e.id and u.active), '{}') as university_slugs,
             r.start_date::text as rescheduled_start, r.end_date::text as rescheduled_end
      from events e
      left join events r on r.id = e.rescheduled_to_id and r.deleted_at is null
      where e.deleted_at is null
        and (e.start_date is null or (e.start_date <= ${horizon.end} and e.end_date >= ${horizon.start}))
        and (e.scope = 'all' or exists (
              select 1 from event_universities eu join universities u on u.id = eu.university_id
              where eu.event_id = e.id and u.active))
      order by e.start_date nulls last, e.title`),
    db
      .select({
        id: notes.id,
        title: notes.title,
        type: notes.type,
        category: notes.category,
        isExternal: notes.isExternal,
        whenText: notes.whenText,
        startDate: notes.startDate,
        endDate: notes.endDate,
        audience: notes.audience,
        detail: notes.detail,
        linkedEventId: notes.linkedEventId,
      })
      .from(notes)
      .where(eq(notes.archived, false))
      .orderBy(asc(notes.sortOrder)),
    getPublicSettings(),
  ]);

  const slugById = new Map(uniRows.map((u) => [u.id, u.slug]));
  const batchesBySlug = new Map<string, number[]>();
  for (const b of batchRows) {
    const slug = slugById.get(b.universityId);
    if (!slug) continue;
    batchesBySlug.set(slug, [...(batchesBySlug.get(slug) ?? []), b.batch].sort());
  }
  const publicUniversities: PublicUniversity[] = uniRows.map((u) => ({
    slug: u.slug,
    // One style for names and titles typed many ways in the sheets
    name: titleCase(u.name),
    batches: batchesBySlug.get(u.slug) ?? [],
    workingDays: u.workingDays,
    city: u.city,
    state: u.state,
  }));

  const events: PublicEvent[] = eventResult.rows.map((r) => ({
    id: r.id,
    scope: r.scope,
    universityIds: r.university_slugs,
    batch: r.batch,
    title: titleCase(r.title),
    category: r.category,
    isExternal: r.is_external,
    startDate: r.start_date,
    endDate: r.end_date,
    datePrecision: r.date_precision,
    recordedStatus: r.recorded_status,
    mode: r.mode,
    audience: r.audience,
    audienceNote: r.audience_note,
    rescheduledTo:
      r.rescheduled_start && r.rescheduled_end
        ? { startDate: r.rescheduled_start, endDate: r.rescheduled_end }
        : null,
  }));

  const publicNotes: PublicNote[] = noteRows.map(({ linkedEventId, ...n }) => ({
    ...n,
    title: titleCase(n.title),
    hasEvent: linkedEventId !== null,
  }));

  return {
    universities: publicUniversities,
    events,
    notes: publicNotes,
    horizon,
    weekStart: s.weekStart,
    sundaysOff: s.sundaysOff,
  };
}
