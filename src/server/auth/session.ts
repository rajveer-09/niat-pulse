// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import "server-only";

import { and, eq, gt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";

import type { Role } from "@/domain/permissions";
import { getDb } from "@/server/db/client";
import { auditLog, people, personUniversities, sessions, universities } from "@/server/db/schema";

import { generateSessionToken, hashToken } from "./crypto";

/** §13.2: stay signed in for 30 days on the same device. */
export const SESSION_COOKIE = "cap_session";
export const SESSION_DAYS = 30;

export interface CurrentPerson {
  id: string;
  name: string;
  role: Role;
  email: string | null;
  /** University ids (uuids), for permission checks and RLS. */
  universityIds: string[];
  /** The same universities as slugs, for the browser. */
  universitySlugs: string[];
  sessionId: string;
  /** Has a password set, so may change it. */
  hasPassword: boolean;
  /** Profile picture ("emoji:…" / "char:…"), or null for the default character. */
  avatar: string | null;
}

export async function createSession(personId: string, userAgent: string | null) {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const db = getDb();
  const [s] = await db
    .insert(sessions)
    .values({
      tokenHash: hashToken(token),
      personId,
      expiresAt,
      userAgent: userAgent?.slice(0, 300) ?? null,
    })
    .returning({ id: sessions.id });
  await db.update(people).set({ lastActiveAt: new Date() }).where(eq(people.id, personId));
  await db
    .insert(auditLog)
    .values({ personId, action: "auth.sign_in", objectType: "session", objectId: s.id });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * The signed-in person for this request, or null. Checks the session hasn't expired and the person
 * is still active with "Can sign in" on, so deactivating someone ends their sessions at once (§12).
 */
export const getCurrentPerson = cache(async (): Promise<CurrentPerson | null> => {
  await connection(); // always request-time: sessions must never be prerendered or cached
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const [row] = await db
    .select({
      sessionId: sessions.id,
      lastSeenAt: sessions.lastSeenAt,
      id: people.id,
      name: people.name,
      role: people.role,
      email: people.email,
      hasPassword: sql<boolean>`${people.passwordHash} is not null`,
      avatar: people.avatar,
      universityIds: sql<
        string[]
      >`coalesce(array_agg(${personUniversities.universityId}) filter (where ${personUniversities.universityId} is not null), '{}')`,
      universitySlugs: sql<
        string[]
      >`coalesce(array_agg(${universities.slug}) filter (where ${universities.slug} is not null), '{}')`,
    })
    .from(sessions)
    .innerJoin(people, eq(people.id, sessions.personId))
    .leftJoin(personUniversities, eq(personUniversities.personId, people.id))
    .leftJoin(universities, eq(universities.id, personUniversities.universityId))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, sql`now()`),
        eq(people.active, true),
        eq(people.canSignIn, true),
      ),
    )
    .groupBy(sessions.id, people.id);
  if (!row) return null;

  // Keep "last active" roughly current without a write on every request.
  if (Date.now() - row.lastSeenAt.getTime() > 3_600_000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.sessionId));
    await db.update(people).set({ lastActiveAt: new Date() }).where(eq(people.id, row.id));
  }
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    email: row.email,
    universityIds: row.universityIds,
    universitySlugs: row.universitySlugs,
    sessionId: row.sessionId,
    hasPassword: row.hasPassword,
    avatar: row.avatar,
  };
});

export async function endSession(everywhere = false) {
  const person = await getCurrentPerson();
  const store = await cookies();
  if (person) {
    const db = getDb();
    await db
      .delete(sessions)
      .where(everywhere ? eq(sessions.personId, person.id) : eq(sessions.id, person.sessionId));
    await db.insert(auditLog).values({
      personId: person.id,
      action: everywhere ? "auth.sign_out_everywhere" : "auth.sign_out",
      objectType: "session",
      objectId: person.sessionId,
    });
  }
  store.delete(SESSION_COOKIE);
}

/** Deactivating a person signs them out everywhere at once (§12, §13.2). Used by the admin panel. */
export async function endAllSessionsFor(personId: string) {
  await getDb().delete(sessions).where(eq(sessions.personId, personId));
}
