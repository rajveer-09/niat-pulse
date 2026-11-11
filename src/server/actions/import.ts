// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use server";

import { refresh, updateTag } from "next/cache";

import { formatDateRange } from "@/domain/format";
import { istDate } from "@/domain/horizon";
import { type Actor, can } from "@/domain/permissions";
import {
  type BatchPreview,
  type ImportPreview,
  NEW_UNIVERSITY,
  type PlanCounts,
  PREVIEW_LIMIT,
} from "@/features/import/types";
import { hit } from "@/server/auth/rate-limit";
import { getCurrentPerson } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { withPerson } from "@/server/db/with-person";
import { loadKeywords, undoLastImport, UndoBlockedError } from "@/server/import/apply";
import { ImportFileError, MAX_IMPORT_BYTES, readWorkbook } from "@/server/import/parse";
import { summarisePlan } from "@/server/import/plan";
import { type PreparedImport, prepareImport } from "@/server/import/prepare";
import { applyPrepared, planPrepared, type UniversityMap } from "@/server/import/run";
import { CALENDAR_TAG } from "@/server/queries/public";

/**
 * The import screen's server side (§12 "Import & data", §15.3). Ops managers and admins only.
 * Preview never writes; applying runs as the person (RLS) in one transaction, so a failure
 * changes nothing; every import can be undone.
 */

export type ImportResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function gate(): Promise<{ actor: Actor } | { error: string }> {
  const person = await getCurrentPerson();
  if (!person) return { error: "Please sign in again." };
  const actor: Actor = { id: person.id, role: person.role, universityIds: person.universityIds };
  if (!can(actor, "import")) return { error: "Only ops managers and admins can import." };
  const limit = await hit(getDb(), `import:${person.id}`, 60, 30);
  if (!limit.allowed) return { error: "Too many imports in a minute. Please wait a moment." };
  return { actor };
}

interface FormInput {
  fileName: string;
  buffer: Buffer;
  batch: number | null;
  map: UniversityMap;
  includeConflicts: boolean;
}

async function readForm(form: FormData): Promise<FormInput | { error: string }> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to import." };
  if (file.size > MAX_IMPORT_BYTES) return { error: "The file is larger than 5 MB." };
  const fileName = file.name.slice(0, 200);

  const batchText = String(form.get("batch") ?? "").trim();
  const batch = batchText ? Number(batchText) : null;
  if (batch !== null && !(Number.isInteger(batch) && batch >= 2000 && batch <= 2100))
    return { error: "The batch should be a year, like 2025." };

  let map: Record<string, string> = {};
  try {
    const raw: unknown = JSON.parse(String(form.get("map") ?? "{}"));
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      map = Object.fromEntries(
        Object.entries(raw as Record<string, unknown>)
          .filter(
            ([name, v]) =>
              name.length > 0 &&
              name.length <= 200 &&
              typeof v === "string" &&
              (v === NEW_UNIVERSITY || UUID.test(v)),
          )
          .slice(0, 200) as [string, string][],
      );
    }
  } catch {
    return { error: "The university matches couldn't be read. Please try again." };
  }

  return {
    fileName,
    buffer: Buffer.from(await file.arrayBuffer()),
    batch,
    map,
    includeConflicts: form.get("includeConflicts") === "1",
  };
}

async function prepare(input: FormInput): Promise<PreparedImport> {
  const sheets = await readWorkbook(input.buffer, input.fileName);
  return prepareImport(sheets, {
    fileName: input.fileName,
    batch: input.batch,
    reference: istDate(new Date()),
    keywords: await loadKeywords(getDb()),
  });
}

function problem(err: unknown): { ok: false; error: string } {
  if (err instanceof ImportFileError) return fail(err.message);
  console.error("[import]", err);
  return fail("Something went wrong reading this file. Nothing was changed.");
}

const ZERO: PlanCounts = {
  added: 0,
  updated: 0,
  unchanged: 0,
  conflicts: 0,
  skipped: 0,
  batchesSwitchedOn: 0,
};

/** Reads the file and shows what importing it would change. Never writes. */
export async function previewImport(
  form: FormData,
): Promise<ImportResult<{ preview: ImportPreview }>> {
  const g = await gate();
  if ("error" in g) return fail(g.error);
  const input = await readForm(form);
  if ("error" in input) return fail(input.error);

  try {
    const prepared = await prepare(input);
    const { universities, batches } = await planPrepared(getDb(), prepared, {
      includeConflicts: input.includeConflicts,
      map: input.map,
    });
    const name = new Map(universities.map((u) => [u.id, u.name]));
    for (const [n, target] of Object.entries(input.map))
      if (target === NEW_UNIVERSITY) name.set(`new:${n}`, `${n} (new)`);
    const uni = (id: string) => name.get(id) ?? id;

    const unknown = new Map<string, number>();
    const out: BatchPreview[] = batches.map(({ batch, plan }) => {
      for (const u of plan.unknownUniversities)
        unknown.set(u.name, (unknown.get(u.name) ?? 0) + u.lines.length);
      return {
        batch,
        counts: summarisePlan(plan),
        inserts: plan.inserts.slice(0, PREVIEW_LIMIT).map((p) => ({
          line: p.line,
          university: uni(p.universityId),
          title: p.title,
          category: p.category,
          when: p.startDate ? formatDateRange(p.startDate, p.endDate) : "Dates not fixed",
        })),
        updates: plan.updates.slice(0, PREVIEW_LIMIT).map((u) => ({
          line: u.next.line,
          university: uni(u.existing.universityId),
          title: u.existing.title,
          changes: u.changes,
        })),
        conflicts: plan.conflicts.slice(0, PREVIEW_LIMIT).map((c) => ({
          line: c.next.line,
          university: uni(c.existing.universityId),
          title: c.existing.title,
          changes: c.changes,
        })),
        skipped: plan.skipped.slice(0, PREVIEW_LIMIT),
      };
    });

    const totals = out.reduce<PlanCounts>(
      (t, b) => ({
        added: t.added + b.counts.added,
        updated: t.updated + b.counts.updated,
        unchanged: t.unchanged + b.counts.unchanged,
        conflicts: t.conflicts + b.counts.conflicts,
        skipped: t.skipped + b.counts.skipped,
        batchesSwitchedOn: t.batchesSwitchedOn + b.counts.batchesSwitchedOn,
      }),
      ZERO,
    );

    return {
      ok: true,
      preview: {
        fileName: input.fileName,
        format: prepared.format,
        description: prepared.description,
        warnings: prepared.warnings.slice(0, PREVIEW_LIMIT),
        batches: out,
        unknown: [...unknown].map(([n, events]) => ({ name: n, events })),
        universities: universities
          .map((u) => ({ id: u.id, name: u.name }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        totals,
      },
    };
  } catch (err) {
    return problem(err);
  }
}

/** Imports the file: saves the name matches, then each batch as its own (undoable) import. */
export async function runImport(
  form: FormData,
): Promise<ImportResult<{ added: number; updated: number; batches: number }>> {
  const g = await gate();
  if ("error" in g) return fail(g.error);
  const input = await readForm(form);
  if ("error" in input) return fail(input.error);

  try {
    const prepared = await prepare(input);
    const { results } = await withPerson(g.actor, (tx) =>
      applyPrepared(tx, prepared, {
        fileName: input.fileName,
        personId: g.actor.id,
        includeConflicts: input.includeConflicts,
        map: input.map,
      }),
    );
    updateTag(CALENDAR_TAG);
    refresh();
    return {
      ok: true,
      added: results.reduce((n, r) => n + r.summary.added, 0),
      updated: results.reduce((n, r) => n + r.summary.updated, 0),
      batches: results.length,
    };
  } catch (err) {
    return problem(err);
  }
}

/** Reverses the most recent import (§15.3). Refuses when its events were edited since, unless forced. */
export async function undoImport(
  force = false,
): Promise<ImportResult<{ fileName: string; changes: number } | { blocked: string }>> {
  const g = await gate();
  if ("error" in g) return fail(g.error);
  try {
    const res = await withPerson(g.actor, (tx) =>
      undoLastImport(tx, { personId: g.actor.id, force: force === true }),
    );
    if (!res) return fail("There is no import to undo.");
    updateTag(CALENDAR_TAG);
    refresh();
    return { ok: true, fileName: res.fileName, changes: res.changes };
  } catch (err) {
    if (err instanceof UndoBlockedError)
      return {
        ok: true,
        blocked: `${err.message} Undoing will put them back as the sheet had them.`,
      };
    console.error("[import undo]", err);
    return fail("Couldn't undo the import. Nothing was changed.");
  }
}
