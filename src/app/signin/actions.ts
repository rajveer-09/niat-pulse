// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { parseIdentifier, safeNextPath } from "@/server/auth/identifier";
import { signInWithPassword } from "@/server/auth/password";
import { createSession, endSession } from "@/server/auth/session";
import { signInPath } from "@/server/auth/signin-path";

export type SignInState = { error?: string; identifier?: string };

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/**
 * Email and password (an admin sets each person's password). One reply for every failure, so
 * nobody can tell who is on the list (§13.2).
 */
export async function signInAction(_: SignInState, form: FormData): Promise<SignInState> {
  const raw = String(form.get("identifier") ?? "");
  const id = parseIdentifier(raw);
  const password = String(form.get("password") ?? "");
  if (!id || id.kind !== "email" || !password)
    return { identifier: raw, error: "Enter your email address and password." };
  const result = await signInWithPassword(id, password, await clientIp());
  if (!result.ok) {
    const error = {
      wrong: "That email and password don't match.",
      locked: "Too many tries. Please wait 15 minutes and try again.",
      too_many: "Too many tries from this network. Please try again in an hour.",
    }[result.error];
    return { identifier: raw, error };
  }
  await createSession(result.personId, (await headers()).get("user-agent"));
  redirect(safeNextPath(String(form.get("next") ?? "")));
}

export async function signOutAction(form: FormData) {
  await endSession(form.get("everywhere") === "1");
  redirect(`${signInPath()}?signedOut=1`);
}
