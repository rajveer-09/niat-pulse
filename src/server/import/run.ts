// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Planning and applying a prepared import against the database, batch by batch (§15.3).
 *
 * Names the app doesn't know (e.g. a campus short code like "KKH") can be matched by the person
 * running the import: to an existing university, which saves the name as an alias so the next
 * import matches it by itself, or to a new university. Unmatched names are skipped and reported.
 */
import { normaliseName } from "@/domain/text";
import { NEW_UNIVERSITY } from "@/features/import/types";
import type { Db } from "@/server/db/client";
import { universityAliases } from "@/server/db/schema";

import {
  addUniversities,
  applyImport,
  loadExistingEvents,
  loadUniversities,
  loadUniversitiesWithBatch,
} from "./apply";
import {
  createUniversityMatcher,
  type ImportPlan,
  mergeSharedHolidays,
  planImport,
  type summarisePlan,
  type UniversityRef,
} from "./plan";
import type { PreparedImport } from "./prepare";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Sheet name → an existing university id, or "new" to add it. */
export type UniversityMap = Readonly<Record<string, string>>;

export { NEW_UNIVERSITY };

export interface BatchPlan {
  batch: number;
  plan: ImportPlan;
}

export interface PlanOptions {
  includeConflicts?: boolean;
  map?: UniversityMap;
}

/** Plans every batch. Names mapped to "new" count as their own (not yet created) university. */
export async function planPrepared(
  db: Db | Tx,
  prepared: PreparedImport,
  { includeConflicts = false, map = {} }: PlanOptions = {},
): Promise<{ universities: UniversityRef[]; batches: BatchPlan[] }> {
  const universities = await loadUniversities(db);
  const known = new Set(universities.map((u) => u.id));
  const extended = universities.map((u) => ({ ...u, aliases: [...u.aliases] }));
  for (const [name, target] of Object.entries(map)) {
    if (target === NEW_UNIVERSITY) extended.push({ id: `new:${name}`, name, aliases: [] });
    else if (known.has(target)) extended.find((u) => u.id === target)!.aliases.push(name);
  }
  const matchUniversity = createUniversityMatcher(extended);
  const inactiveUniversities = new Set(
    universities.filter((u) => u.active === false).map((u) => u.id),
  );

  const batches: BatchPlan[] = [];
  for (const b of prepared.batches) {
    batches.push({
      batch: b.batch,
      plan: planImport({
        rows: b.rows,
        skipped: b.skipped,
        batch: b.batch,
        matchUniversity,
        inactiveUniversities,
        existing: await loadExistingEvents(db, b.batch),
        universitiesWithBatch: await loadUniversitiesWithBatch(db, b.batch),
        includeConflicts,
      }),
    });
  }
  mergeSharedHolidays(batches);
  return { universities, batches };
}

/**
 * Saves the name matches, then applies each batch as its own import (so each can be undone).
 * Run it inside one transaction (withPerson) so a failure leaves nothing half-done.
 */
export async function applyPrepared(
  db: Db | Tx,
  prepared: PreparedImport,
  {
    fileName,
    personId,
    includeConflicts = false,
    map = {},
  }: PlanOptions & { fileName: string; personId: string | null },
) {
  const universities = await loadUniversities(db);
  const known = new Set(universities.map((u) => u.id));
  const added: string[] = [];
  const toAdd = Object.entries(map)
    .filter(([, target]) => target === NEW_UNIVERSITY)
    .map(([name]) => name);
  if (toAdd.length) {
    await addUniversities(db, toAdd, personId);
    added.push(...toAdd);
  }
  const aliases = Object.entries(map)
    .filter(([, target]) => target !== NEW_UNIVERSITY && known.has(target))
    .map(([name, universityId]) => ({ universityId, alias: normaliseName(name) }));
  if (aliases.length) await db.insert(universityAliases).values(aliases).onConflictDoNothing();

  const { batches } = await planPrepared(db, prepared, { includeConflicts });
  const results: { batch: number; importId: string; summary: ReturnType<typeof summarisePlan> }[] =
    [];
  for (const { batch, plan } of batches) {
    if (!plan.inserts.length && !plan.updates.length && !plan.remarkOnly.length) continue;
    const r = await applyImport(db, { plan, fileName, batch, personId });
    results.push({ batch, importId: r.importId, summary: r.summary });
  }
  return { results, addedUniversities: added, aliasesSaved: aliases.length };
}
