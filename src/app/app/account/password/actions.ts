// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use server";

import { changeOwnPassword } from "@/server/auth/password";
import { hit } from "@/server/auth/rate-limit";
import { getCurrentPerson } from "@/server/auth/session";
import { getDb } from "@/server/db/client";

export type PasswordState = { ok?: boolean; error?: string };

/** Change your own password (accounts that sign in with one). The current password must match. */
export async function changePasswordAction(
  _: PasswordState,
  form: FormData,
): Promise<PasswordState> {
  const person = await getCurrentPerson();
  if (!person) return { error: "Please sign in again." };
  const limit = await hit(getDb(), `pw-change:${person.id}`, 900, 5);
  if (!limit.allowed) return { error: "Too many tries. Please wait 15 minutes." };
  const next = String(form.get("next") ?? "");
  if (next !== String(form.get("confirm") ?? ""))
    return { error: "The new passwords don't match." };
  const r = await changeOwnPassword(person.id, String(form.get("current") ?? ""), next);
  return r.ok ? { ok: true } : { error: r.error };
}
