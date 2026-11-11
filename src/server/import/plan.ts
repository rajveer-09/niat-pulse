// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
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
 * An event's identity: university + batch + title (normalised) + start date. A holiday keeps the
 * batch of its sheet, unless every batch sheet of that campus has the same holiday: then it is one
 * event for all batches (batch = null, see mergeSharedHolidays). Client, 11 Nov 2026: batches can
 * have different holiday dates, and the cards say whose holiday it is.
 */
import { coreName, normaliseName } from "@/domain/text";
import type { Category, DatePrecision, DateStr } from "@/domain/types";

import type { ImportRow, SkippedRow } from "./rows";

// ---------- University matching ----------

export interface UniversityRef {
  id: string;
  name: string;
  aliases: readonly string[];
  /** false: switched off in Admin › Universities; its rows are skipped. Default true. */
  active?: boolean;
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
  /** Universities with at least one row in this batch's sheet. */
  universitiesSeen?: string[];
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
  /** Universities switched off in the app: their rows are skipped, never re-added. */
  inactiveUniversities?: ReadonlySet<string>;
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
  const seenUnis = new Set<string>();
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
    if (input.inactiveUniversities?.has(universityId)) {
      plan.skipped.push({
        line: row.line,
        reason: `“${row.universityName}” is switched off in Admin › Universities`,
      });
      continue;
    }
    if (!input.universitiesWithBatch.has(universityId)) activations.add(universityId);

    seenUnis.add(universityId);
    const batch = input.batch;
    const key = eventKey(universityId, batch, row.title, row.startDate);
    // A holiday already kept once for every batch matches too
    const sharedKey =
      row.category === "holiday" ? eventKey(universityId, null, row.title, row.startDate) : null;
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
    const existing =
      existingByKey.get(key) ?? (sharedKey ? existingByKey.get(sharedKey) : undefined);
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
  plan.universitiesSeen = [...seenUnis];
  return plan;
}

/**
 * Across the batch sheets of one file: a new holiday that every batch sheet of a campus has (same
 * title and dates) becomes one event for all batches; the other sheets' copies are skipped. A
 * holiday only some batches have keeps its batch. Changes the plans in place.
 */
export function mergeSharedHolidays(batches: { batch: number; plan: ImportPlan }[]): void {
  const sheetsOf = new Map<string, Set<number>>();
  for (const { batch, plan } of batches)
    for (const u of plan.universitiesSeen ?? [])
      sheetsOf.set(u, (sheetsOf.get(u) ?? new Set()).add(batch));

  const groups = new Map<string, { batch: number; plan: ImportPlan; ev: PlannedEvent }[]>();
  for (const { batch, plan } of batches)
    for (const ev of plan.inserts) {
      if (ev.category !== "holiday") continue;
      const k = `${eventKey(ev.universityId, null, ev.title, ev.startDate)}|${ev.endDate}`;
      groups.set(k, [...(groups.get(k) ?? []), { batch, plan, ev }]);
    }

  for (const g of groups.values()) {
    const sheets = sheetsOf.get(g[0].ev.universityId) ?? new Set<number>();
    if (![...sheets].every((b) => g.some((x) => x.batch === b))) continue;
    const [first, ...rest] = g;
    first.plan.inserts = first.plan.inserts.map((e) =>
      e === first.ev ? { ...e, batch: null } : e,
    );
    for (const x of rest) {
      x.plan.inserts = x.plan.inserts.filter((e) => e !== x.ev);
      x.plan.skipped.push({
        line: x.ev.line,
        reason: `Same holiday as the Batch ${first.batch} sheet: one event for every batch`,
      });
    }
  }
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
