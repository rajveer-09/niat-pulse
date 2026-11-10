// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { maskIdentifier, parseIdentifier, safeNextPath } from "@/server/auth/identifier";
import { requestCode, verifyCode } from "@/server/auth/otp";
import { signInWithPassword } from "@/server/auth/password";
import { createSession, endSession } from "@/server/auth/session";
import { signInPath } from "@/server/auth/signin-path";

export type SignInState =
  | { step: "identify"; error?: string; identifier?: string; password?: boolean }
  | { step: "code"; identifier: string; masked: string; error?: string; sentAt: number };

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Step 1: ask for a code. The same reply whether or not the person is on the list (§13.2). */
async function requestCodeAction(_: SignInState, form: FormData): Promise<SignInState> {
  const raw = String(form.get("identifier") ?? "");
  const id = parseIdentifier(raw);
  if (!id) return { step: "identify", identifier: raw, error: "Enter your email address." };
  // Codes go by email only for now (WhatsApp needs a WhatsApp Business number first)
  if (id.kind !== "email")
    return {
      step: "identify",
      identifier: raw,
      error: "Sign-in codes are sent by email. Enter your email address.",
    };
  const result = await requestCode(id, await clientIp());
  if (!result.ok) {
    return {
      step: "identify",
      identifier: raw,
      error: "Too many codes requested. Please try again in an hour.",
    };
  }
  return { step: "code", identifier: id.value, masked: maskIdentifier(id), sentAt: Date.now() };
}

/** Step 2: check the code, start a session, and go back to the page they came from. */
async function verifyCodeAction(state: SignInState, form: FormData): Promise<SignInState> {
  if (state.step !== "code") return { step: "identify" };
  const id = parseIdentifier(state.identifier);
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (!id) return { step: "identify" };
  const result = await verifyCode(id, code);
  if (!result.ok) {
    const error = {
      wrong: "That code isn't right. Check the latest message and try again.",
      expired: "That code has expired. Ask for a new one.",
      locked: "Too many tries. Please wait 15 minutes and try again.",
    }[result.error];
    return { ...state, error };
  }
  await createSession(result.personId, (await headers()).get("user-agent"));
  redirect(safeNextPath(String(form.get("next") ?? "")));
}

export async function signOutAction(form: FormData) {
  await endSession(form.get("everywhere") === "1");
  redirect(`${signInPath()}?signedOut=1`);
}

/** Accounts with a password (the super admin) can skip the code. One reply for every failure. */
async function passwordAction(form: FormData): Promise<SignInState> {
  const raw = String(form.get("identifier") ?? "");
  const id = parseIdentifier(raw);
  const password = String(form.get("password") ?? "");
  if (!id || !password)
    return {
      step: "identify",
      identifier: raw,
      password: true,
      error: "Enter your email and password.",
    };
  const result = await signInWithPassword(id, password, await clientIp());
  if (!result.ok) {
    const error = {
      wrong: "That email and password don't match.",
      locked: "Too many tries. Please wait 15 minutes and try again.",
      too_many: "Too many tries from this network. Please try again in an hour.",
    }[result.error];
    return { step: "identify", identifier: raw, password: true, error };
  }
  await createSession(result.personId, (await headers()).get("user-agent"));
  redirect(safeNextPath(String(form.get("next") ?? "")));
}

/** One action for every step, so the code step always sees the identifier from step 1. */
export async function signInAction(state: SignInState, form: FormData): Promise<SignInState> {
  const intent = form.get("intent");
  if (intent === "verify") return verifyCodeAction(state, form);
  if (intent === "password") return passwordAction(form);
  return requestCodeAction(state, form);
}
