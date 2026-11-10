// NIAT Pulse · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Pulse by NxtWave
/**
 * §15.3 import preview: what an import would change, before anything changes.
 *
 * - New rows → inserts. Same event with different details → updates. Identical → unchanged.
 * - Rows that would overwrite an event someone edited in the app → conflicts, left alone unless the
 *   person ticks them (`includeConflicts`).
 * - Unknown university names are flagged, never created silently (unless the person explicitly
 *   asks to add them, at first go-live).
 * - Every university that appears in a batch's sheet gets that batch switched on (§7.5 batch rule).
 *
 * An event's identity: university + batch + title (normalised) + start date. Holidays apply to every
 * batch (batch = null), so the same holiday in two batch sheets is one event.
 */
import { coreName, normaliseName } from "@/domain/text";
import type { Category, DatePrecision, DateStr } from "@/domain/types";

import type { ImportRow, SkippedRow } from "./rows";

// ---------- University matching ----------

export interface UniversityRef {
  id: string;
  name: string;
  aliases: readonly string[];
}

export type UniversityMatcher = (name: string) => string | null;

export function createUniversityMatcher(universities: readonly UniversityRef[]): UniversityMatcher {
  const exact = new Map<string, string>();
  const core = new Map<string, string | null>(); // null = ambiguous
  for (const u of universities) {
    for (const n of [u.name, ...u.aliases]) {
      exact.set(normaliseName(n), u.id);
      const c = coreName(n);
      if (!c) continue;
      core.set(c, core.has(c) && core.get(c) !== u.id ? null : u.id);
    }
  }
  return (name) => exact.get(normaliseName(name)) ?? core.get(coreName(name)) ?? null;
}

// ---------- Planning ----------

export interface EventFields {
  title: string;
  category: Category;
  isExternal: boolean;
  startDate: DateStr | null;
  endDate: DateStr | null;
  datePrecision: DatePrecision;
}

export interface ExistingEvent extends EventFields {
  id: string;
  universityId: string;
  batch: number | null;
  editedInAppAt: Date | null;
  /** Texts of remarks already imported for this event (to avoid adding duplicates). */
  importedRemarks: readonly string[];
}

export interface PlannedEvent extends EventFields {
  universityId: string;
  batch: number | null;
  line: number;
  remark: string | null;
}

export interface PlannedUpdate {
  existing: ExistingEvent;
  next: PlannedEvent;
  changes: (keyof EventFields)[];
}

export interface ImportPlan {
  inserts: PlannedEvent[];
  updates: PlannedUpdate[];
  /** Unchanged events that only gain a new imported remark. */
  remarkOnly: { existing: ExistingEvent; remark: string; line: number }[];
  unchanged: number;
  conflicts: PlannedUpdate[];
  skipped: SkippedRow[];
  unknownUniversities: { name: string; lines: number[] }[];
  /** University ids that will get this batch switched on. */
  batchActivations: string[];
}

export function eventKey(
  universityId: string,
  batch: number | null,
  title: string,
  startDate: DateStr | null,
): string {
  return [universityId, batch ?? "*", normaliseName(title), startDate ?? "none"].join("|");
}

const COMPARED: (keyof EventFields)[] = [
  "title",
  "category",
  "isExternal",
  "startDate",
  "endDate",
  "datePrecision",
];

export interface PlanInput {
  rows: readonly ImportRow[];
  skipped: readonly SkippedRow[];
  batch: number;
  matchUniversity: UniversityMatcher;
  existing: readonly ExistingEvent[];
  /** Universities that already have this batch switched on. */
  universitiesWithBatch: ReadonlySet<string>;
  /** Apply rows that would overwrite edits made in the app. Default false. */
  includeConflicts?: boolean;
}

export function planImport(input: PlanInput): ImportPlan {
  const existingByKey = new Map(
    input.existing.map((e) => [eventKey(e.universityId, e.batch, e.title, e.startDate), e]),
  );
  const plan: ImportPlan = {
    inserts: [],
    updates: [],
    remarkOnly: [],
    unchanged: 0,
    conflicts: [],
    skipped: [...input.skipped],
    unknownUniversities: [],
    batchActivations: [],
  };
  const unknown = new Map<string, number[]>();
  const seen = new Map<string, number>();
  const activations = new Set<string>();

  for (const row of input.rows) {
    const universityId = input.matchUniversity(row.universityName);
    if (!universityId) {
      const lines = unknown.get(row.universityName) ?? [];
      lines.push(row.line);
      unknown.set(row.universityName, lines);
      plan.skipped.push({ line: row.line, reason: `Unknown university “${row.universityName}”` });
      continue;
    }
    if (!input.universitiesWithBatch.has(universityId)) activations.add(universityId);

    const batch = row.category === "holiday" ? null : input.batch;
    const key = eventKey(universityId, batch, row.title, row.startDate);
    const firstLine = seen.get(key);
    if (firstLine !== undefined) {
      plan.skipped.push({ line: row.line, reason: `Same event as row ${firstLine}` });
      continue;
    }
    seen.set(key, row.line);

    const next: PlannedEvent = {
      universityId,
      batch,
      line: row.line,
      remark: row.remarks,
      title: row.title,
      category: row.category,
      isExternal: row.isExternal,
      startDate: row.startDate,
      endDate: row.endDate,
      datePrecision: row.datePrecision,
    };
    const existing = existingByKey.get(key);
    if (!existing) {
      plan.inserts.push(next);
      continue;
    }
    const changes = COMPARED.filter((f) => existing[f] !== next[f]);
    const newRemark =
      row.remarks && !existing.importedRemarks.includes(row.remarks) ? row.remarks : null;
    if (changes.length === 0) {
      if (newRemark) plan.remarkOnly.push({ existing, remark: newRemark, line: row.line });
      else plan.unchanged++;
    } else if (existing.editedInAppAt && !input.includeConflicts) {
      plan.conflicts.push({ existing, next, changes });
    } else {
      plan.updates.push({ existing, next: { ...next, remark: newRemark }, changes });
    }
  }

  plan.unknownUniversities = [...unknown].map(([name, lines]) => ({ name, lines }));
  plan.batchActivations = [...activations];
  return plan;
}

/** "612 events added · 41 updated · 3 rows skipped" (§15.4). */
export function summarisePlan(plan: ImportPlan) {
  return {
    added: plan.inserts.length,
    updated: plan.updates.length + plan.remarkOnly.length,
    unchanged: plan.unchanged,
    conflicts: plan.conflicts.length,
    skipped: plan.skipped.length,
    batchesSwitchedOn: plan.batchActivations.length,
  };
}
