// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Managing people until the admin panel (Phase 6). Only people on this list can sign in (§13.2).
 *
 *   npm run people -- list
 *   npm run people -- add --name "Asha Rao" --role campus_contact --email asha@college.edu --uni aurora,niu
 *        [--whatsapp 9876543210] [--no-sign-in]  (messages only)
 *   npm run people -- deactivate --email asha@college.edu   (signs them out everywhere at once)
 *   npm run people -- activate --email asha@college.edu
 *   npm run people -- demo        one demo person per role, at example.com (never a real address)
 *   NEW_PASSWORD=… npm run people -- set-password --email asha@college.edu
 *        sets anyone's password (except the super admin's) and signs them out; for when no admin
 *        can sign in. Normally admins do this in Admin › People.
 *   NEW_PASSWORD=… npm run people -- super-admin --email x@nxtwave.co.in --name "Full Name"
 *        makes (or upgrades) the super admin, who signs in with this password. Only this owner-level
 *        script can: the app can never create, change or remove a super admin (migration 0008).
 *        The password comes from the environment so it's never in a file or the shell history.
 *
 * Roles: leadership · campus_contact · ops_manager · admin · super_admin (super-admin command only)
 */
import "./load-env";

import { parseArgs } from "node:util";

import { eq, inArray, sql } from "drizzle-orm";

import { ROLE_LABELS, type Role } from "@/domain/permissions";
import { parseIdentifier } from "@/server/auth/identifier";
import { hashPassword, passwordProblem } from "@/server/auth/password-hash";
import { getAdminDb } from "@/server/db/client";
import { auditLog, people, personUniversities, sessions, universities } from "@/server/db/schema";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: "string" },
    role: { type: "string" },
    email: { type: "string" },
    whatsapp: { type: "string" },
    uni: { type: "string" },
    "no-sign-in": { type: "boolean", default: false },
  },
});

const db = getAdminDb();

async function addPerson(p: {
  name: string;
  role: Role;
  email?: string;
  whatsapp?: string;
  uniSlugs: string[];
  canSignIn: boolean;
}) {
  const email = p.email ? parseIdentifier(p.email) : null;
  const wa = p.whatsapp ? parseIdentifier(p.whatsapp) : null;
  if (p.email && email?.kind !== "email") throw new Error(`Not an email address: ${p.email}`);
  if (p.whatsapp && wa?.kind !== "whatsapp")
    throw new Error(`Not a WhatsApp number: ${p.whatsapp}`);
  if (p.role === "campus_contact" && p.uniSlugs.length === 0)
    throw new Error("A campus contact needs --uni");

  const unis = p.uniSlugs.length
    ? await db
        .select({ id: universities.id, slug: universities.slug })
        .from(universities)
        .where(inArray(universities.slug, p.uniSlugs))
    : [];
  const missing = p.uniSlugs.filter((s) => !unis.some((u) => u.slug === s));
  if (missing.length) throw new Error(`Unknown university slug(s): ${missing.join(", ")}`);

  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(people)
      .values({
        name: p.name,
        role: p.role,
        email: email?.value ?? null,
        whatsapp: wa?.value ?? null,
        canSignIn: p.canSignIn,
      })
      .returning({ id: people.id });
    if (unis.length)
      await tx
        .insert(personUniversities)
        .values(unis.map((u) => ({ personId: row.id, universityId: u.id })));
    await tx.insert(auditLog).values({
      action: "person.add",
      objectType: "person",
      objectId: row.id,
      after: { name: p.name, role: p.role, universities: p.uniSlugs },
    });
    return row.id;
  });
}

async function list() {
  const rows = await db
    .select({
      name: people.name,
      role: people.role,
      email: people.email,
      whatsapp: people.whatsapp,
      canSignIn: people.canSignIn,
      active: people.active,
      unis: sql<string>`coalesce(string_agg(${universities.slug}, ', '), '')`,
    })
    .from(people)
    .leftJoin(personUniversities, eq(personUniversities.personId, people.id))
    .leftJoin(universities, eq(universities.id, personUniversities.universityId))
    .groupBy(people.id)
    .orderBy(people.role, people.name);
  if (!rows.length) return console.log("No people yet. Add one with: npm run people -- add …");
  for (const r of rows) {
    const flags = [!r.active && "DEACTIVATED", !r.canSignIn && "messages only"]
      .filter(Boolean)
      .join(", ");
    console.log(
      `${r.name.padEnd(22)} ${ROLE_LABELS[r.role].padEnd(15)} ${(r.email ?? r.whatsapp ?? "").padEnd(30)} ${r.unis || "all"}${flags ? `  (${flags})` : ""}`,
    );
  }
}

async function setActive(email: string, active: boolean) {
  const [p] = await db
    .update(people)
    .set({ active, deactivatedAt: active ? null : new Date() })
    .where(eq(people.email, email.toLowerCase()))
    .returning({ id: people.id, name: people.name });
  if (!p) throw new Error(`No person with email ${email}`);
  if (!active) await db.delete(sessions).where(eq(sessions.personId, p.id)); // signed out everywhere (§12)
  await db.insert(auditLog).values({
    action: active ? "person.activate" : "person.deactivate",
    objectType: "person",
    objectId: p.id,
  });
  console.log(`${p.name} ${active ? "activated" : "deactivated and signed out everywhere"}.`);
}

async function demo() {
  const demoPeople: {
    name: string;
    role: Role;
    email: string;
    uniSlugs: string[];
    canSignIn?: boolean;
  }[] = [
    { name: "Demo Leader", role: "leadership", email: "leader@example.com", uniSlugs: [] },
    {
      name: "Demo Campus Contact",
      role: "campus_contact",
      email: "contact@example.com",
      uniSlugs: ["aurora", "niu"],
    },
    { name: "Demo Ops Manager", role: "ops_manager", email: "ops@example.com", uniSlugs: [] },
    { name: "Demo Admin", role: "admin", email: "admin@example.com", uniSlugs: [] },
    {
      name: "Demo Academic Head",
      role: "leadership",
      email: "head@example.com",
      uniSlugs: ["aurora"],
      canSignIn: false,
    },
  ];
  for (const p of demoPeople) {
    const [existing] = await db
      .select({ id: people.id })
      .from(people)
      .where(eq(people.email, p.email));
    if (existing) continue;
    await addPerson({ ...p, canSignIn: p.canSignIn ?? true });
    console.log(`added ${p.name} (${p.email})`);
  }
  await list();
}

/** The super admin: upgraded in place if the email is already on the list. */
async function superAdmin(email: string, name: string) {
  const id = parseIdentifier(email);
  if (!id || id.kind !== "email") throw new Error("super-admin needs a valid --email");
  const password = process.env.NEW_PASSWORD ?? "";
  const problem = passwordProblem(password);
  if (problem) throw new Error(`NEW_PASSWORD: ${problem}`);
  const passwordHash = await hashPassword(password);
  const values = { name, role: "super_admin" as Role, email: id.value, canSignIn: true, active: true, deactivatedAt: null, deletedAt: null, passwordHash }; // prettier-ignore
  const [existing] = await db
    .select({ id: people.id })
    .from(people)
    .where(eq(people.email, id.value));
  const personId = existing
    ? (await db.update(people).set(values).where(eq(people.id, existing.id)).returning({ id: people.id }))[0].id
    : (await db.insert(people).values(values).returning({ id: people.id }))[0].id; // prettier-ignore
  await db.insert(auditLog).values({ action: "person.super_admin", objectType: "person", objectId: personId, after: { name, email: id.value } }); // prettier-ignore
  console.log(
    `${existing ? "upgraded" : "added"} ${name} (${id.value}) as super admin; password set (not shown)`,
  );
}

/** Anyone's password except the super admin's (they change their own in the app). */
async function setPassword(email: string) {
  const id = parseIdentifier(email);
  if (!id || id.kind !== "email") throw new Error("set-password needs a valid --email");
  const password = process.env.NEW_PASSWORD ?? "";
  const problem = passwordProblem(password);
  if (problem) throw new Error(`NEW_PASSWORD: ${problem}`);
  const [person] = await db
    .select({ id: people.id, role: people.role, name: people.name })
    .from(people)
    .where(eq(people.email, id.value));
  if (!person) throw new Error(`No one with the email ${id.value}`);
  if (person.role === "super_admin")
    throw new Error("Use super-admin to change the super admin's password");
  await db
    .update(people)
    .set({ passwordHash: await hashPassword(password) })
    .where(eq(people.id, person.id));
  await db.delete(sessions).where(eq(sessions.personId, person.id));
  await db.insert(auditLog).values({ action: "person.password_set", objectType: "person", objectId: person.id }); // prettier-ignore
  console.log(`Password set for ${person.name} (${id.value}); they were signed out everywhere`);
}

async function main() {
  try {
    const cmd = positionals[0] ?? "list";
    if (cmd === "list") await list();
    else if (cmd === "demo") await demo();
    else if (cmd === "set-password") {
      if (!values.email) throw new Error("set-password needs --email");
      await setPassword(values.email);
    } else if (cmd === "super-admin") {
      if (!values.email || !values.name) throw new Error("super-admin needs --email and --name");
      await superAdmin(values.email, values.name);
    } else if (cmd === "add") {
      if (!values.name || !values.role) throw new Error("add needs --name and --role");
      if (!(values.role in ROLE_LABELS))
        throw new Error(`Role must be one of: ${Object.keys(ROLE_LABELS).join(", ")}`);
      if (!values.email && !values.whatsapp) throw new Error("add needs --email or --whatsapp");
      await addPerson({
        name: values.name,
        role: values.role as Role,
        email: values.email,
        whatsapp: values.whatsapp,
        uniSlugs: values.uni
          ? values.uni
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        canSignIn: !values["no-sign-in"],
      });
      console.log(`Added ${values.name}.`);
    } else if (cmd === "deactivate" || cmd === "activate") {
      if (!values.email) throw new Error(`${cmd} needs --email`);
      await setActive(values.email, cmd === "activate");
    } else throw new Error(`Unknown command: ${cmd}`);
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}

void main();
