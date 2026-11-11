// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";

import { isValidAvatar } from "@/domain/avatar";
import { hit } from "@/server/auth/rate-limit";
import { getCurrentPerson } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { people } from "@/server/db/schema";

/** Save your own profile picture: one of the emojis, or a character seed (domain/avatar.ts). */
export async function saveAvatarAction(
  value: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const person = await getCurrentPerson();
  if (!person) return { ok: false, error: "Please sign in again." };
  const limit = await hit(getDb(), `avatar:${person.id}`, 60, 20);
  if (!limit.allowed) return { ok: false, error: "Too many changes. Please wait a minute." };
  if (!isValidAvatar(value)) return { ok: false, error: "Choose a picture from the list." };
  await getDb().update(people).set({ avatar: value }).where(eq(people.id, person.id));
  refresh();
  return { ok: true };
}
