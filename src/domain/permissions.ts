// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §11 roles and permissions. One function, `can()`, used by every server action and to decide which
 * buttons to show (§4 rule 8: buttons a role can't use are hidden). Hiding a button is only
 * tidiness; the server always checks again, and the database checks a third time (RLS, migration 0005).
 *
 * "Own university": a campus contact may act on an event only if every university it covers is one
 * of theirs, and never on an all-campus event (ops confirms those centrally; plan §7 question 1).
 * Remarks are the exception: a campus contact may remark on any event that covers one of their
 * universities, including all-campus events.
 */

export type Role = "leadership" | "campus_contact" | "ops_manager" | "admin" | "super_admin";

export const ROLE_LABELS: Record<Role, string> = {
  leadership: "Leadership",
  campus_contact: "Campus contact",
  ops_manager: "Ops manager",
  admin: "Admin",
  super_admin: "Super admin",
};

/** Roles an admin can give from the app. Super admin is never one: only the owner sets it. */
export const ASSIGNABLE_ROLES: readonly Role[] = [
  "leadership",
  "campus_contact",
  "ops_manager",
  "admin",
];

export interface Actor {
  id: string;
  role: Role;
  /** Universities the person covers (ids or slugs, as long as targets use the same kind). */
  universityIds: readonly string[];
}

export interface EventTarget {
  scope: "one" | "several" | "all";
  universityIds: readonly string[];
}

export interface PersonTarget {
  role: Role;
  universityIds: readonly string[];
}

/** Actions that need no target. */
export type GlobalAction =
  | "view_calendar" // Today's snapshot, Day-wise, Month view, Events (§11 row 1)
  | "download_view" // PDF or image of a view
  | "view_internal" // University-wise, Needs attention tabs; remarks and reasons
  | "add_event" // see the Add event button (the university is checked on save)
  | "add_all_campus_event"
  | "delete_event"
  | "notify_bulk"
  | "bulk_edit" // select several events and mark them done (§7.4)
  | "export_excel" // see exportScope() for which universities
  | "import"
  | "manage_reference" // heads-up notes, holidays, categories
  | "manage_people" // people, roles, notification rules, public link
  | "view_audit"
  | "open_admin_panel";

/** Actions on one event. */
export type EventAction = "edit_event" | "mark_status" | "add_remark";

/** Actions on one person. */
export type PersonAction = "see_contact" | "notify_person";

const ELEVATED: readonly Role[] = ["ops_manager", "admin", "super_admin"];
const isElevated = (a: Actor) => ELEVATED.includes(a.role);
/** Admins and the super admin (who can do everything an admin can). */
export const isAdmin = (a: Actor | null) => a?.role === "admin" || a?.role === "super_admin";
const covers = (a: Actor, uni: string) => a.universityIds.includes(uni);

/** Every university of the event is one of the actor's, and it isn't all-campus. */
export function ownsEvent(a: Actor, e: EventTarget): boolean {
  return (
    e.scope !== "all" && e.universityIds.length > 0 && e.universityIds.every((u) => covers(a, u))
  );
}

/** The event touches at least one of the actor's universities (all-campus events touch every one). */
export function touchesEvent(a: Actor, e: EventTarget): boolean {
  return e.scope === "all" ? a.universityIds.length > 0 : e.universityIds.some((u) => covers(a, u));
}

export function can(actor: Actor | null, action: GlobalAction): boolean;
export function can(actor: Actor | null, action: EventAction, target: EventTarget): boolean;
export function can(actor: Actor | null, action: PersonAction, target: PersonTarget): boolean;
export function can(
  actor: Actor | null,
  action: GlobalAction | EventAction | PersonAction,
  target?: EventTarget | PersonTarget,
): boolean {
  if (action === "view_calendar" || action === "download_view") return true;
  if (!actor) return false;
  const { role } = actor;

  switch (action) {
    case "view_internal":
      return true;
    case "add_event":
      return role !== "leadership";
    case "add_all_campus_event":
    case "delete_event":
    case "notify_bulk":
    case "bulk_edit":
    case "import":
    case "manage_reference":
    case "view_audit":
    case "open_admin_panel":
      return isElevated(actor);
    case "export_excel":
      return true;
    case "manage_people":
      return isAdmin(actor);

    case "edit_event":
    case "mark_status": {
      const e = target as EventTarget;
      if (isElevated(actor)) return true;
      return role === "campus_contact" && ownsEvent(actor, e);
    }
    case "add_remark": {
      const e = target as EventTarget;
      if (role === "campus_contact") return touchesEvent(actor, e);
      return true;
    }

    case "see_contact":
    case "notify_person": {
      const p = target as PersonTarget;
      if (role !== "campus_contact") return true;
      // Own university's people + the ops team (§11)
      return ELEVATED.includes(p.role) || p.universityIds.some((u) => covers(actor, u));
    }
  }
}

/** Which universities a person may export to Excel: all, or only their own (§7.4, §11). */
export function exportScope(actor: Actor): "all" | readonly string[] {
  return actor.role === "campus_contact" ? actor.universityIds : "all";
}

/** Roles that may sign in to the admin panel, and which of its sections they see (§12). */
export function adminSections(actor: Actor | null) {
  if (!actor || !isElevated(actor)) return [];
  const ops = ["analytics", "import", "categories", "holidays", "notes", "audit"] as const;
  return isAdmin(actor)
    ? (["people", "universities", ...ops, "notifications", "public_link"] as const)
    : ops;
}

export type PersonChange = "edit" | "deactivate" | "reactivate" | "delete";

/**
 * Whether an admin may change this person: admins manage everyone,
 * other admins included, but nobody (not even another super admin) edits, deactivates or deletes
 * the super admin, nobody deactivates or deletes themselves, and a person is deleted only after
 * being deactivated. The database enforces the super-admin part again (migration 0008).
 */
export function canChangePerson(
  actor: Actor | null,
  target: { id: string; role: Role; active: boolean },
  change: PersonChange,
): boolean {
  if (!isAdmin(actor) || target.role === "super_admin") return false;
  const self = actor!.id === target.id;
  switch (change) {
    case "edit":
      return true;
    case "deactivate":
      return target.active && !self;
    case "reactivate":
      return !target.active;
    case "delete":
      return !target.active && !self;
  }
}
