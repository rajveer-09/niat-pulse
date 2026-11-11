// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/** What the import screen shows (§12 "Import & data", §15.3). Plain data, safe for the browser. */
import type { Category } from "@/domain/types";

export interface PreviewEvent {
  line: number;
  university: string;
  title: string;
  category: Category;
  when: string;
}

export interface PreviewChange {
  line: number;
  university: string;
  title: string;
  changes: string[];
}

export interface PlanCounts {
  added: number;
  updated: number;
  unchanged: number;
  conflicts: number;
  skipped: number;
  batchesSwitchedOn: number;
}

export interface BatchPreview {
  batch: number;
  counts: PlanCounts;
  inserts: PreviewEvent[];
  updates: PreviewChange[];
  conflicts: PreviewChange[];
  skipped: { line: number; reason: string }[];
}

export interface ImportPreview {
  fileName: string;
  format: "table" | "grid";
  description: string;
  warnings: { line: number; message: string }[];
  batches: BatchPreview[];
  /** Names in the sheet the app doesn't know, with how many events they hold. */
  unknown: { name: string; events: number }[];
  /** For matching unknown names. */
  universities: { id: string; name: string }[];
  totals: PlanCounts;
}

export interface ImportHistoryItem {
  id: string;
  fileName: string;
  batch: number | null;
  importedAt: string;
  importedBy: string | null;
  added: number;
  updated: number;
  skipped: number;
  undone: boolean;
}

/** Value for "add it as a new university" in the name matching. */
export const NEW_UNIVERSITY = "new";

/** How many rows of each list the preview sends to the browser. */
export const PREVIEW_LIMIT = 200;
