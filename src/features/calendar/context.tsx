// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useSearchParams } from "next/navigation";
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
  useQueryStates,
} from "nuqs";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";

import type { DateStr } from "@/domain/types";

import { type ActivityFilter, type Filters, hasActiveFilters, matchesFilters } from "./filters";
import type { Actor } from "@/domain/permissions";

import type {
  CalendarData,
  EventMeta,
  InternalData,
  PublicEvent,
  PublicUniversity,
  Viewer,
} from "./types";

/** Which dialog is open: add / edit an event, Didn't happen, or delete (§8, §9.2). */
export type Editor =
  | { kind: "add"; defaults?: { universitySlug?: string; date?: DateStr; title?: string } }
  /** addDates: opened from "Add dates" on an activity whose dates aren't fixed (starts on Exact dates). */
  | { kind: "edit"; eventId: string; addDates?: boolean }
  | { kind: "didnt"; eventId: string; reschedule?: boolean }
  | { kind: "delete"; eventId: string };

interface CalendarContextValue {
  data: CalendarData;
  /** Today in IST, from the server, so server and browser agree. */
  today: DateStr;
  /** "/<campus>" for the public calendar, "/app" for the team app. */
  basePath: string;
  /**
   * The public visitor's campus (client, 11 Nov 2026): every screen shows that campus only, as if
   * the University filter were set and locked. null in the team app.
   */
  campus: string | null;
  universityName: (slug: string) => string;
  universityBySlug: Map<string, PublicUniversity>;
  eventById: Map<string, PublicEvent>;
  viewer: Viewer;
  /** The viewer as a permissions actor (null for the public), for deciding which buttons to show. */
  actor: Actor | null;
  /** Signed-in extras; null for the public. */
  internal: InternalData | null;
  meta: (eventId: string) => EventMeta | undefined;
  /** Optimistic changes shown at once while saving (§6.6). */
  patchEvent: (id: string, patch: Partial<PublicEvent>) => void;
  dropPatch: (id: string) => void;
  editor: Editor | null;
  openEditor: (e: Editor | null) => void;
}

const CalendarContext = createContext<CalendarContextValue | null>(null);
const PUBLIC_VIEWER: Viewer = { kind: "public" };

export function CalendarProvider({
  data,
  today,
  basePath,
  campus = null,
  viewer = PUBLIC_VIEWER,
  internal = null,
  children,
}: {
  data: CalendarData;
  today: DateStr;
  basePath: string;
  campus?: string | null;
  viewer?: Viewer;
  internal?: InternalData | null;
  children: ReactNode;
}) {
  const [patches, setPatches] = useState<Record<string, Partial<PublicEvent>>>({});
  const [editor, openEditor] = useState<Editor | null>(null);
  // Fresh data from the server replaces any optimistic changes.
  const [seenData, setSeenData] = useState(data);
  if (seenData !== data) {
    setSeenData(data);
    setPatches({});
  }
  const patchEvent = useCallback(
    (id: string, patch: Partial<PublicEvent>) =>
      setPatches((p) => ({ ...p, [id]: { ...p[id], ...patch } })),
    [],
  );
  const dropPatch = useCallback(
    (id: string) =>
      setPatches((p) => {
        const { [id]: _, ...rest } = p;
        return rest;
      }),
    [],
  );

  const value = useMemo<CalendarContextValue>(() => {
    const universityBySlug = new Map(data.universities.map((u) => [u.slug, u]));
    const patched = Object.keys(patches).length
      ? {
          ...data,
          events: data.events.map((e) => (patches[e.id] ? { ...e, ...patches[e.id] } : e)),
        }
      : data;
    return {
      data: patched,
      today,
      basePath,
      campus,
      universityBySlug,
      universityName: (slug) => universityBySlug.get(slug)?.name ?? slug,
      eventById: new Map(patched.events.map((e) => [e.id, e])),
      viewer,
      actor:
        viewer.kind === "person"
          ? { id: viewer.id, role: viewer.role, universityIds: viewer.universitySlugs }
          : null,
      internal,
      meta: (id) => internal?.meta[id],
      patchEvent,
      dropPatch,
      editor,
      openEditor,
    };
  }, [data, patches, today, basePath, campus, viewer, internal, patchEvent, dropPatch, editor]);
  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
}

export function useCalendar(): CalendarContextValue {
  const ctx = useContext(CalendarContext);
  if (!ctx) throw new Error("useCalendar must be used inside CalendarProvider");
  return ctx;
}

// ---------- Filters in the URL (§4.6, §5.3) ----------

const ACTIVITY_VALUES = [
  "academic",
  "cocurricular",
  "extracurricular",
  "holiday",
  "external",
] as const;

export const filterParsers = {
  uni: parseAsString,
  batch: parseAsInteger,
  type: parseAsStringLiteral(ACTIVITY_VALUES),
  q: parseAsString.withDefault(""),
};

export const FILTER_KEYS = Object.keys(filterParsers);

export function useFilters() {
  const [values, setValues] = useQueryStates(filterParsers, { history: "replace" });
  // A public visitor's campus wins over any ?uni= in the address
  const campus = useContext(CalendarContext)?.campus ?? null;
  const filters: Filters = {
    uni: campus ?? values.uni,
    batch: values.batch,
    type: values.type as ActivityFilter | null,
    q: values.q,
  };
  const setFilters = useCallback(
    (patch: Partial<Filters>) =>
      setValues({
        ...patch,
        ...(patch.q !== undefined ? { q: patch.q || null } : {}),
      } as Parameters<typeof setValues>[0]),
    [setValues],
  );
  const clearFilters = useCallback(
    () => setValues({ uni: null, batch: null, type: null, q: null }),
    [setValues],
  );
  /** Filters the viewer chose (a public visitor's campus isn't one). */
  const active = hasActiveFilters(campus ? { ...filters, uni: null } : filters);
  return { filters, setFilters, clearFilters, active, campusLocked: campus !== null };
}

/** Events after the global filters. The month donut passes ignoreType (§7.1). */
export function useFilteredEvents({ ignoreType = false } = {}): PublicEvent[] {
  const { data, universityName } = useCalendar();
  const { filters } = useFilters();
  const { uni, batch, q } = filters;
  const type = ignoreType ? null : filters.type;
  return useMemo(
    () => data.events.filter((e) => matchesFilters(e, { uni, batch, type, q }, universityName)),
    [data.events, uni, batch, type, q, universityName],
  );
}

/** The open event drawer, kept in the URL so a view with a drawer open can be shared. */
export function useOpenEvent() {
  return useQueryState("event", parseAsString.withOptions({ history: "push" }));
}

/** A link to another tab that keeps the current filters. */
export function useTabHref() {
  const { basePath } = useCalendar();
  const params = useSearchParams();
  return useCallback(
    (path: string, extra: Record<string, string | null> = {}) => {
      const next = new URLSearchParams();
      for (const k of FILTER_KEYS) {
        if (k === "uni" && basePath !== "/app") continue; // the campus is in the path
        const v = params.get(k);
        if (v) next.set(k, v);
      }
      for (const [k, v] of Object.entries(extra)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      return `${basePath}${path || (basePath ? "" : "/")}${qs ? `?${qs}` : ""}`;
    },
    [basePath, params],
  );
}
