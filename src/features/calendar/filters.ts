// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §5.3 global filters: University, Batch, Activity, Search. Set once, applied on every tab, kept in
 * the URL. Pure functions; the URL wiring is in use-filters.ts.
 */
import { normaliseName } from "@/domain/text";
import { appliesToBatch, type Category, coversUniversity } from "@/domain/types";

import type { PublicEvent, PublicUniversity } from "./types";

export type ActivityFilter = Category | "external";

export const ACTIVITY_OPTIONS: { value: ActivityFilter; label: string }[] = [
  { value: "academic", label: "Academic" },
  { value: "cocurricular", label: "Co-curricular" },
  { value: "extracurricular", label: "Extracurricular" },
  { value: "holiday", label: "Holiday" },
  { value: "external", label: "External only" },
];

export interface Filters {
  uni: string | null;
  batch: number | null;
  type: ActivityFilter | null;
  q: string;
}

export const NO_FILTERS: Filters = { uni: null, batch: null, type: null, q: "" };

export function hasActiveFilters(f: Filters): boolean {
  return f.uni !== null || f.batch !== null || f.type !== null || f.q.trim() !== "";
}

export function matchesFilters(
  e: PublicEvent,
  f: Filters,
  universityName: (slug: string) => string,
): boolean {
  if (f.uni && !coversUniversity(e, f.uni)) return false;
  if (f.batch !== null && !appliesToBatch(e, f.batch)) return false;
  if (f.type === "external" ? !e.isExternal : f.type && e.category !== f.type) return false;
  const q = normaliseName(f.q);
  if (q) {
    const haystack = [e.title, ...e.universityIds.map(universityName)];
    if (e.scope === "all") haystack.push("all campuses");
    if (!haystack.some((h) => normaliseName(h).includes(q))) return false;
  }
  return true;
}

/** The batches the Batch filter offers: switched on somewhere and used by at least one event (§5.3). */
export function batchOptions(universities: PublicUniversity[], events: PublicEvent[]): number[] {
  const switchedOn = new Set(universities.flatMap((u) => u.batches));
  const used = new Set(events.map((e) => e.batch).filter((b): b is number => b !== null));
  return [...switchedOn].filter((b) => used.has(b)).sort();
}

/** Split text into parts for highlighting search matches (§5.3 "Matches are highlighted"). */
export function highlightParts(text: string, q: string): { text: string; match: boolean }[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [{ text, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  const lower = text.toLowerCase();
  let i = 0;
  while (i < text.length) {
    const at = lower.indexOf(needle, i);
    if (at === -1) {
      parts.push({ text: text.slice(i), match: false });
      break;
    }
    if (at > i) parts.push({ text: text.slice(i, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    i = at + needle.length;
  }
  return parts;
}
