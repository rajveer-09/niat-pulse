// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import "server-only";

import { eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import type { Horizon } from "@/domain/horizon";
import { type Actor, can } from "@/domain/permissions";
import type { Contact, EventMeta, InternalData } from "@/features/calendar/types";
import { getDb } from "@/server/db/client";
import { people, personUniversities, universities } from "@/server/db/schema";

import { CALENDAR_TAG } from "./public";

interface MetaRow extends Record<string, unknown> {
  id: string;
  updated_at: string;
  resolved: boolean;
  remark_count: number;
  last_text: string | null;
  last_reason: string | null;
  last_author: string | null;
  last_at: string | null;
}

/** Per-event extras for signed-in people. Same for every signed-in viewer, so it's cached. */
export async function getEventMeta(horizon: Horizon): Promise<Record<string, EventMeta>> {
  "use cache";
  cacheTag(CALENDAR_TAG);
  cacheLife("minutes");
  const { rows } = await getDb().execute<MetaRow>(sql`
    select e.id, e.updated_at, e.resolved_at is not null as resolved,
           (select count(*) from remarks r where r.event_id = e.id)::int as remark_count,
           lr.text as last_text, lr.reason as last_reason, lr.author as last_author, lr.created_at as last_at
    from events e
    left join lateral (
      select r.text, r.reason, coalesce(p.name, 'Imported sheet') as author, r.created_at
      from remarks r left join people p on p.id = r.author_id
      where r.event_id = e.id order by r.created_at desc limit 1
    ) lr on e.recorded_status in ('didnt_happen', 'rescheduled')
    where e.deleted_at is null
      and (e.start_date is null or (e.start_date <= ${horizon.end} and e.end_date >= ${horizon.start}))`);
  const meta: Record<string, EventMeta> = {};
  for (const r of rows) {
    meta[r.id] = {
      remarkCount: r.remark_count,
      updatedAt: new Date(r.updated_at).toISOString(),
      resolved: r.resolved,
      ...(r.last_text
        ? {
            lastRemark: {
              reason: r.last_reason,
              text: r.last_text,
              author: r.last_author ?? "",
              at: new Date(r.last_at!).toISOString(),
            },
          }
        : {}),
    };
  }
  return meta;
}

/** People on the list, with contact details only where this viewer may see them (§11). */
async function getContacts(actor: Actor): Promise<Contact[]> {
  const rows = await getDb()
    .select({
      id: people.id,
      name: people.name,
      role: people.role,
      email: people.email,
      whatsapp: people.whatsapp,
      canSignIn: people.canSignIn,
      receivesMessages: people.receivesMessages,
      universityIds: sql<
        string[]
      >`coalesce(array_agg(${personUniversities.universityId}) filter (where ${personUniversities.universityId} is not null), '{}')`,
      universitySlugs: sql<
        string[]
      >`coalesce(array_agg(${universities.slug}) filter (where ${universities.slug} is not null), '{}')`,
    })
    .from(people)
    .leftJoin(personUniversities, eq(personUniversities.personId, people.id))
    .leftJoin(universities, eq(universities.id, personUniversities.universityId))
    .where(eq(people.active, true))
    .groupBy(people.id)
    .orderBy(people.name);
  return rows.map(({ universityIds, ...p }) => {
    const visible = can(actor, "see_contact", { role: p.role, universityIds });
    return { ...p, email: visible ? p.email : null, whatsapp: visible ? p.whatsapp : null };
  });
}

export async function getInternalData(horizon: Horizon, actor: Actor): Promise<InternalData> {
  const [meta, contacts] = await Promise.all([getEventMeta(horizon), getContacts(actor)]);
  return { meta, contacts };
}
