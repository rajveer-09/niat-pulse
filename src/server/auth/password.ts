// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import "server-only";

import { and, eq } from "drizzle-orm";

import { type Db, getDb } from "@/server/db/client";
import { auditLog, people } from "@/server/db/schema";

import type { Identifier } from "./identifier";
import { hashPassword, passwordMatches, passwordProblem } from "./password-hash";
import { hit, lock, lockedUntil, reset } from "./rate-limit";

// Generous: a campus network puts many staff behind one address; accounts lock on their own
const MAX_TRIES_PER_IP_PER_HOUR = 200;
/** 5 wrong passwords lock the account for 15 minutes. */
const MAX_WRONG = 5;
const LOCK_SECONDS = 15 * 60;

export type PasswordSignIn =
  { ok: true; personId: string } | { ok: false; error: "wrong" | "locked" | "too_many" };

/**
 * Sign in with email and password (an admin sets each person's first password). The same
 * "wrong" reply whether the person doesn't exist, has no password yet or typed it wrong (§13.2);
 * 5 wrong tries lock the account for 15 minutes.
 */
export async function signInWithPassword(
  id: Identifier,
  password: string,
  ip: string,
  db: Db = getDb(),
): Promise<PasswordSignIn> {
  const perIp = await hit(db, `pw-ip:${ip}`, 3600, MAX_TRIES_PER_IP_PER_HOUR);
  if (!perIp.allowed) return { ok: false, error: "too_many" };
  const where = id.kind === "email" ? eq(people.email, id.value) : eq(people.whatsapp, id.value);
  const [person] = await db
    .select({ id: people.id, hash: people.passwordHash })
    .from(people)
    .where(and(where, eq(people.active, true), eq(people.canSignIn, true)))
    .limit(1);
  if (person && (await lockedUntil(db, `pw-lock:${person.id}`)))
    return { ok: false, error: "locked" };
  // Always run a hash comparison, so timing doesn't reveal whether the account exists
  const ok = await passwordMatches(password, person?.hash ?? DUMMY_HASH);
  if (!person || !person.hash || !ok) {
    if (person) {
      const failures = await hit(db, `pw-fail:${person.id}`, LOCK_SECONDS, MAX_WRONG - 1);
      if (!failures.allowed) {
        await lock(db, `pw-lock:${person.id}`, LOCK_SECONDS);
        await db.insert(auditLog).values({ personId: person.id, action: "auth.locked", objectType: "person", objectId: person.id }); // prettier-ignore
        return { ok: false, error: "locked" };
      }
    }
    return { ok: false, error: "wrong" };
  }
  await reset(db, `pw-fail:${person.id}`);
  return { ok: true, personId: person.id };
}

/** Change your own password: the current one must match. */
export async function changeOwnPassword(
  personId: string,
  current: string,
  next: string,
  db: Db = getDb(),
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [person] = await db
    .select({ hash: people.passwordHash })
    .from(people)
    .where(eq(people.id, personId))
    .limit(1);
  if (!person?.hash)
    return { ok: false, error: "Your account has no password yet. Ask an admin to set one." };
  if (!(await passwordMatches(current, person.hash)))
    return { ok: false, error: "Your current password isn't right." };
  const problem = passwordProblem(next);
  if (problem) return { ok: false, error: problem };
  if (next === current) return { ok: false, error: "Choose a password you haven't used here." };
  await db
    .update(people)
    .set({ passwordHash: await hashPassword(next) })
    .where(eq(people.id, personId));
  await db.insert(auditLog).values({ personId, action: "person.password_change", objectType: "person", objectId: personId }); // prettier-ignore
  return { ok: true };
}

/** A fixed hash of a random string, compared against when there is no real one. */
const DUMMY_HASH = "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA$" + "A".repeat(86);
