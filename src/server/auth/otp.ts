// NIAT Pulse · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import "server-only";

import { and, desc, eq, gt, isNull } from "drizzle-orm";

import { type Db, getDb } from "@/server/db/client";
import { auditLog, otpCodes, people } from "@/server/db/schema";

import { codeMatches, generateCode, hashCode } from "./crypto";
import type { Identifier } from "./identifier";
import { hit, lock, lockedUntil, reset } from "./rate-limit";
import { sendSignInCode } from "./senders";

/**
 * §13.2 one-time codes:
 * - only people on the list with "Can sign in" get a code; everyone sees the same reply
 * - codes last 10 minutes; at most 5 requests an hour per email or number (and 20 per IP)
 * - 5 wrong codes → locked for 15 minutes
 */
export const CODE_TTL_SECONDS = 10 * 60;
export const MAX_REQUESTS_PER_HOUR = 5;
export const MAX_REQUESTS_PER_IP_PER_HOUR = 20;
export const MAX_WRONG_CODES = 5;
export const LOCK_SECONDS = 15 * 60;

export async function findSignInPerson(db: Db, id: Identifier) {
  const where = id.kind === "email" ? eq(people.email, id.value) : eq(people.whatsapp, id.value);
  const [person] = await db
    .select({ id: people.id, name: people.name })
    .from(people)
    .where(and(where, eq(people.active, true), eq(people.canSignIn, true)))
    .limit(1);
  return person ?? null;
}

export type RequestCodeResult = { ok: true } | { ok: false; error: "too_many" };

export async function requestCode(
  id: Identifier,
  ip: string,
  db: Db = getDb(),
): Promise<RequestCodeResult> {
  // Counted for every identifier, known or not, so the limit itself reveals nothing.
  const [perId, perIp] = await Promise.all([
    hit(db, `otp-req:${id.value}`, 3600, MAX_REQUESTS_PER_HOUR),
    hit(db, `otp-req-ip:${ip}`, 3600, MAX_REQUESTS_PER_IP_PER_HOUR),
  ]);
  if (!perId.allowed || !perIp.allowed) return { ok: false, error: "too_many" };

  const person = await findSignInPerson(db, id);
  if (!person) return { ok: true }; // same reply as for people on the list (§13.2)
  if (await lockedUntil(db, `otp-lock:${person.id}`)) return { ok: true };

  const code = generateCode();
  await db.transaction(async (tx) => {
    // Only the newest code works.
    await tx
      .update(otpCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpCodes.personId, person.id), isNull(otpCodes.consumedAt)));
    await tx.insert(otpCodes).values({
      personId: person.id,
      channel: id.kind,
      codeHash: hashCode(person.id, code),
      expiresAt: new Date(Date.now() + CODE_TTL_SECONDS * 1000),
    });
  });
  try {
    await sendSignInCode(id, code, person.name);
  } catch (err) {
    console.error("[sign-in] code delivery failed:", (err as Error).message);
  }
  return { ok: true };
}

export type VerifyResult =
  { ok: true; personId: string } | { ok: false; error: "wrong" | "expired" | "locked" };

export async function verifyCode(
  id: Identifier,
  code: string,
  db: Db = getDb(),
): Promise<VerifyResult> {
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "wrong" };
  const person = await findSignInPerson(db, id);
  if (!person) return { ok: false, error: "wrong" };
  const lockKey = `otp-lock:${person.id}`;
  if (await lockedUntil(db, lockKey)) return { ok: false, error: "locked" };

  const [latest] = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.personId, person.id), isNull(otpCodes.consumedAt)))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);
  if (!latest) return { ok: false, error: "expired" };
  if (latest.expiresAt <= new Date()) return { ok: false, error: "expired" };

  if (!codeMatches(person.id, code, latest.codeHash)) {
    const failures = await hit(db, `otp-fail:${person.id}`, LOCK_SECONDS, MAX_WRONG_CODES - 1);
    await db
      .update(otpCodes)
      .set({ attempts: latest.attempts + 1 })
      .where(eq(otpCodes.id, latest.id));
    if (!failures.allowed) {
      await lock(db, lockKey, LOCK_SECONDS);
      await db.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, latest.id));
      await db.insert(auditLog).values({ personId: person.id, action: "auth.locked", objectType: "person", objectId: person.id }); // prettier-ignore
      return { ok: false, error: "locked" };
    }
    return { ok: false, error: "wrong" };
  }

  // Consume atomically: a code works once, even if submitted twice at the same moment.
  const consumed = await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(otpCodes.id, latest.id),
        isNull(otpCodes.consumedAt),
        gt(otpCodes.expiresAt, new Date()),
      ),
    )
    .returning({ id: otpCodes.id });
  if (consumed.length === 0) return { ok: false, error: "expired" };
  await reset(db, `otp-fail:${person.id}`);
  return { ok: true, personId: person.id };
}
