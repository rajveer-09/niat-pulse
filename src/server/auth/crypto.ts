// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

import { serverEnv } from "@/env";

/** A 6-digit sign-in code (§13.2), uniformly random. */
export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/** Codes are stored only as an HMAC, bound to the person, so a database leak doesn't reveal them. */
export function hashCode(personId: string, code: string): string {
  return createHmac("sha256", serverEnv().AUTH_SECRET)
    .update(`otp:${personId}:${code}`)
    .digest("base64url");
}

export function codeMatches(personId: string, code: string, storedHash: string): boolean {
  const a = Buffer.from(hashCode(personId, code));
  const b = Buffer.from(storedHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A session token for the cookie; only its SHA-256 is stored. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}
