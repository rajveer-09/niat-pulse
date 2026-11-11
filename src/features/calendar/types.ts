// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The data the calendar screens run on. This is the **public** shape (§13.1): only what anyone
 * with the link may see. Remarks, reasons, names, emails, phone numbers and notification history
 * are not in these types, so they can't be sent to the browser by accident.
 *
 * Universities are referred to by slug (short, readable, and used in the URL: ?uni=aurora).
 */
import type { Horizon } from "@/domain/horizon";
import type { CalendarEvent, Category, DateStr } from "@/domain/types";

export interface PublicUniversity {
  slug: string;
  name: string;
  /** Batches switched on for this university (§7.5). */
  batches: number[];
  /** ISO weekdays that are working days (§9.4), default Monday–Saturday. */
  workingDays: number[];
  /** Where it is (shown in the campus picker); not every university has these yet. */
  city?: string | null;
  state?: string | null;
}

export interface PublicEvent extends CalendarEvent {
  /** University slugs (empty for scope 'all'). */
  universityIds: string[];
  mode: "campus" | "online";
  audience: "all" | "selected";
  audienceNote: string | null;
  /** For rescheduled events: the new dates (§6.2 "Rescheduled, with the new dates"). */
  rescheduledTo: { startDate: DateStr; endDate: DateStr } | null;
}

export interface PublicNote {
  id: string;
  title: string;
  type: string;
  category: Category | null;
  isExternal: boolean;
  whenText: string;
  startDate: DateStr | null;
  endDate: DateStr | null;
  audience: string | null;
  detail: string | null;
  /** True when the note is also on the calendar as an event (shown as the event instead). */
  hasEvent: boolean;
}

export interface CalendarData {
  universities: PublicUniversity[];
  events: PublicEvent[];
  notes: PublicNote[];
  horizon: Horizon;
  /** ISO weekday the week starts on (1 = Monday, 7 = Sunday). */
  weekStart: 1 | 7;
  /** Every Sunday is a holiday at every campus (admin setting; activities can still be added). */
  sundaysOff: boolean;
}

/** Who is looking: anyone with the public link, or a signed-in person (§11). */
export type Viewer =
  | { kind: "public" }
  | {
      kind: "person";
      id: string;
      name: string;
      role: import("@/domain/permissions").Role;
      /** Universities the person covers, as slugs (matches PublicEvent.universityIds). */
      universitySlugs: string[];
      /** Signs in with a password, so the profile menu offers "Change password". */
      hasPassword?: boolean;
      /** Profile picture ("emoji:…" / "char:…"), or null for the default character. */
      avatar?: string | null;
    };

/**
 * Signed-in extras (§11). Sent only to signed-in people, never to the public feed.
 */
export interface EventMeta {
  remarkCount: number;
  /** ISO timestamp of the last change. */
  updatedAt: string;
  /** A "didn't happen" item someone closed (§3). */
  resolved: boolean;
  /** Latest remark, for missed and rescheduled events (Needs attention shows it, §7.6). */
  lastRemark?: { reason: string | null; text: string; author: string; at: string };
}

export interface Contact {
  id: string;
  name: string;
  role: import("@/domain/permissions").Role;
  universitySlugs: string[];
  canSignIn: boolean;
  receivesMessages: boolean;
  /** Only filled for roles allowed to see contact details (§11). */
  email: string | null;
  whatsapp: string | null;
}

export interface InternalData {
  meta: Record<string, EventMeta>;
  contacts: Contact[];
}
