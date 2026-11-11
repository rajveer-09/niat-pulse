// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Loading events from the database into the domain shape (types.ts CalendarEvent).
 * Phase 2 builds the public and internal feeds on top of this.
 */
import { asc, isNull, sql } from "drizzle-orm";

import type { CalendarEvent, DateStr } from "@/domain/types";

import type { Db } from "./client";
import { eventUniversities, events, universityBatches } from "./schema";

export async function loadCalendarEvents(
  db: Db,
  range?: { start: DateStr; end: DateStr },
): Promise<CalendarEvent[]> {
  const rows = await db
    .select({
      id: events.id,
      scope: events.scope,
      batch: events.batch,
      title: events.title,
      category: events.category,
      isExternal: events.isExternal,
      startDate: events.startDate,
      endDate: events.endDate,
      datePrecision: events.datePrecision,
      recordedStatus: events.recordedStatus,
      universityIds: sql<string[]>`coalesce(
        (select array_agg(${eventUniversities.universityId}) from ${eventUniversities}
         where ${eventUniversities.eventId} = ${events.id}), '{}')`,
    })
    .from(events)
    .where(
      range
        ? sql`${events.deletedAt} is null and (${events.startDate} is null or (${events.startDate} <= ${range.end} and ${events.endDate} >= ${range.start}))`
        : isNull(events.deletedAt),
    )
    .orderBy(asc(events.startDate));
  return rows;
}

export async function loadUniversityBatches(db: Db) {
  return db
    .select({
      universityId: universityBatches.universityId,
      batch: universityBatches.batch,
      active: universityBatches.active,
    })
    .from(universityBatches);
}
