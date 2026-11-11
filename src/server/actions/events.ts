// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use server";

import { randomUUID } from "node:crypto";

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";

import { formatDateRange } from "@/domain/format";
import { istDate } from "@/domain/horizon";
import { type Actor, can, type EventTarget } from "@/domain/permissions";
import {
  type DidntHappenInput,
  didntHappenSchema,
  type EventInput,
  eventInputSchema,
  resolveWhen,
  scopeFor,
} from "@/features/events/input";
import { hit } from "@/server/auth/rate-limit";
import { type CurrentPerson, getCurrentPerson } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import {
  auditLog,
  eventUniversities,
  events,
  people,
  remarks,
  universities,
} from "@/server/db/schema";
import { withPerson } from "@/server/db/with-person";
import { CALENDAR_TAG } from "@/server/queries/public";

/**
 * Every change to events and remarks goes through here (§11 "every check happens on the server"):
 * sign-in → rate limit → validate → can() → transaction as the person (RLS) + audit row → refresh.
 */

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

type Tx = Parameters<Parameters<typeof withPerson>[1]>[0];

const fail = (error: string) => ({ ok: false as const, error });
const NOT_ALLOWED = "You don't have permission to do that.";

async function signedIn(): Promise<{ person: CurrentPerson; actor: Actor } | { error: string }> {
  const person = await getCurrentPerson();
  if (!person) return { error: "Please sign in again." };
  // §13.4: changes are limited to 60 a minute per person
  const limit = await hit(getDb(), `write:${person.id}`, 60, 60);
  if (!limit.allowed) return { error: "Too many changes in a minute. Please wait a moment." };
  return {
    person,
    actor: { id: person.id, role: person.role, universityIds: person.universityIds },
  };
}

function changed() {
  updateTag(CALENDAR_TAG);
  refresh();
}

/** The event as permission checks need it (university ids are uuids). */
async function loadEvent(db: Tx | ReturnType<typeof getDb>, id: string) {
  const [row] = await db
    .select({
      id: events.id,
      scope: events.scope,
      batch: events.batch,
      title: events.title,
      category: events.category,
      isExternal: events.isExternal,
      startDate: events.startDate,
      endDate: events.endDate,
      datePrecision: events.datePrecision,
      mode: events.mode,
      audience: events.audience,
      audienceNote: events.audienceNote,
      notes: events.notes,
      recordedStatus: events.recordedStatus,
      rescheduledToId: events.rescheduledToId,
      resolvedAt: events.resolvedAt,
      groupId: events.groupId,
      deletedAt: events.deletedAt,
      universityIds: sql<
        string[]
      >`coalesce((select array_agg(${eventUniversities.universityId}) from ${eventUniversities} where ${eventUniversities.eventId} = ${events.id}), '{}')`,
    })
    .from(events)
    .where(eq(events.id, id));
  return row ?? null;
}

type LoadedEvent = NonNullable<Awaited<ReturnType<typeof loadEvent>>>;

const target = (e: Pick<LoadedEvent, "scope" | "universityIds">): EventTarget => ({
  scope: e.scope,
  universityIds: e.universityIds,
});

/** The fields recorded in the audit log, before → after (§8 "Logging"). */
function snapshot(e: Partial<LoadedEvent>) {
  const { id: _id, groupId: _g, deletedAt: _d, ...rest } = e;
  return rest;
}

async function audit(
  tx: Tx,
  personId: string,
  action: string,
  objectId: string,
  before: unknown,
  after: unknown,
) {
  await tx.insert(auditLog).values({
    personId,
    action,
    objectType: "event",
    objectId,
    before: before ?? null,
    after: after ?? null,
  });
}

/**
 * The remark someone wrote in the confirmation for a status change (user, 11 Nov 2026), saved in
 * the same transaction as the change. Required for undo, optional otherwise.
 */
function remarkText(raw: string | undefined, required: boolean): string | null | { error: string } {
  const text = (raw ?? "").trim();
  if (!text) return required ? { error: "Write a remark: say why." } : null;
  if (text.length > 1000) return { error: "A remark can be at most 1,000 characters." };
  return text;
}

async function saveRemark(tx: Tx, eventId: string, personId: string, text: string | null) {
  if (!text) return;
  const [r] = await tx
    .insert(remarks)
    .values({ eventId, authorId: personId, text })
    .returning({ id: remarks.id });
  await tx.insert(auditLog).values({
    personId,
    action: "remark.add",
    objectType: "remark",
    objectId: r.id,
    after: { eventId },
  });
}

async function slugsToIds(slugs: string[]) {
  if (slugs.length === 0) return new Map<string, string>();
  const rows = await getDb()
    .select({ id: universities.id, slug: universities.slug })
    .from(universities)
    .where(and(inArray(universities.slug, slugs), eq(universities.active, true)));
  return new Map(rows.map((r) => [r.slug, r.id]));
}

// ---------- Add / edit (§8) ----------

export async function saveEvent(raw: EventInput): Promise<ActionResult<{ ids: string[] }>> {
  const auth = await signedIn();
  if ("error" in auth) return fail(auth.error);
  const { actor, person } = auth;

  const parsed = eventInputSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const input = parsed.data;
  if (!can(actor, "add_event")) return fail(NOT_ALLOWED);

  const scope = scopeFor(input);
  if (scope !== "one" && !can(actor, "add_all_campus_event")) return fail(NOT_ALLOWED);
  const idMap = await slugsToIds(input.universitySlugs);
  const uniIds = input.universitySlugs.map((s) => idMap.get(s));
  if (uniIds.some((u) => !u)) return fail("One of those universities isn't on the list.");
  const newTarget: EventTarget = {
    scope,
    universityIds: scope === "all" ? [] : (uniIds as string[]),
  };
  if (!can(actor, "edit_event", newTarget))
    return fail("You can only add events for your own university.");

  let dates: ReturnType<typeof resolveWhen>;
  try {
    dates = resolveWhen(input.when);
  } catch (e) {
    return fail((e as Error).message);
  }
  const fields = {
    title: input.title,
    category: input.category,
    isExternal: input.isExternal,
    ...dates,
    mode: input.mode,
    audience: input.audience,
    audienceNote: input.audience === "selected" ? input.audienceNote || null : null,
    notes: input.notes || null,
    scope,
  };
  const links = (eventId: string) =>
    newTarget.universityIds.map((universityId) => ({ eventId, universityId }));

  try {
    // ----- Edit one event -----
    if (input.id) {
      const before = await loadEvent(getDb(), input.id);
      if (!before || before.deletedAt) return fail("That event no longer exists.");
      if (!can(actor, "edit_event", target(before))) return fail(NOT_ALLOWED);
      const batch = input.batches.length === 1 ? input.batches[0] : before.batch;
      const today = istDate(new Date());
      const started =
        before.datePrecision === "day" && before.startDate !== null && before.startDate <= today;
      const datesChanged =
        before.startDate !== fields.startDate || before.endDate !== fields.endDate;

      const ids = await withPerson(actor, async (tx) => {
        if (input.isReschedule && started && datesChanged) {
          // §8: a reschedule keeps the original (marked Rescheduled) and links a new event.
          const [created] = await tx
            .insert(events)
            .values({
              ...fields,
              batch,
              groupId: before.groupId,
              source: "app",
              createdBy: person.id,
              updatedBy: person.id,
              editedInAppAt: new Date(),
            })
            .returning({ id: events.id });
          if (newTarget.universityIds.length)
            await tx.insert(eventUniversities).values(links(created.id));
          await tx
            .update(events)
            .set({
              recordedStatus: "rescheduled",
              rescheduledToId: created.id,
              updatedBy: person.id,
              editedInAppAt: new Date(),
            })
            .where(eq(events.id, before.id));
          await tx.insert(remarks).values({
            eventId: before.id,
            authorId: person.id,
            reason: "rescheduled",
            text: `Rescheduled to ${formatDateRange(fields.startDate, fields.endDate)}`,
          });
          await audit(tx, person.id, "event.reschedule", before.id, snapshot(before), {
            rescheduledToId: created.id,
            ...fields,
          });
          return [before.id, created.id];
        }
        await tx
          .update(events)
          .set({ ...fields, batch, updatedBy: person.id, editedInAppAt: new Date() })
          .where(eq(events.id, before.id));
        const sameLinks =
          before.universityIds.length === newTarget.universityIds.length &&
          before.universityIds.every((u) => newTarget.universityIds.includes(u));
        if (!sameLinks) {
          await tx.delete(eventUniversities).where(eq(eventUniversities.eventId, before.id));
          if (newTarget.universityIds.length)
            await tx.insert(eventUniversities).values(links(before.id));
        }
        await audit(tx, person.id, "event.update", before.id, snapshot(before), {
          ...fields,
          batch,
          universityIds: newTarget.universityIds,
        });
        return [before.id];
      });
      changed();
      return { ok: true, ids };
    }

    // ----- Add: one event per ticked batch, linked by a group id (§8) -----
    const batches: (number | null)[] = input.batches.length ? input.batches : [null];
    const groupId = batches.length > 1 ? randomUUID() : null;
    const ids = await withPerson(actor, async (tx) => {
      const created = await tx
        .insert(events)
        .values(
          batches.map((batch) => ({
            ...fields,
            batch,
            groupId,
            source: "app" as const,
            createdBy: person.id,
            updatedBy: person.id,
            editedInAppAt: new Date(),
          })),
        )
        .returning({ id: events.id });
      if (newTarget.universityIds.length)
        await tx.insert(eventUniversities).values(created.flatMap((c) => links(c.id)));
      for (const [i, c] of created.entries()) {
        await audit(tx, person.id, "event.create", c.id, null, {
          ...fields,
          batch: batches[i],
          universityIds: newTarget.universityIds,
        });
      }
      return created.map((c) => c.id);
    });
    changed();
    return { ok: true, ids };
  } catch (e) {
    console.error("[saveEvent]", e);
    return fail("Couldn't save. Please try again.");
  }
}

// ---------- Status (§9) ----------

async function forStatusChange(eventId: string) {
  const auth = await signedIn();
  if ("error" in auth) return { error: auth.error } as const;
  const event = await loadEvent(getDb(), eventId);
  if (!event || event.deletedAt) return { error: "That event no longer exists." } as const;
  if (!can(auth.actor, "mark_status", target(event))) return { error: NOT_ALLOWED } as const;
  return { ...auth, event } as const;
}

/** Mark as done (§9.1 Awaiting confirmation → Done). */
export async function markDone(eventId: string, remark?: string): Promise<ActionResult> {
  const note = remarkText(remark, false);
  if (note && typeof note === "object") return fail(note.error);
  const c = await forStatusChange(eventId);
  if ("error" in c) return fail(c.error!);
  await withPerson(c.actor, async (tx) => {
    await saveRemark(tx, eventId, c.person.id, note);
    await tx
      .update(events)
      .set({ recordedStatus: "done", updatedBy: c.person.id, editedInAppAt: new Date() })
      .where(eq(events.id, eventId));
    await audit(
      tx,
      c.person.id,
      "event.mark_done",
      eventId,
      { recordedStatus: c.event.recordedStatus },
      { recordedStatus: "done" },
    );
  });
  changed();
  return { ok: true };
}

/**
 * §9.2 "Didn't happen": reason and remarks required. "Rescheduled" with new dates creates a new
 * linked event (§9.1). Notifying people arrives in Phase 5.
 */
export async function markDidntHappen(
  raw: DidntHappenInput,
): Promise<ActionResult<{ createdEventId: string | null }>> {
  const parsed = didntHappenSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const input = parsed.data;
  const c = await forStatusChange(input.eventId);
  if ("error" in c) return fail(c.error!);
  const { event, person, actor } = c;
  const reschedule = input.reason === "rescheduled" && input.newStart && input.newEnd;

  const createdEventId = await withPerson(actor, async (tx) => {
    let created: string | null = null;
    if (reschedule) {
      const [n] = await tx
        .insert(events)
        .values({
          scope: event.scope,
          batch: event.batch,
          title: event.title,
          category: event.category,
          isExternal: event.isExternal,
          startDate: input.newStart!,
          endDate: input.newEnd!,
          datePrecision: "day",
          mode: event.mode,
          audience: event.audience,
          audienceNote: event.audienceNote,
          notes: event.notes,
          groupId: event.groupId,
          source: "app",
          createdBy: person.id,
          updatedBy: person.id,
          editedInAppAt: new Date(),
        })
        .returning({ id: events.id });
      created = n.id;
      if (event.universityIds.length) {
        await tx
          .insert(eventUniversities)
          .values(event.universityIds.map((universityId) => ({ eventId: n.id, universityId })));
      }
    }
    await tx
      .update(events)
      .set({
        recordedStatus: reschedule ? "rescheduled" : "didnt_happen",
        rescheduledToId: created ?? event.rescheduledToId,
        resolvedAt: null,
        updatedBy: person.id,
        editedInAppAt: new Date(),
      })
      .where(eq(events.id, event.id));
    await tx
      .insert(remarks)
      .values({ eventId: event.id, authorId: person.id, text: input.remark, reason: input.reason });
    await audit(tx, person.id, reschedule ? "event.reschedule" : "event.didnt_happen", event.id,
      { recordedStatus: event.recordedStatus },
      { recordedStatus: reschedule ? "rescheduled" : "didnt_happen", reason: input.reason, rescheduledToId: created }); // prettier-ignore
    return created;
  });
  changed();
  return { ok: true, createdEventId };
}

/**
 * Undo (§6.6, 5 seconds): put the recorded status back as it was. A new event made by a reschedule
 * is removed again. The remark stays: remarks are never deleted (§9.3).
 */
export async function revertStatus(
  eventId: string,
  previous: "done" | "didnt_happen" | "rescheduled" | null,
  createdEventId?: string | null,
): Promise<ActionResult> {
  const c = await forStatusChange(eventId);
  if ("error" in c) return fail(c.error!);
  await withPerson(c.actor, async (tx) => {
    if (createdEventId) {
      await tx
        .update(events)
        .set({ deletedAt: new Date(), deletedBy: c.person.id, deletedReason: "Undone" })
        .where(and(eq(events.id, createdEventId), isNull(events.deletedAt)));
    }
    await tx
      .update(events)
      .set({
        recordedStatus: previous,
        rescheduledToId: createdEventId ? null : c.event.rescheduledToId,
        updatedBy: c.person.id,
        editedInAppAt: new Date(),
      })
      .where(eq(events.id, eventId));
    await audit(
      tx,
      c.person.id,
      "event.undo_status",
      eventId,
      { recordedStatus: c.event.recordedStatus },
      { recordedStatus: previous },
    );
  });
  changed();
  return { ok: true };
}

/**
 * Undo later: take back "Done", "Didn't happen" or a reschedule at any time,
 * not only in the 5-second toast. The activity goes back to having no recorded status (and is no
 * longer closed). A reschedule's new dates are removed too, unless someone has already recorded a
 * status on them, in which case they're kept and only unlinked. The remark stays (§9.3), and the
 * audit log shows who undid what.
 */
export async function undoStatus(
  eventId: string,
  remark: string,
): Promise<ActionResult<{ removedNewDates: boolean }>> {
  const note = remarkText(remark, true);
  if (note && typeof note === "object") return fail(note.error);
  const c = await forStatusChange(eventId);
  if ("error" in c) return fail(c.error!);
  const { event, person, actor } = c;
  if (!event.recordedStatus) return fail("There's nothing to undo on this event.");

  const removedNewDates = await withPerson(actor, async (tx) => {
    await saveRemark(tx, eventId, person.id, note);
    let removed = false;
    if (event.recordedStatus === "rescheduled" && event.rescheduledToId) {
      const [next] = await tx
        .select({ status: events.recordedStatus })
        .from(events)
        .where(and(eq(events.id, event.rescheduledToId), isNull(events.deletedAt)));
      if (next && next.status === null) {
        await tx
          .update(events)
          .set({ deletedAt: new Date(), deletedBy: person.id, deletedReason: "Reschedule undone" })
          .where(eq(events.id, event.rescheduledToId));
        removed = true;
      }
    }
    await tx
      .update(events)
      .set({
        recordedStatus: null,
        rescheduledToId: event.recordedStatus === "rescheduled" ? null : event.rescheduledToId,
        resolvedAt: null,
        resolvedBy: null,
        updatedBy: person.id,
        editedInAppAt: new Date(),
      })
      .where(eq(events.id, eventId));
    await audit(
      tx,
      person.id,
      "event.undo_status",
      eventId,
      { recordedStatus: event.recordedStatus, rescheduledToId: event.rescheduledToId },
      { recordedStatus: null, removedNewDates: removed },
    );
    return removed;
  });
  changed();
  return { ok: true, removedNewDates };
}

/** Bulk "Mark done" taken back (the toast's Undo): only rows still marked done by it. */
export async function bulkUndoDone(eventIds: string[]): Promise<ActionResult<{ count: number }>> {
  const auth = await signedIn();
  if ("error" in auth) return fail(auth.error);
  if (!can(auth.actor, "bulk_edit")) return fail(NOT_ALLOWED);
  const ids = eventIds.slice(0, 500);
  const count = await withPerson(auth.actor, async (tx) => {
    const undone = await tx
      .update(events)
      .set({ recordedStatus: null, updatedBy: auth.person.id, editedInAppAt: new Date() })
      .where(
        and(inArray(events.id, ids), isNull(events.deletedAt), eq(events.recordedStatus, "done")),
      )
      .returning({ id: events.id });
    for (const d of undone)
      await audit(
        tx,
        auth.person.id,
        "event.undo_status",
        d.id,
        { recordedStatus: "done" },
        { recordedStatus: null, bulk: true },
      );
    return undone.length;
  });
  changed();
  return { ok: true, count };
}

/** Close a "didn't happen" item without rescheduling, so it leaves Needs attention (§3). */
export async function setResolved(
  eventId: string,
  resolved: boolean,
  remark?: string,
): Promise<ActionResult> {
  const note = remarkText(remark, false);
  if (note && typeof note === "object") return fail(note.error);
  const c = await forStatusChange(eventId);
  if ("error" in c) return fail(c.error!);
  await withPerson(c.actor, async (tx) => {
    await saveRemark(tx, eventId, c.person.id, note);
    await tx
      .update(events)
      .set({
        resolvedAt: resolved ? new Date() : null,
        resolvedBy: resolved ? c.person.id : null,
        editedInAppAt: new Date(),
      })
      .where(eq(events.id, eventId));
    await audit(tx, c.person.id, resolved ? "event.close" : "event.reopen", eventId, null, null);
  });
  changed();
  return { ok: true };
}

/** Bulk "Mark done" from the Events list (ops and admin, §7.4). */
export async function bulkMarkDone(
  eventIds: string[],
  remark?: string,
): Promise<ActionResult<{ count: number; ids: string[] }>> {
  const note = remarkText(remark, false);
  if (note && typeof note === "object") return fail(note.error);
  const auth = await signedIn();
  if ("error" in auth) return fail(auth.error);
  if (!can(auth.actor, "bulk_edit")) return fail(NOT_ALLOWED);
  const ids = eventIds.slice(0, 500);
  const changedIds = await withPerson(auth.actor, async (tx) => {
    const done = await tx
      .update(events)
      .set({ recordedStatus: "done", updatedBy: auth.person.id, editedInAppAt: new Date() })
      .where(and(inArray(events.id, ids), isNull(events.deletedAt), isNull(events.recordedStatus)))
      .returning({ id: events.id });
    for (const d of done) {
      await saveRemark(tx, d.id, auth.person.id, note);
      await audit(
        tx,
        auth.person.id,
        "event.mark_done",
        d.id,
        { recordedStatus: null },
        { recordedStatus: "done", bulk: true },
      );
    }
    return done.map((d) => d.id);
  });
  changed();
  // The ids it actually changed (already-done ones are skipped), so Undo touches only these
  return { ok: true, count: changedIds.length, ids: changedIds };
}

// ---------- Delete (§8 "Removing") ----------

/** Ops and admin only, with a reason. Kept in the audit log and restorable (soft delete). */
export async function deleteEvent(eventId: string, reason: string): Promise<ActionResult> {
  const auth = await signedIn();
  if ("error" in auth) return fail(auth.error);
  if (!can(auth.actor, "delete_event")) return fail(NOT_ALLOWED);
  const why = reason.trim().slice(0, 1000);
  if (!why) return fail("Say why it's being removed.");
  const event = await loadEvent(getDb(), eventId);
  if (!event || event.deletedAt) return fail("That event no longer exists.");
  await withPerson(auth.actor, async (tx) => {
    await tx
      .update(events)
      .set({ deletedAt: new Date(), deletedBy: auth.person.id, deletedReason: why })
      .where(eq(events.id, eventId));
    await audit(tx, auth.person.id, "event.delete", eventId, snapshot(event), {
      deletedReason: why,
    });
  });
  changed();
  return { ok: true };
}

export async function restoreEvent(eventId: string): Promise<ActionResult> {
  const auth = await signedIn();
  if ("error" in auth) return fail(auth.error);
  if (!can(auth.actor, "delete_event")) return fail(NOT_ALLOWED);
  await withPerson(auth.actor, async (tx) => {
    await tx
      .update(events)
      .set({ deletedAt: null, deletedBy: null, deletedReason: null })
      .where(eq(events.id, eventId));
    await audit(tx, auth.person.id, "event.restore", eventId, null, null);
  });
  changed();
  return { ok: true };
}

// ---------- Remarks (§9.3) ----------

export async function addRemark(eventId: string, text: string): Promise<ActionResult> {
  const auth = await signedIn();
  if ("error" in auth) return fail(auth.error);
  const body = text.trim();
  if (!body) return fail("Write a remark first.");
  if (body.length > 1000) return fail("A remark can be at most 1,000 characters.");
  const event = await loadEvent(getDb(), eventId);
  if (!event || event.deletedAt) return fail("That event no longer exists.");
  if (!can(auth.actor, "add_remark", target(event))) return fail(NOT_ALLOWED);
  await withPerson(auth.actor, async (tx) => {
    const [r] = await tx
      .insert(remarks)
      .values({ eventId, authorId: auth.person.id, text: body })
      .returning({ id: remarks.id });
    await tx.insert(auditLog).values({
      personId: auth.person.id,
      action: "remark.add",
      objectType: "remark",
      objectId: r.id,
      after: { eventId },
    });
  });
  changed();
  return { ok: true };
}

/** Authors can edit their own remark for 15 minutes; after that it's locked (§9.3, RLS too). */
export async function editRemark(remarkId: string, text: string): Promise<ActionResult> {
  const auth = await signedIn();
  if ("error" in auth) return fail(auth.error);
  const body = text.trim();
  if (!body || body.length > 1000) return fail("A remark needs 1 to 1,000 characters.");
  const updated = await withPerson(auth.actor, async (tx) => {
    const [before] = await tx
      .select({ text: remarks.text })
      .from(remarks)
      .where(eq(remarks.id, remarkId));
    const rows = await tx
      .update(remarks)
      .set({ text: body, editedAt: new Date() })
      .where(
        and(
          eq(remarks.id, remarkId),
          eq(remarks.authorId, auth.person.id),
          sql`${remarks.createdAt} > now() - interval '15 minutes'`,
        ),
      )
      .returning({ id: remarks.id });
    if (rows.length) {
      await tx.insert(auditLog).values({
        personId: auth.person.id,
        action: "remark.edit",
        objectType: "remark",
        objectId: remarkId,
        before: { text: before?.text },
        after: { text: body },
      });
    }
    return rows.length;
  });
  if (!updated) return fail("This remark can no longer be edited (15 minutes have passed).");
  changed();
  return { ok: true };
}

// ---------- Drawer details (signed in) ----------

export interface EventDetails {
  remarks: {
    id: string;
    text: string;
    reason: string | null;
    authorName: string;
    createdAt: string;
    editedAt: string | null;
    canEdit: boolean;
  }[];
  history: { action: string; personName: string; at: string }[];
}

/** Remarks timeline and change history for the drawer (§6.5). Never available to the public. */
export async function getEventDetails(eventId: string): Promise<ActionResult<EventDetails>> {
  const person = await getCurrentPerson();
  if (!person) return fail("Please sign in again.");
  const db = getDb();
  const [remarkRows, historyRows] = await Promise.all([
    db
      .select({
        id: remarks.id,
        text: remarks.text,
        reason: remarks.reason,
        authorId: remarks.authorId,
        authorName: people.name,
        createdAt: remarks.createdAt,
        editedAt: remarks.editedAt,
      })
      .from(remarks)
      .leftJoin(people, eq(people.id, remarks.authorId))
      .where(eq(remarks.eventId, eventId))
      .orderBy(desc(remarks.createdAt)),
    db
      .select({ action: auditLog.action, personName: people.name, at: auditLog.at })
      .from(auditLog)
      .leftJoin(people, eq(people.id, auditLog.personId))
      .where(and(eq(auditLog.objectType, "event"), eq(auditLog.objectId, eventId)))
      .orderBy(desc(auditLog.at))
      .limit(20),
  ]);
  const fifteenMin = 15 * 60_000;
  return {
    ok: true,
    remarks: remarkRows.map((r) => ({
      id: r.id,
      text: r.text,
      reason: r.reason,
      authorName: r.authorName ?? "From the imported sheet",
      createdAt: r.createdAt.toISOString(),
      editedAt: r.editedAt?.toISOString() ?? null,
      canEdit: r.authorId === person.id && Date.now() - r.createdAt.getTime() < fifteenMin,
    })),
    history: historyRows.map((h) => ({
      action: h.action,
      personName: h.personName ?? "System",
      at: h.at.toISOString(),
    })),
  };
}
