// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { createdAt, id, updatedAt } from "./columns";
import { channelEnum, roleEnum } from "./enums";
import { universities } from "./universities";

/** §15.1 Person: one list for everyone, including people who only receive messages (§12). */
export const people = pgTable(
  "people",
  {
    id: id(),
    name: text().notNull(),
    role: roleEnum().notNull(),
    /** Stored lower-cased. */
    email: text(),
    /** E.164, e.g. +919876543210. */
    whatsapp: text(),
    canSignIn: boolean().notNull().default(false),
    receivesMessages: boolean().notNull().default(true),
    active: boolean().notNull().default(true),
    lastActiveAt: timestamp({ withTimezone: true }),
    deactivatedAt: timestamp({ withTimezone: true }),
    /** Deleted after deactivation: gone from every list and can never sign in again. The row stays
     *  because the append-only audit log refers to it. */
    deletedAt: timestamp({ withTimezone: true }),
    /** scrypt hash (server/auth/password.ts): everyone signs in with email and a password an admin
     *  sets. Never the password itself. */
    passwordHash: text(),
    /** Profile picture: "emoji:🦊" or "char:<seed>" (an illustrated character); null = a character from their id. */
    avatar: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("people_email_key").on(t.email),
    uniqueIndex("people_whatsapp_key").on(t.whatsapp),
    check("people_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("people_whatsapp_e164", sql`${t.whatsapp} ~ '^\\+[1-9][0-9]{7,14}$'`),
    check(
      "people_contact_for_sign_in",
      sql`not ${t.canSignIn} or ${t.email} is not null or ${t.whatsapp} is not null`,
    ),
  ],
);

/** Universities a person covers. Campus contacts may cover more than one (§11). */
export const personUniversities = pgTable(
  "person_universities",
  {
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    universityId: uuid()
      .notNull()
      .references(() => universities.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.personId, t.universityId] }),
    index("person_universities_university_idx").on(t.universityId),
  ],
);

/** §13.2 sessions: 30 days, token stored only as a hash. Used from Phase 3. */
export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    tokenHash: text().notNull(),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    userAgent: text(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_key").on(t.tokenHash),
    index("sessions_person_idx").on(t.personId),
  ],
);

/** §13.2 one-time 6-digit codes, valid 10 minutes, stored only as a hash. Used from Phase 3. */
export const otpCodes = pgTable(
  "otp_codes",
  {
    id: id(),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    channel: channelEnum().notNull(),
    codeHash: text().notNull(),
    attempts: integer().notNull().default(0),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    consumedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("otp_codes_person_idx").on(t.personId, t.createdAt)],
);

/** Fixed-window counters for sign-in and message limits (§13.2, §13.3). Used from Phase 3. */
export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  windowStart: timestamp({ withTimezone: true }).notNull(),
  count: integer().notNull().default(0),
  lockedUntil: timestamp({ withTimezone: true }),
});
