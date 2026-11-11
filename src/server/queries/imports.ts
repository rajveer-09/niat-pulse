// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import "server-only";

import { desc, eq } from "drizzle-orm";

import type { ImportHistoryItem } from "@/features/import/types";
import { getDb } from "@/server/db/client";
import { imports, people } from "@/server/db/schema";

/** The latest imports, newest first (§12 "Import history"). */
export async function getImportHistory(limit = 12): Promise<ImportHistoryItem[]> {
  const rows = await getDb()
    .select({
      id: imports.id,
      fileName: imports.fileName,
      batch: imports.batch,
      importedAt: imports.importedAt,
      importedBy: people.name,
      summary: imports.summary,
      undoneAt: imports.undoneAt,
    })
    .from(imports)
    .leftJoin(people, eq(people.id, imports.importedBy))
    .orderBy(desc(imports.importedAt))
    .limit(limit);
  return rows.map((r) => {
    const s = (r.summary ?? {}) as { added?: number; updated?: number; skipped?: number };
    return {
      id: r.id,
      fileName: r.fileName,
      batch: r.batch,
      importedAt: r.importedAt.toISOString(),
      importedBy: r.importedBy,
      added: s.added ?? 0,
      updated: s.updated ?? 0,
      skipped: s.skipped ?? 0,
      undone: r.undoneAt !== null,
    };
  });
}
