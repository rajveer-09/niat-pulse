// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { createdAt, id, updatedAt } from "./columns";
import {
  audienceEnum,
  categoryEnum,
  datePrecisionEnum,
  eventModeEnum,
  eventScopeEnum,
  eventSourceEnum,
  recordedStatusEnum,
  remarkReasonEnum,
} from "./enums";
import { people } from "./people";
import { universities } from "./universities";

/**
 * §15.1 Event. An all-campus event is stored once with scope = 'all' (§8, §14.6), not copied 42 times.
 * Holidays are events too (category 'holiday', batch null), so they appear in every view (plan decision #8).
 */
export const events = pgTable(
  "events",
  {
    id: id(),
    scope: eventScopeEnum().notNull().default("one"),
    /** null = every batch the university has (holidays, all-campus notes). */
    batch: smallint(),
    title: text().notNull(),
    category: categoryEnum().notNull(),
    isExternal: boolean().notNull().default(false),
    /** For date_precision 'week', the week's range (days 1–7, 8–14, …). Null for 'none'. */
    startDate: date({ mode: "string" }),
    endDate: date({ mode: "string" }),
    datePrecision: datePrecisionEnum().notNull().default("day"),
    mode: eventModeEnum().notNull().default("campus"),
    audience: audienceEnum().notNull().default("all"),
    audienceNote: text(),
    notes: text(),
    recordedStatus: recordedStatusEnum(),
    /** Set on the original when it's rescheduled; points at the new linked event (§9.1). */
    rescheduledToId: uuid().references((): AnyPgColumn => events.id, { onDelete: "set null" }),
    /** Shared by the copies created when several batches are ticked (§8). */
    groupId: uuid(),
    source: eventSourceEnum().notNull().default("app"),
    importId: uuid(),
    /** Set whenever a person edits the event in the app; a later import leaves it alone (§15.3). */
    editedInAppAt: timestamp({ withTimezone: true }),
    createdBy: uuid().references(() => people.id),
    updatedBy: uuid().references(() => people.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp({ withTimezone: true }),
    deletedBy: uuid().references(() => people.id),
    deletedReason: text(),
    /** A "didn't happen" item someone closed without rescheduling: leaves Needs attention (§3, §7.6). */
    resolvedAt: timestamp({ withTimezone: true }),
    resolvedBy: uuid().references(() => people.id),
  },
  (t) => [
    index("events_dates_idx")
      .on(t.startDate, t.endDate)
      .where(sql`${t.deletedAt} is null`),
    index("events_group_idx").on(t.groupId),
    index("events_import_idx").on(t.importId),
    check("events_title_length", sql`char_length(${t.title}) between 1 and 1000`),
    check("events_notes_length", sql`${t.notes} is null or char_length(${t.notes}) <= 1000`),
    check(
      "events_audience_note_length",
      sql`${t.audienceNote} is null or char_length(${t.audienceNote}) <= 1000`,
    ),
    check(
      "events_dates_match_precision",
      sql`(${t.datePrecision} = 'none') = (${t.startDate} is null and ${t.endDate} is null)
          and (${t.startDate} is null) = (${t.endDate} is null)`,
    ),
    check("events_dates_ordered", sql`${t.startDate} <= ${t.endDate}`),
    check("events_batch_valid", sql`${t.batch} is null or ${t.batch} between 2000 and 2100`),
    check(
      "events_deleted_has_reason",
      sql`${t.deletedAt} is null or ${t.deletedReason} is not null`,
    ),
  ],
);

/** The universities an event covers, for scope 'one' and 'several'. Scope 'all' has no rows here. */
export const eventUniversities = pgTable(
  "event_universities",
  {
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    universityId: uuid()
      .notNull()
      .references(() => universities.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.universityId] }),
    index("event_universities_university_idx").on(t.universityId),
  ],
);

/**
 * §9.3 Remarks: never deleted (a trigger blocks DELETE). Authors may edit for 15 minutes (enforced in
 * the app). author_id null = imported from a sheet.
 */
export const remarks = pgTable(
  "remarks",
  {
    id: id(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    authorId: uuid().references(() => people.id),
    text: text().notNull(),
    reason: remarkReasonEnum(),
    createdAt: createdAt(),
    editedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index("remarks_event_idx").on(t.eventId, t.createdAt),
    check("remarks_text_length", sql`char_length(${t.text}) between 1 and 1000`),
  ],
);

/** §10 Heads-up notes: shown on Today's snapshot, the Month view rail, and as dashed bands. */
export const notes = pgTable(
  "notes",
  {
    id: id(),
    title: text().notNull(),
    /** Short label, e.g. "External event", "Online training". */
    type: text().notNull(),
    category: categoryEnum(),
    isExternal: boolean().notNull().default(false),
    /** Human wording, e.g. "2nd week of Nov", "Nov 3rd week or Dec 1st week". */
    whenText: text().notNull(),
    /** Machine range when known, for dashed bands and the Month view rail. */
    startDate: date({ mode: "string" }),
    endDate: date({ mode: "string" }),
    audience: text(),
    detail: text(),
    sortOrder: integer().notNull().default(0),
    archived: boolean().notNull().default(false),
    linkedEventId: uuid().references(() => events.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("notes_title_length", sql`char_length(${t.title}) between 1 and 1000`),
    check("notes_dates_ordered", sql`${t.startDate} <= ${t.endDate}`),
  ],
);
