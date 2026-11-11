// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Import a client sheet (§15.3, §15.4). Preview first; nothing changes without --apply.
 *
 *   npm run db:import -- --file "Batch 2025.xlsx"                 preview
 *   npm run db:import -- --file plan.xlsx --sheet "2026" --apply  apply one sheet
 *   npm run db:import -- --file plan.csv --batch 2025 --apply
 *   npm run db:import -- --file "KKH plan.xlsx"                    month-grid layout (batch per block)
 *   options: --include-conflicts   also overwrite events edited in the app
 *            --add-universities    create universities the sheet names but the app doesn't know
 *   npm run db:import -- --undo-last [--force]
 *   npm run db:import -- --history
 */
import "./load-env";

import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { parseArgs } from "node:util";

import { desc } from "drizzle-orm";

import { istDate } from "@/domain/horizon";
import { getAdminDb as getDb } from "@/server/db/client";
import { imports } from "@/server/db/schema";
import { loadKeywords, undoLastImport, UndoBlockedError } from "@/server/import/apply";
import { ImportFileError, readWorkbook } from "@/server/import/parse";
import { type ImportPlan, summarisePlan } from "@/server/import/plan";
import { prepareImport } from "@/server/import/prepare";
import { applyPrepared, NEW_UNIVERSITY, planPrepared } from "@/server/import/run";

const { values: args } = parseArgs({
  options: {
    file: { type: "string" },
    sheet: { type: "string" },
    batch: { type: "string" },
    apply: { type: "boolean", default: false },
    "include-conflicts": { type: "boolean", default: false },
    "add-universities": { type: "boolean", default: false },
    "undo-last": { type: "boolean", default: false },
    force: { type: "boolean", default: false },
    history: { type: "boolean", default: false },
  },
});

const SHOW = 8;
const list = <T>(label: string, items: readonly T[], fmt: (t: T) => string) => {
  if (!items.length) return;
  console.log(`\n${label} (${items.length})`);
  for (const t of items.slice(0, SHOW)) console.log(`  ${fmt(t)}`);
  if (items.length > SHOW) console.log(`  … and ${items.length - SHOW} more`);
};

function printPlan(plan: ImportPlan, names: Map<string, string>) {
  const s = summarisePlan(plan);
  console.log(
    `\n${s.added} to add · ${s.updated} to update · ${s.unchanged} unchanged · ` +
      `${s.conflicts} edited in the app (left alone) · ${s.skipped} rows skipped · ` +
      `${s.batchesSwitchedOn} universities get this batch switched on`,
  );
  const where = (id: string) => names.get(id) ?? id;
  list("Add", plan.inserts, (p) => `row ${p.line}: ${where(p.universityId)} · ${p.title} · ${p.startDate ?? "dates not fixed"}`);
  list("Update", plan.updates, (u) => `row ${u.next.line}: ${where(u.existing.universityId)} · ${u.existing.title} · changes ${u.changes.join(", ")}`);
  list("Edited in the app, left alone (use --include-conflicts to overwrite)", plan.conflicts, (c) => `row ${c.next.line}: ${where(c.existing.universityId)} · ${c.existing.title} · would change ${c.changes.join(", ")}`);
  list("Unknown universities (fix the spelling, add an alias, or use --add-universities)", plan.unknownUniversities, (u) => `"${u.name}" on rows ${u.lines.slice(0, 6).join(", ")}${u.lines.length > 6 ? "…" : ""}`);
  list("Skipped rows", plan.skipped, (r) => `row ${r.line}: ${r.reason}`);
} // prettier-ignore

async function runImport(db: ReturnType<typeof getDb>) {
  if (!args.file) throw new ImportFileError("Pass --file <path>, --undo-last or --history.");
  const fileName = basename(args.file);
  const sheets = await readWorkbook(await readFile(args.file), fileName);
  const prepared = prepareImport(sheets, {
    fileName,
    sheet: args.sheet ?? null,
    batch: args.batch ? Number(args.batch) : null,
    reference: istDate(new Date()),
    keywords: await loadKeywords(db),
  });
  console.log(prepared.description);
  for (const w of prepared.warnings) console.log(`  ! row ${w.line}: ${w.message}`);

  const includeConflicts = args["include-conflicts"];
  let { universities, batches } = await planPrepared(db, prepared, { includeConflicts });
  const unknown = [
    ...new Set(batches.flatMap((b) => b.plan.unknownUniversities.map((u) => u.name))),
  ];
  const map = args["add-universities"]
    ? Object.fromEntries(unknown.map((name) => [name, NEW_UNIVERSITY]))
    : {};
  if (unknown.length && args["add-universities"])
    ({ universities, batches } = await planPrepared(db, prepared, { includeConflicts, map }));

  const names = new Map(universities.map((u) => [u.id, u.name]));
  for (const { batch, plan } of batches) {
    console.log(`\n— Batch ${batch} —`);
    printPlan(plan, names);
  }

  if (!args.apply) {
    console.log("\nPreview only. Nothing changed. Add --apply to import.");
    return;
  }
  const { results, addedUniversities } = await db.transaction((tx) =>
    applyPrepared(tx, prepared, { fileName, personId: null, includeConflicts, map }),
  );
  if (addedUniversities.length)
    console.log(`\nAdded universities: ${addedUniversities.join(", ")}`);
  for (const r of results)
    console.log(
      `Imported batch ${r.batch} (id ${r.importId}): ${r.summary.added} events added · ${r.summary.updated} updated · ${r.summary.skipped} rows skipped.`,
    );
  if (!results.length) console.log("\nNothing to import: everything is already up to date.");
  else console.log("Undo with: npm run db:import -- --undo-last (once per batch)");
}

async function main() {
  const db = getDb();
  try {
    if (args.history) {
      const rows = await db.select().from(imports).orderBy(desc(imports.importedAt)).limit(15);
      for (const r of rows) {
        console.log(`${r.importedAt.toISOString()} · ${r.fileName} · batch ${r.batch} · ${JSON.stringify({ ...(r.summary as object), skippedRows: undefined })}${r.undoneAt ? " · UNDONE" : ""}`);
      } // prettier-ignore
      if (!rows.length) console.log("No imports yet.");
    } else if (args["undo-last"]) {
      const res = await undoLastImport(db, { force: args.force });
      console.log(
        res
          ? `Undid import of ${res.fileName} (${res.changes} changes reversed).`
          : "Nothing to undo.",
      );
    } else {
      await runImport(db);
    }
  } catch (err) {
    if (err instanceof ImportFileError || err instanceof UndoBlockedError) {
      console.error(
        `\n${err.message}${err instanceof UndoBlockedError ? " Use --force to undo anyway." : ""}`,
      );
      process.exitCode = 1;
    } else throw err;
  } finally {
    await db.$client.end();
  }
}

void main();
