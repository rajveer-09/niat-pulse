// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { createdAt, id } from "./columns";
import {
  categoryEnum,
  channelEnum,
  deliveryStatusEnum,
  importChangeOpEnum,
  keywordSourceEnum,
} from "./enums";
import { events } from "./events";
import { people } from "./people";

/** §15.1 Notification: one send (manual or automatic rule). Used from Phase 5. */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    eventId: uuid().references(() => events.id, { onDelete: "set null" }),
    /** null = sent by an automatic rule. */
    senderId: uuid().references(() => people.id),
    /** e.g. "didnt_happen", "reminder_1wd", "escalation_2wd", "unplanned_25th", "digest". */
    rule: text().notNull(),
    template: text().notNull(),
    /** Stops an automatic rule firing twice for the same thing. */
    dedupeKey: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_event_idx").on(t.eventId),
    uniqueIndex("notifications_dedupe_key").on(t.dedupeKey),
  ],
);

/** One row per recipient × channel: the outbox the worker sends from (Phase 5). */
export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: id(),
    notificationId: uuid()
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    recipientId: uuid()
      .notNull()
      .references(() => people.id),
    channel: channelEnum().notNull(),
    /** Quiet hours and the 5-second undo both push this forward. */
    sendAfter: timestamp({ withTimezone: true }).notNull(),
    status: deliveryStatusEnum().notNull().default("queued"),
    attempts: integer().notNull().default(0),
    providerMessageId: text(),
    sentAt: timestamp({ withTimezone: true }),
    readAt: timestamp({ withTimezone: true }),
    error: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index("notification_deliveries_due_idx")
      .on(t.sendAfter)
      .where(sql`${t.status} = 'queued'`),
    index("notification_deliveries_recipient_idx").on(t.recipientId, t.createdAt),
  ],
);

/** §15.5 keyword → category list. Ops corrections are remembered as source 'correction'. */
export const categoryKeywords = pgTable(
  "category_keywords",
  {
    id: id(),
    /** Lower-case keyword or phrase, matched on word boundaries. */
    keyword: text().notNull(),
    category: categoryEnum().notNull(),
    /** Marks external events (NIDAR, SIH). */
    isExternal: boolean().notNull().default(false),
    /** Breaks ties when two keywords match at the same position (higher wins). */
    priority: smallint().notNull().default(0),
    source: keywordSourceEnum().notNull().default("seed"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("category_keywords_keyword_key").on(t.keyword),
    check("category_keywords_lowercase", sql`${t.keyword} = lower(${t.keyword})`),
  ],
);

/** §15.3 import history. */
export const imports = pgTable("imports", {
  id: id(),
  fileName: text().notNull(),
  batch: smallint(),
  importedBy: uuid().references(() => people.id),
  importedAt: createdAt(),
  /** Counts shown in the report: added, updated, unchanged, skipped, conflicts. */
  summary: jsonb().notNull(),
  undoneAt: timestamp({ withTimezone: true }),
  undoneBy: uuid().references(() => people.id),
});

/** Every change an import made, so "Undo last import" can reverse it exactly. */
export const importChanges = pgTable(
  "import_changes",
  {
    id: id(),
    importId: uuid()
      .notNull()
      .references(() => imports.id, { onDelete: "cascade" }),
    op: importChangeOpEnum().notNull(),
    /** Event id for insert/update; university id for batch_on. */
    objectId: uuid().notNull(),
    batch: smallint(),
    before: jsonb(),
    after: jsonb(),
  },
  (t) => [index("import_changes_import_idx").on(t.importId)],
);

/**
 * §12 audit log: who, when, what, before → after. Append-only. A trigger rejects UPDATE and DELETE
 * for everyone, including the table owner (migration 0002).
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    /** null = the system (imports run from scripts, automatic rules). */
    personId: uuid().references(() => people.id),
    action: text().notNull(),
    objectType: text().notNull(),
    objectId: text(),
    before: jsonb(),
    after: jsonb(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_log_object_idx").on(t.objectType, t.objectId),
    index("audit_log_person_idx").on(t.personId, t.at),
    index("audit_log_at_idx").on(t.at),
  ],
);
