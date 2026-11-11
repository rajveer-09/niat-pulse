// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { createdAt, id, updatedAt } from "./columns";

/** §15.1 University. */
export const universities = pgTable(
  "universities",
  {
    id: id(),
    slug: text().notNull(),
    name: text().notNull(),
    city: text(),
    state: text(),
    /** ISO weekdays that are working days (1 = Monday … 7 = Sunday). Default Monday–Saturday (§9.4). */
    workingDays: smallint()
      .array()
      .notNull()
      .default(sql`'{1,2,3,4,5,6}'::smallint[]`),
    active: boolean().notNull().default(true),
    /** Fake development data (seed:demo). Real universities come from the client's sheets. */
    isDemo: boolean().notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("universities_slug_key").on(t.slug),
    uniqueIndex("universities_name_key").on(sql`lower(${t.name})`),
    check(
      "universities_working_days_valid",
      sql`${t.workingDays} <@ '{1,2,3,4,5,6,7}'::smallint[]`,
    ),
  ],
);

/** Other spellings used to match names on import (§12, §15.4), e.g. "Geeta" = "Geeta University". */
export const universityAliases = pgTable(
  "university_aliases",
  {
    id: id(),
    universityId: uuid()
      .notNull()
      .references(() => universities.id, { onDelete: "cascade" }),
    /** Stored already normalised (see domain/text.ts normaliseName). */
    alias: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("university_aliases_alias_key").on(t.alias),
    index("university_aliases_university_idx").on(t.universityId),
  ],
);

/**
 * Which batches each university has (§7.5 batch rule). Not in this table = hidden.
 * In the table and active but with no events = "not planned" (red).
 */
export const universityBatches = pgTable(
  "university_batches",
  {
    universityId: uuid()
      .notNull()
      .references(() => universities.id, { onDelete: "cascade" }),
    batch: smallint().notNull(),
    active: boolean().notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.universityId, t.batch] }),
    check("university_batches_batch_valid", sql`${t.batch} between 2000 and 2100`),
  ],
);
