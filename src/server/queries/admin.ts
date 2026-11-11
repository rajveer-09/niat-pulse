// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import "server-only";

import { and, asc, count, desc, eq, inArray, isNull, notLike, sql } from "drizzle-orm";

import { addDays } from "@/domain/dates";
import { horizonBetween } from "@/domain/horizon";
import type { Role } from "@/domain/permissions";
import type { Category, DateStr } from "@/domain/types";
import { getDb } from "@/server/db/client";
import {
  auditLog,
  categoryKeywords,
  imports,
  notes,
  people,
  personUniversities,
  settings,
  universities,
  universityAliases,
  universityBatches,
} from "@/server/db/schema";

import { getEventMeta } from "./internal";
import { loadCalendar } from "./public";

/** The admin panel's reads (§12). Every page checks the person's role before calling these. */

export interface AdminPerson {
  id: string;
  name: string;
  role: Role;
  email: string | null;
  whatsapp: string | null;
  canSignIn: boolean;
  receivesMessages: boolean;
  /** Whether a password is set (never the password or its hash). */
  hasPassword: boolean;
  /** Profile picture ("emoji:…" / "char:…"), or null for the default character. */
  avatar: string | null;
  active: boolean;
  lastActiveAt: string | null;
  universityIds: string[];
  /** Who added them and who changed them last, from the audit log (null for the seeded accounts). */
  addedBy: { name: string; at: string } | null;
  lastChange: { name: string; at: string; action: string } | null;
}

export async function getPeopleAdmin(): Promise<AdminPerson[]> {
  const db = getDb();
  const [rows, links] = await Promise.all([
    db
      .select()
      .from(people)
      .where(isNull(people.deletedAt))
      .orderBy(desc(people.active), asc(people.name)),
    db.select().from(personUniversities),
  ]);
  // Who added each person and who changed them last (every change is on the audit log)
  const history = await db.execute<{
    object_id: string;
    action: string;
    at: Date;
    name: string | null;
  }>(sql`
    select distinct on (a.object_id, a.action = 'person.add') a.object_id, a.action, a.at, p.name
    from ${auditLog} a left join ${people} p on p.id = a.person_id
    where a.object_type = 'person' and a.action like 'person.%' and a.action <> 'person.password_change'
    order by a.object_id, a.action = 'person.add', a.at desc`);
  const added = new Map<string, { name: string; at: string }>();
  const last = new Map<string, { name: string; at: string; action: string }>();
  for (const h of history.rows) {
    const entry = { name: h.name ?? "A script", at: new Date(h.at).toISOString() };
    if (h.action === "person.add") added.set(h.object_id, entry);
    if (!last.has(h.object_id) || last.get(h.object_id)!.at < entry.at)
      last.set(h.object_id, { ...entry, action: h.action });
  }
  const byPerson = new Map<string, string[]>();
  for (const l of links)
    byPerson.set(l.personId, [...(byPerson.get(l.personId) ?? []), l.universityId]);
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    role: p.role,
    email: p.email,
    whatsapp: p.whatsapp,
    canSignIn: p.canSignIn,
    receivesMessages: p.receivesMessages,
    hasPassword: p.passwordHash !== null,
    avatar: p.avatar,
    active: p.active,
    lastActiveAt: p.lastActiveAt?.toISOString() ?? null,
    universityIds: byPerson.get(p.id) ?? [],
    addedBy: added.get(p.id) ?? null,
    lastChange: last.get(p.id) ?? null,
  }));
}

export interface AdminUniversity {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  state: string | null;
  workingDays: number[];
  active: boolean;
  isDemo: boolean;
  aliases: { id: string; alias: string }[];
  batches: { batch: number; active: boolean }[];
}

/** "Sundays are holidays" (Admin › Universities). */
export async function getSundaysOff(): Promise<boolean> {
  const [row] = await getDb()
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, "sundays_off"));
  return (row?.value as { enabled?: boolean } | undefined)?.enabled === true;
}

export async function getUniversitiesAdmin(): Promise<AdminUniversity[]> {
  const db = getDb();
  const [rows, aliases, batches] = await Promise.all([
    db.select().from(universities).orderBy(asc(universities.name)),
    db.select().from(universityAliases).orderBy(asc(universityAliases.alias)),
    db.select().from(universityBatches).orderBy(asc(universityBatches.batch)),
  ]);
  return rows.map((u) => ({
    id: u.id,
    slug: u.slug,
    name: u.name,
    city: u.city,
    state: u.state,
    workingDays: u.workingDays,
    active: u.active,
    isDemo: u.isDemo,
    aliases: aliases
      .filter((a) => a.universityId === u.id)
      .map((a) => ({ id: a.id, alias: a.alias })),
    batches: batches
      .filter((b) => b.universityId === u.id)
      .map((b) => ({ batch: b.batch, active: b.active })),
  }));
}

/** University names for pickers. */
export async function getUniversityOptions() {
  return getDb()
    .select({ id: universities.id, name: universities.name })
    .from(universities)
    .orderBy(asc(universities.name));
}

export interface AdminKeyword {
  id: string;
  keyword: string;
  category: Category;
  isExternal: boolean;
  source: string;
}

export async function getKeywordsAdmin(): Promise<AdminKeyword[]> {
  const rows = await getDb()
    .select()
    .from(categoryKeywords)
    .orderBy(asc(categoryKeywords.category), asc(categoryKeywords.keyword));
  return rows.map((k) => ({
    id: k.id,
    keyword: k.keyword,
    category: k.category,
    isExternal: k.isExternal,
    source: k.source,
  }));
}

export async function getPublicLinkAdmin(): Promise<{ enabled: boolean; token: string | null }> {
  const rows = await getDb()
    .select()
    .from(settings)
    .where(inArray(settings.key, ["public_view", "public_link_token"]));
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    enabled: (map.get("public_view") as { enabled?: boolean } | undefined)?.enabled !== false,
    token: (map.get("public_link_token") as string | undefined) ?? null,
  };
}

export interface AuditRow {
  id: string;
  at: string;
  person: string | null;
  action: string;
  objectType: string;
  objectId: string | null;
}

export async function getAuditAdmin(filter: {
  action?: string;
  personId?: string;
  limit?: number;
  /** Sign-ins and sign-outs are hidden unless asked for: they drown out the changes. */
  signIns?: boolean;
}) {
  const db = getDb();
  const where = and(
    filter.action ? eq(auditLog.action, filter.action) : undefined,
    filter.personId ? eq(auditLog.personId, filter.personId) : undefined,
    filter.action || filter.signIns ? undefined : notLike(auditLog.action, "auth.%"),
  );
  const [rows, actions, who] = await Promise.all([
    db
      .select({
        id: auditLog.id,
        at: auditLog.at,
        person: people.name,
        action: auditLog.action,
        objectType: auditLog.objectType,
        objectId: auditLog.objectId,
      })
      .from(auditLog)
      .leftJoin(people, eq(people.id, auditLog.personId))
      .where(where)
      .orderBy(desc(auditLog.at))
      .limit(filter.limit ?? 100),
    db.selectDistinct({ action: auditLog.action }).from(auditLog).orderBy(asc(auditLog.action)),
    db
      .selectDistinct({ id: people.id, name: people.name })
      .from(auditLog)
      .innerJoin(people, eq(people.id, auditLog.personId))
      .orderBy(asc(people.name)),
  ]);
  return {
    rows: rows.map((r) => ({ ...r, at: r.at.toISOString() })) as AuditRow[],
    actions: actions.map((a) => a.action),
    people: who,
  };
}

/** The overview's numbers. */
export async function getAdminOverview() {
  const db = getDb();
  const [[ppl], [signIn], [unis], [activeUnis], [imp], [kw], [heads], recent, link] =
    await Promise.all([
      db.select({ n: count() }).from(people).where(eq(people.active, true)),
      db
        .select({ n: count() })
        .from(people)
        .where(and(eq(people.active, true), eq(people.canSignIn, true))),
      db.select({ n: count() }).from(universities),
      db.select({ n: count() }).from(universities).where(eq(universities.active, true)),
      db.select({ n: count(), last: sql<Date | null>`max(${imports.importedAt})` }).from(imports),
      db.select({ n: count() }).from(categoryKeywords),
      db.select({ n: count() }).from(notes).where(eq(notes.archived, false)),
      db
        .select({ at: auditLog.at, person: people.name, action: auditLog.action })
        .from(auditLog)
        .leftJoin(people, eq(people.id, auditLog.personId))
        .where(notLike(auditLog.action, "auth.%"))
        .orderBy(desc(auditLog.at))
        .limit(6),
      getPublicLinkAdmin(),
    ]);
  return {
    people: ppl.n,
    canSignIn: signIn.n,
    universities: unis.n,
    activeUniversities: activeUnis.n,
    imports: imp.n,
    lastImport: imp.last ? new Date(imp.last).toISOString() : null,
    keywords: kw.n,
    notes: heads.n,
    publicLink: link.enabled,
    recent: recent.map((r) => ({ at: r.at.toISOString(), person: r.person, action: r.action })),
  };
}

/**
 * The signed-in person, if they may use this admin section; null otherwise. Pages call this so an
 * ops manager who types an admin-only address sees a polite refusal (actions check again).
 */
export async function adminActor(section: string) {
  const { getCurrentPerson } = await import("@/server/auth/session");
  const { adminSections } = await import("@/domain/permissions");
  const person = await getCurrentPerson();
  if (!person) return null;
  const actor = { id: person.id, role: person.role, universityIds: person.universityIds };
  return (adminSections(actor) as readonly string[]).includes(section) ? { actor, person } : null;
}

/**
 * Everything the Analytics page needs: the calendar over every month that has activities (not just
 * the 3-month planning window), the per-event extras, and the team's updates over the last 14
 * days. The numbers themselves are worked out by adminAnalytics (features/calendar/analytics.ts).
 */
export async function getAnalyticsData(today: DateStr) {
  const db = getDb();
  const [span] = (
    await db.execute<{ first: string | null; last: string | null }>(sql`
      select min(start_date)::text as first, max(end_date)::text as last
      from events where deleted_at is null and start_date is not null`)
  ).rows;
  const horizon = horizonBetween(span?.first ?? today, span?.last ?? today);
  const since = addDays(today, -13);
  const changes = sql`${auditLog.action} not like 'auth.%' and ${auditLog.action} not like 'seed.%' and ${auditLog.action} not like 'export.%'`;
  const [data, meta, perDay, topPeople] = await Promise.all([
    loadCalendar(horizon),
    getEventMeta(horizon),
    db.execute<{ day: string; n: number }>(sql`
      select to_char(${auditLog.at} at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day, count(*)::int as n
      from ${auditLog}
      where ${changes} and (${auditLog.at} at time zone 'Asia/Kolkata')::date >= ${since}::date
      group by 1 order by 1`),
    db.execute<{ name: string; n: number }>(sql`
      select ${people.name} as name, count(*)::int as n
      from ${auditLog} join ${people} on ${people.id} = ${auditLog.personId}
      where ${changes} and (${auditLog.at} at time zone 'Asia/Kolkata')::date >= ${since}::date
      group by 1 order by 2 desc, 1 limit 5`),
  ]);
  const counts = new Map(perDay.rows.map((r) => [r.day, r.n]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(since, i);
    return { day, count: counts.get(day) ?? 0 };
  });
  return { data, meta, months: horizon.months, updates: { days, topPeople: topPeople.rows } };
}
