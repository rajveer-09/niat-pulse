// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Applying and undoing imports (§12 "Import & data", §15.3). Every change an import makes is
 * recorded in import_changes so "Undo last import" can reverse it exactly, and one audit row is
 * written per import or undo.
 *
 * Known limit: remarks can never be deleted (§9.3), so undoing an import leaves the remarks it added.
 * They stay attached to the (now removed) events and are never shown.
 */
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";

import { type CategoryKeyword, DEFAULT_CATEGORY_KEYWORDS } from "@/domain/category";
import { normaliseName, slugify } from "@/domain/text";
import type { Db } from "@/server/db/client";
import {
  auditLog,
  categoryKeywords,
  eventUniversities,
  events,
  importChanges,
  imports,
  remarks,
  universities,
  universityAliases,
  universityBatches,
} from "@/server/db/schema";

import type { EventFields, ExistingEvent, ImportPlan, UniversityRef } from "./plan";
import { summarisePlan } from "./plan";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const CHUNK = 500;
function chunks<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK));
  return out;
}

// ---------- Loading what the planner needs ----------

export async function loadUniversities(db: Db | Tx): Promise<UniversityRef[]> {
  const rows = await db
    .select({
      id: universities.id,
      name: universities.name,
      active: universities.active,
      alias: universityAliases.alias,
    })
    .from(universities)
    .leftJoin(universityAliases, eq(universityAliases.universityId, universities.id));
  const byId = new Map<string, UniversityRef & { aliases: string[] }>();
  for (const r of rows) {
    const u = byId.get(r.id) ?? { id: r.id, name: r.name, active: r.active, aliases: [] };
    if (r.alias) u.aliases.push(r.alias);
    byId.set(r.id, u);
  }
  return [...byId.values()];
}

export async function loadKeywords(db: Db | Tx): Promise<CategoryKeyword[]> {
  const rows = await db.select().from(categoryKeywords);
  return rows.length > 0 ? rows : [...DEFAULT_CATEGORY_KEYWORDS];
}

/** Non-deleted single-university events for this batch (or all batches), with imported remarks. */
export async function loadExistingEvents(db: Db | Tx, batch: number): Promise<ExistingEvent[]> {
  const rows = await db
    .select({
      id: events.id,
      universityId: eventUniversities.universityId,
      batch: events.batch,
      title: events.title,
      category: events.category,
      isExternal: events.isExternal,
      startDate: events.startDate,
      endDate: events.endDate,
      datePrecision: events.datePrecision,
      editedInAppAt: events.editedInAppAt,
      importedRemarks: sql<string[]>`coalesce(
        (select array_agg(${remarks.text}) from ${remarks}
         where ${remarks.eventId} = ${events.id} and ${remarks.authorId} is null), '{}')`,
    })
    .from(events)
    .innerJoin(eventUniversities, eq(eventUniversities.eventId, events.id))
    .where(
      and(
        isNull(events.deletedAt),
        eq(events.scope, "one"),
        or(eq(events.batch, batch), isNull(events.batch)),
      ),
    );
  return rows;
}

export async function loadUniversitiesWithBatch(db: Db | Tx, batch: number): Promise<Set<string>> {
  const rows = await db
    .select({ id: universityBatches.universityId })
    .from(universityBatches)
    .where(and(eq(universityBatches.batch, batch), eq(universityBatches.active, true)));
  return new Set(rows.map((r) => r.id));
}

/**
 * Explicitly add universities that aren't known yet (first go-live only; the preview lists them
 * first, so nothing is created silently). Returns the new ids.
 */
export async function addUniversities(
  db: Db | Tx,
  names: readonly string[],
  personId: string | null = null,
): Promise<string[]> {
  if (names.length === 0) return [];
  return db.transaction(async (tx) => {
    const created = await tx
      .insert(universities)
      .values(names.map((name) => ({ name, slug: slugify(name) })))
      .returning({ id: universities.id, name: universities.name });
    await tx
      .insert(universityAliases)
      .values(created.map((u) => ({ universityId: u.id, alias: normaliseName(u.name) })));
    await tx.insert(auditLog).values({
      personId,
      action: "universities.add_from_import",
      objectType: "university",
      after: { names },
    });
    return created.map((u) => u.id);
  });
}

// ---------- Apply ----------

const fieldsOf = (e: EventFields) => ({
  title: e.title,
  category: e.category,
  isExternal: e.isExternal,
  startDate: e.startDate,
  endDate: e.endDate,
  datePrecision: e.datePrecision,
});

export interface ApplyOptions {
  plan: ImportPlan;
  fileName: string;
  batch: number;
  personId?: string | null;
}

export async function applyImport(
  db: Db | Tx,
  { plan, fileName, batch, personId = null }: ApplyOptions,
) {
  const summary = summarisePlan(plan);
  return db.transaction(async (tx) => {
    const [imp] = await tx
      .insert(imports)
      .values({
        fileName,
        batch,
        importedBy: personId,
        summary: { ...summary, skippedRows: plan.skipped },
      })
      .returning({ id: imports.id });

    // Batches switched on by this sheet (§7.5)
    for (const universityId of plan.batchActivations) {
      const [before] = await tx
        .select({ active: universityBatches.active })
        .from(universityBatches)
        .where(
          and(eq(universityBatches.universityId, universityId), eq(universityBatches.batch, batch)),
        );
      await tx
        .insert(universityBatches)
        .values({ universityId, batch, active: true })
        .onConflictDoUpdate({
          target: [universityBatches.universityId, universityBatches.batch],
          set: { active: true },
        });
      await tx.insert(importChanges).values({
        importId: imp.id,
        op: "batch_on",
        objectId: universityId,
        batch,
        before: before ? { existed: true, active: before.active } : { existed: false },
      });
    }

    // New events
    for (const part of chunks(plan.inserts)) {
      const created = await tx
        .insert(events)
        .values(
          part.map((p) => ({
            ...fieldsOf(p),
            scope: "one" as const,
            batch: p.batch,
            source: "import" as const,
            importId: imp.id,
            createdBy: personId,
            updatedBy: personId,
          })),
        )
        .returning({ id: events.id });
      await tx
        .insert(eventUniversities)
        .values(created.map((c, i) => ({ eventId: c.id, universityId: part[i].universityId })));
      const newRemarks = created
        .map((c, i) => ({ eventId: c.id, text: part[i].remark }))
        .filter((r): r is { eventId: string; text: string } => !!r.text);
      if (newRemarks.length) await tx.insert(remarks).values(newRemarks);
      await tx.insert(importChanges).values(
        created.map((c, i) => ({
          importId: imp.id,
          op: "insert" as const,
          objectId: c.id,
          after: { ...fieldsOf(part[i]), universityId: part[i].universityId, batch: part[i].batch },
        })),
      );
    }

    // Changed events (including conflicts the person ticked)
    for (const u of plan.updates) {
      await tx
        .update(events)
        .set({ ...fieldsOf(u.next), importId: imp.id, updatedBy: personId })
        .where(eq(events.id, u.existing.id));
      if (u.next.remark) {
        await tx.insert(remarks).values({ eventId: u.existing.id, text: u.next.remark });
      }
      await tx.insert(importChanges).values({
        importId: imp.id,
        op: "update",
        objectId: u.existing.id,
        before: fieldsOf(u.existing),
        after: fieldsOf(u.next),
      });
    }

    // Unchanged events that gain an imported remark
    if (plan.remarkOnly.length) {
      await tx
        .insert(remarks)
        .values(plan.remarkOnly.map((r) => ({ eventId: r.existing.id, text: r.remark })));
    }

    await tx.insert(auditLog).values({
      personId,
      action: "import.apply",
      objectType: "import",
      objectId: imp.id,
      after: { fileName, batch, ...summary },
    });
    return { importId: imp.id, summary };
  });
}

// ---------- Undo ----------

export class UndoBlockedError extends Error {
  constructor(
    message: string,
    readonly editedEventIds: string[],
  ) {
    super(message);
  }
}

/**
 * Reverse the most recent import that hasn't been undone. Events it added are removed (soft delete,
 * restorable); events it changed get their previous details back; batches it switched on are
 * switched off again. Refuses if someone edited those events in the app since, unless `force`.
 */
export async function undoLastImport(
  db: Db | Tx,
  { personId = null, force = false }: { personId?: string | null; force?: boolean } = {},
) {
  const [last] = await db
    .select()
    .from(imports)
    .where(isNull(imports.undoneAt))
    .orderBy(desc(imports.importedAt))
    .limit(1);
  if (!last) return null;

  const changes = await db.select().from(importChanges).where(eq(importChanges.importId, last.id));
  const eventIds = changes.filter((c) => c.op !== "batch_on").map((c) => c.objectId);

  if (!force && eventIds.length) {
    const edited = await db
      .select({ id: events.id })
      .from(events)
      .where(and(inArray(events.id, eventIds), sql`${events.editedInAppAt} > ${last.importedAt}`));
    if (edited.length) {
      throw new UndoBlockedError(
        `${edited.length === 1 ? "1 event from this import was" : `${edited.length} events from this import were`} edited in the app afterwards.`,
        edited.map((e) => e.id),
      );
    }
  }

  await db.transaction(async (tx) => {
    const inserted = changes.filter((c) => c.op === "insert").map((c) => c.objectId);
    for (const part of chunks(inserted)) {
      await tx
        .update(events)
        .set({ deletedAt: new Date(), deletedBy: personId, deletedReason: "Import undone" })
        .where(and(inArray(events.id, part), isNull(events.deletedAt)));
    }
    for (const c of changes.filter((c) => c.op === "update")) {
      await tx
        .update(events)
        .set({ ...(c.before as EventFields), updatedBy: personId })
        .where(eq(events.id, c.objectId));
    }
    for (const c of changes.filter((c) => c.op === "batch_on")) {
      const before = c.before as { existed: boolean; active?: boolean };
      const where = and(
        eq(universityBatches.universityId, c.objectId),
        eq(universityBatches.batch, c.batch!),
      );
      if (before.existed)
        await tx.update(universityBatches).set({ active: !!before.active }).where(where);
      else await tx.delete(universityBatches).where(where);
    }
    await tx
      .update(imports)
      .set({ undoneAt: new Date(), undoneBy: personId })
      .where(eq(imports.id, last.id));
    await tx.insert(auditLog).values({
      personId,
      action: "import.undo",
      objectType: "import",
      objectId: last.id,
      before: last.summary,
    });
  });
  return { importId: last.id, fileName: last.fileName, changes: changes.length };
}
