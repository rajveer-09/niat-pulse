// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use server";

import { randomBytes } from "node:crypto";

import { eq } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";

import {
  type Actor,
  adminSections,
  ASSIGNABLE_ROLES,
  canChangePerson,
  type PersonChange,
  type Role,
} from "@/domain/permissions";
import { normaliseName } from "@/domain/text";
import type { Category } from "@/domain/types";
import { hashPassword, passwordProblem } from "@/server/auth/password-hash";
import { hit } from "@/server/auth/rate-limit";
import { getCurrentPerson } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import {
  auditLog,
  categoryKeywords,
  people,
  personUniversities,
  sessions,
  settings,
  universities,
  universityAliases,
  universityBatches,
} from "@/server/db/schema";
import { withPerson } from "@/server/db/with-person";
import { CALENDAR_TAG, SETTINGS_TAG } from "@/server/queries/public";

/**
 * The admin panel's changes (§12). Each one: sign-in → rate limit → the section is one this
 * person may use (adminSections) → validate → one transaction as the person + an audit row.
 */

export type AdminResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };
type Section = ReturnType<typeof adminSections>[number];
type Tx = Parameters<Parameters<typeof withPerson>[1]>[0];

const fail = (error: string) => ({ ok: false as const, error });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORIES: Category[] = ["academic", "cocurricular", "extracurricular", "holiday"];

async function gate(section: Section): Promise<{ actor: Actor } | { error: string }> {
  const person = await getCurrentPerson();
  if (!person) return { error: "Please sign in again." };
  const actor: Actor = { id: person.id, role: person.role, universityIds: person.universityIds };
  if (!(adminSections(actor) as readonly string[]).includes(section))
    return { error: "You don't have permission to do that." };
  const limit = await hit(getDb(), `admin:${person.id}`, 60, 60);
  if (!limit.allowed) return { error: "Too many changes in a minute. Please wait a moment." };
  return { actor };
}

async function audit(
  tx: Tx,
  actor: Actor,
  action: string,
  objectType: string,
  objectId: string | null,
  after: unknown,
) {
  await tx
    .insert(auditLog)
    .values({ personId: actor.id, action, objectType, objectId, after: after ?? null });
}

/** The person being changed, if they exist and aren't deleted, and whether this change is allowed. */
async function personFor(actor: Actor, id: string, change: PersonChange) {
  if (!UUID.test(id)) return { error: "That person isn't on the list any more." };
  const [target] = await getDb()
    .select({
      id: people.id,
      role: people.role,
      active: people.active,
      deletedAt: people.deletedAt,
    })
    .from(people)
    .where(eq(people.id, id))
    .limit(1);
  if (!target || target.deletedAt) return { error: "That person is no longer on the list." };
  if (target.role === "super_admin") return { error: "The super admin can't be changed." };
  if (!canChangePerson(actor, target, change)) {
    if (id === actor.id && change !== "edit")
      return { error: "You can't do that to your own account." };
    if (change === "delete") return { error: "Deactivate them first, then delete." };
    return { error: "You don't have permission to do that." };
  }
  return { target };
}

function changed(tags: string[] = []) {
  for (const t of tags) updateTag(t);
  refresh();
}

// ---------- People (admin) ----------

export interface PersonInput {
  id?: string;
  name: string;
  role: Role;
  email: string;
  whatsapp: string;
  canSignIn: boolean;
  receivesMessages: boolean;
  universityIds: string[];
  /** Only when adding someone who can sign in; later changes go through setPersonPassword. */
  password?: string;
}

/** "98765 43210" → "+919876543210"; already-international numbers stay as typed. */
function normaliseWhatsapp(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return null;
  if (digits.startsWith("+")) return digits;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return `+${digits}`;
}

export async function savePerson(input: PersonInput): Promise<AdminResult<{ id: string }>> {
  const g = await gate("people");
  if ("error" in g) return fail(g.error);
  const name = input.name.trim().slice(0, 120);
  if (!name) return fail("Enter the person's name.");
  if (!ASSIGNABLE_ROLES.includes(input.role)) return fail("Choose a role.");
  if (input.id) {
    const t = await personFor(g.actor, input.id, "edit");
    if ("error" in t) return fail(t.error!);
  }
  const email = input.email.trim().toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return fail("That email doesn't look right.");
  const whatsapp = normaliseWhatsapp(input.whatsapp);
  if (whatsapp && !/^\+[1-9]\d{7,14}$/.test(whatsapp))
    return fail("That WhatsApp number doesn't look right.");
  // People sign in with their email and a password an admin sets
  if (input.canSignIn && !email) return fail("Add an email so they can sign in.");
  let passwordHash: string | undefined;
  if (!input.id && input.canSignIn) {
    const problem = passwordProblem(input.password ?? "");
    if (problem) return fail(`Password: ${problem}`);
    passwordHash = await hashPassword(input.password!);
  }
  const universityIds = [...new Set(input.universityIds.filter((u) => UUID.test(u)))];
  if (input.role === "campus_contact" && universityIds.length === 0)
    return fail("A campus contact needs at least one university.");
  if (input.id && input.id === g.actor.id && input.role !== g.actor.role)
    return fail("You can't change your own role.");

  try {
    const id = await withPerson(g.actor, async (tx) => {
      const values = {
        name,
        role: input.role,
        email,
        whatsapp,
        canSignIn: input.canSignIn,
        receivesMessages: input.receivesMessages,
      };
      let personId = input.id;
      if (personId) {
        await tx.update(people).set(values).where(eq(people.id, personId));
      } else {
        [{ id: personId }] = await tx
          .insert(people)
          .values({ ...values, passwordHash })
          .returning({ id: people.id });
      }
      await tx.delete(personUniversities).where(eq(personUniversities.personId, personId!));
      if (input.role !== "leadership" && universityIds.length)
        await tx
          .insert(personUniversities)
          .values(universityIds.map((universityId) => ({ personId: personId!, universityId })));
      await audit(tx, g.actor, input.id ? "person.update" : "person.add", "person", personId!, {
        ...values,
        universityIds,
      });
      return personId!;
    });
    changed();
    return { ok: true, id };
  } catch (err) {
    if (String(err).includes("people_email_key")) return fail("Someone already uses that email.");
    if (String(err).includes("people_whatsapp_key"))
      return fail("Someone already uses that WhatsApp number.");
    console.error("[admin] savePerson", err);
    return fail("Couldn't save. Nothing was changed.");
  }
}

/**
 * Set or reset someone's password (they're told it by the admin, and can change it later at
 * Account › Change password). Signs them out everywhere, unless it's your own. Never logged.
 */
export async function setPersonPassword(id: string, password: string): Promise<AdminResult> {
  const g = await gate("people");
  if ("error" in g) return fail(g.error);
  const t = await personFor(g.actor, id, "edit");
  if ("error" in t) return fail(t.error!);
  const problem = passwordProblem(password);
  if (problem) return fail(problem);
  const hash = await hashPassword(password);
  await withPerson(g.actor, async (tx) => {
    await tx.update(people).set({ passwordHash: hash }).where(eq(people.id, id));
    if (id !== g.actor.id) await tx.delete(sessions).where(eq(sessions.personId, id));
    await audit(tx, g.actor, "person.password_set", "person", id, null);
  });
  changed();
  return { ok: true };
}

/** Deactivating someone signs them out everywhere at once (§12). */
export async function setPersonActive(id: string, active: boolean): Promise<AdminResult> {
  const g = await gate("people");
  if ("error" in g) return fail(g.error);
  const t = await personFor(g.actor, id, active ? "reactivate" : "deactivate");
  if ("error" in t) return fail(t.error!);
  await withPerson(g.actor, async (tx) => {
    await tx
      .update(people)
      .set({
        active,
        deactivatedAt: active ? null : new Date(),
        ...(active ? {} : { canSignIn: false }),
      })
      .where(eq(people.id, id));
    if (!active) await tx.delete(sessions).where(eq(sessions.personId, id));
    await audit(tx, g.actor, active ? "person.reactivate" : "person.deactivate", "person", id, {
      active,
    });
  });
  changed();
  return { ok: true };
}

/**
 * Delete someone who has been deactivated: gone from every list, and they can never sign in or be
 * reactivated. The row stays (deletedAt) because the append-only audit log refers to it, so their
 * past changes remain on the record.
 */
export async function deletePerson(id: string): Promise<AdminResult> {
  const g = await gate("people");
  if ("error" in g) return fail(g.error);
  const t = await personFor(g.actor, id, "delete");
  if ("error" in t) return fail(t.error!);
  await withPerson(g.actor, async (tx) => {
    await tx
      .update(people)
      .set({ deletedAt: new Date(), canSignIn: false, receivesMessages: false, passwordHash: null })
      .where(eq(people.id, id));
    await tx.delete(personUniversities).where(eq(personUniversities.personId, id));
    await tx.delete(sessions).where(eq(sessions.personId, id));
    await audit(tx, g.actor, "person.delete", "person", id, null);
  });
  changed();
  return { ok: true };
}

// ---------- Universities (admin) ----------

export interface UniversityInput {
  id: string;
  name: string;
  city: string;
  state: string;
  workingDays: number[];
  active: boolean;
}

export async function saveUniversity(input: UniversityInput): Promise<AdminResult> {
  const g = await gate("universities");
  if ("error" in g) return fail(g.error);
  if (!UUID.test(input.id)) return fail("That university isn't on the list any more.");
  const name = input.name.trim().slice(0, 160);
  if (!name) return fail("Enter the university's name.");
  const workingDays = [...new Set(input.workingDays)].filter((d) => d >= 1 && d <= 7).sort();
  if (workingDays.length === 0) return fail("Choose at least one working day.");
  try {
    await withPerson(g.actor, async (tx) => {
      const values = {
        name,
        city: input.city.trim().slice(0, 80) || null,
        state: input.state.trim().slice(0, 80) || null,
        workingDays,
        active: input.active,
      };
      await tx.update(universities).set(values).where(eq(universities.id, input.id));
      await audit(tx, g.actor, "university.update", "university", input.id, values);
    });
  } catch (err) {
    if (String(err).includes("universities_name_key"))
      return fail("Another university has that name.");
    console.error("[admin] saveUniversity", err);
    return fail("Couldn't save. Nothing was changed.");
  }
  changed([CALENDAR_TAG]);
  return { ok: true };
}

export async function addAlias(universityId: string, alias: string): Promise<AdminResult> {
  const g = await gate("universities");
  if ("error" in g) return fail(g.error);
  const value = normaliseName(alias).slice(0, 120);
  if (!UUID.test(universityId) || !value) return fail("Type the other spelling first.");
  try {
    await withPerson(g.actor, async (tx) => {
      await tx.insert(universityAliases).values({ universityId, alias: value });
      await audit(tx, g.actor, "university.alias_add", "university", universityId, {
        alias: value,
      });
    });
  } catch (err) {
    if (String(err).includes("university_aliases_alias_key"))
      return fail("That spelling already points to a university.");
    console.error("[admin] addAlias", err);
    return fail("Couldn't save. Nothing was changed.");
  }
  changed();
  return { ok: true };
}

export async function removeAlias(aliasId: string): Promise<AdminResult> {
  const g = await gate("universities");
  if ("error" in g) return fail(g.error);
  if (!UUID.test(aliasId)) return fail("That spelling isn't on the list any more.");
  await withPerson(g.actor, async (tx) => {
    const [gone] = await tx
      .delete(universityAliases)
      .where(eq(universityAliases.id, aliasId))
      .returning();
    if (gone)
      await audit(tx, g.actor, "university.alias_remove", "university", gone.universityId, {
        alias: gone.alias,
      });
  });
  changed();
  return { ok: true };
}

/** Switch a batch on or off for a university (§7.5); adds it when it isn't there yet. */
export async function setBatch(
  universityId: string,
  batch: number,
  active: boolean,
): Promise<AdminResult> {
  const g = await gate("universities");
  if ("error" in g) return fail(g.error);
  if (!UUID.test(universityId) || !Number.isInteger(batch) || batch < 2000 || batch > 2100)
    return fail("Enter a batch year, like 2025.");
  await withPerson(g.actor, async (tx) => {
    await tx
      .insert(universityBatches)
      .values({ universityId, batch, active })
      .onConflictDoUpdate({
        target: [universityBatches.universityId, universityBatches.batch],
        set: { active },
      });
    await audit(tx, g.actor, active ? "batch.on" : "batch.off", "university", universityId, {
      batch,
    });
  });
  changed([CALENDAR_TAG]);
  return { ok: true };
}

// ---------- Categories (ops and admin) ----------

export async function addKeyword(input: {
  keyword: string;
  category: Category;
  isExternal: boolean;
}): Promise<AdminResult> {
  const g = await gate("categories");
  if ("error" in g) return fail(g.error);
  const keyword = normaliseName(input.keyword).slice(0, 80);
  if (!keyword) return fail("Type a word or phrase.");
  if (!CATEGORIES.includes(input.category)) return fail("Choose a category.");
  try {
    await withPerson(g.actor, async (tx) => {
      await tx.insert(categoryKeywords).values({
        keyword,
        category: input.category,
        isExternal: input.isExternal,
        priority: input.category === "holiday" ? 10 : 0,
        source: "correction",
      });
      await audit(tx, g.actor, "keyword.add", "keyword", keyword, input);
    });
  } catch (err) {
    if (String(err).includes("category_keywords_keyword_key"))
      return fail("That word is already on the list.");
    console.error("[admin] addKeyword", err);
    return fail("Couldn't save. Nothing was changed.");
  }
  changed();
  return { ok: true };
}

export async function removeKeyword(id: string): Promise<AdminResult> {
  const g = await gate("categories");
  if ("error" in g) return fail(g.error);
  if (!UUID.test(id)) return fail("That word isn't on the list any more.");
  await withPerson(g.actor, async (tx) => {
    const [gone] = await tx.delete(categoryKeywords).where(eq(categoryKeywords.id, id)).returning();
    if (gone)
      await audit(tx, g.actor, "keyword.remove", "keyword", gone.keyword, {
        category: gone.category,
      });
  });
  changed();
  return { ok: true };
}

// ---------- Public link (admin) ----------

async function putSetting(tx: Tx, actor: Actor, key: string, value: unknown) {
  await tx
    .insert(settings)
    .values({ key, value, updatedBy: actor.id })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedBy: actor.id, updatedAt: new Date() },
    });
}

export async function setPublicView(enabled: boolean): Promise<AdminResult> {
  const g = await gate("public_link");
  if ("error" in g) return fail(g.error);
  await withPerson(g.actor, async (tx) => {
    await putSetting(tx, g.actor, "public_view", { enabled });
    await audit(
      tx,
      g.actor,
      enabled ? "public_link.on" : "public_link.off",
      "setting",
      "public_view",
      { enabled },
    );
  });
  changed([SETTINGS_TAG]);
  return { ok: true };
}

/**
 * "Sundays are holidays": every Sunday shows as a holiday at every campus.
 * Activities and classes can still be added on any Sunday. Admins only (the Universities section).
 */
export async function setSundaysOff(enabled: boolean): Promise<AdminResult> {
  const g = await gate("universities");
  if ("error" in g) return fail(g.error);
  await withPerson(g.actor, async (tx) => {
    await putSetting(tx, g.actor, "sundays_off", { enabled });
    await audit(
      tx,
      g.actor,
      enabled ? "setting.sundays_off_on" : "setting.sundays_off_off",
      "setting",
      "sundays_off",
      { enabled },
    );
  });
  // The public calendar caches its data (with this flag) under its own tag too
  changed([SETTINGS_TAG, CALENDAR_TAG]);
  return { ok: true };
}

/** A new public link: the old one stops working straight away (§13.1, §22). */
export async function newPublicLink(): Promise<AdminResult<{ token: string }>> {
  const g = await gate("public_link");
  if ("error" in g) return fail(g.error);
  const token = randomBytes(24).toString("base64url");
  await withPerson(g.actor, async (tx) => {
    await putSetting(tx, g.actor, "public_link_token", token);
    await audit(tx, g.actor, "public_link.rotate", "setting", "public_link_token", null);
  });
  changed([SETTINGS_TAG]);
  return { ok: true, token };
}
