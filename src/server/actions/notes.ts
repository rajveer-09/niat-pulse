// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use server";

import { and, eq } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";

import { type Actor, can } from "@/domain/permissions";
import { type NoteInput, noteInputSchema } from "@/features/notes/input";
import { hit } from "@/server/auth/rate-limit";
import { getCurrentPerson } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { auditLog, notes } from "@/server/db/schema";
import { withPerson } from "@/server/db/with-person";
import { CALENDAR_TAG } from "@/server/queries/public";

/**
 * Heads-up notes (team only): edit the wording, add dates once they're known, or
 * take a note off the list. Ops managers and admins only (§11 manage_reference), checked here:
 * sign-in → rate limit → validate → can() → transaction as the person + audit row → refresh.
 */

type Result = { ok: true } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });

async function allowed(): Promise<Actor | { error: string }> {
  const person = await getCurrentPerson();
  if (!person) return { error: "Please sign in again." };
  const limit = await hit(getDb(), `write:${person.id}`, 60, 60);
  if (!limit.allowed) return { error: "Too many changes in a minute. Please wait a moment." };
  const actor: Actor = { id: person.id, role: person.role, universityIds: person.universityIds };
  if (!can(actor, "manage_reference")) return { error: "You don't have permission to do that." };
  return actor;
}

const fields = {
  title: notes.title,
  whenText: notes.whenText,
  audience: notes.audience,
  detail: notes.detail,
  startDate: notes.startDate,
  endDate: notes.endDate,
};

export async function saveNote(raw: NoteInput): Promise<Result> {
  const actor = await allowed();
  if ("error" in actor) return fail(actor.error);
  const parsed = noteInputSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...next } = parsed.data;

  const done = await withPerson(actor, async (tx) => {
    const [before] = await tx
      .select(fields)
      .from(notes)
      .where(and(eq(notes.id, id), eq(notes.archived, false)));
    if (!before) return false;
    await tx
      .update(notes)
      .set({ ...next, updatedAt: new Date() })
      .where(eq(notes.id, id));
    await tx.insert(auditLog).values({
      personId: actor.id,
      action: before.startDate === null && next.startDate ? "note.add_dates" : "note.edit",
      objectType: "note",
      objectId: id,
      before,
      after: next,
    });
    return true;
  });
  if (!done) return fail("That note isn't on the list any more.");
  updateTag(CALENDAR_TAG);
  refresh();
  return { ok: true };
}

/** Takes a note off the heads-up list. The row stays (archived), so it can be brought back. */
export async function archiveNote(id: string): Promise<Result> {
  const actor = await allowed();
  if ("error" in actor) return fail(actor.error);
  if (!z.string().uuid().safeParse(id).success) return fail("That note isn't on the list.");

  const done = await withPerson(actor, async (tx) => {
    const [before] = await tx
      .select(fields)
      .from(notes)
      .where(and(eq(notes.id, id), eq(notes.archived, false)));
    if (!before) return false;
    await tx.update(notes).set({ archived: true, updatedAt: new Date() }).where(eq(notes.id, id));
    await tx.insert(auditLog).values({
      personId: actor.id,
      action: "note.archive",
      objectType: "note",
      objectId: id,
      before,
      after: { archived: true },
    });
    return true;
  });
  if (!done) return fail("That note isn't on the list any more.");
  updateTag(CALENDAR_TAG);
  refresh();
  return { ok: true };
}
