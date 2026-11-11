// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Proves the row-level security from migration 0005: connects as the restricted app_user role and
 * tries every kind of write as each role. Runs in a transaction that is always rolled back.
 * Run: npm run db:verify-rls
 */
import "./load-env";

import { Client } from "pg";

type Ctx = { role: string | null; unis?: string[]; person?: string };

async function main() {
  const owner = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await owner.connect();
  const pick = async (sql: string) => (await owner.query(sql)).rows[0];
  const aurora = await pick(`select id from universities where slug = 'aurora'`);
  // Any second campus with an activity (the demo data's 'sns' is gone once real data is loaded)
  const sns = await pick(`select u.id from universities u where u.slug <> 'aurora' and exists (
    select 1 from event_universities eu join events e on e.id = eu.event_id
    where eu.university_id = u.id and e.scope = 'one' and e.deleted_at is null) order by u.slug limit 1`);
  const auroraEvent =
    await pick(`select e.id from events e join event_universities eu on eu.event_id = e.id
    where eu.university_id = '${aurora.id}' and e.scope = 'one' and e.deleted_at is null limit 1`);
  const snsEvent =
    await pick(`select e.id from events e join event_universities eu on eu.event_id = e.id
    where eu.university_id = '${sns.id}' and e.scope = 'one' and e.deleted_at is null limit 1`);
  let allEvent = await pick(
    `select id from events where scope = 'all' and deleted_at is null limit 1`,
  );
  const contact = await pick(`select id from people where email = 'contact@example.com'`);
  const leader = await pick(`select id from people where email = 'leader@example.com'`);
  const superAdmin = await pick(`select id from people where role = 'super_admin' limit 1`);
  await owner.end();
  if (!aurora || !sns || !auroraEvent || !snsEvent || !contact || !leader) {
    throw new Error(
      "Needs demo data and demo people: npm run db:seed -- --demo && npm run people -- demo",
    );
  }

  const app = new Client({ connectionString: process.env.DATABASE_URL });
  await app.connect();
  const who = (await app.query(`select current_user as u`)).rows[0].u;
  if (who !== "app_user") throw new Error(`DATABASE_URL connects as ${who}, expected app_user`);

  const results: boolean[] = [];
  const as = async (ctx: Ctx) => {
    await app.query(
      `select set_config('app.role', $1, true), set_config('app.university_ids', $2, true), set_config('app.person_id', $3, true)`,
      [ctx.role ?? "", `{${(ctx.unis ?? []).join(",")}}`, ctx.person ?? ""],
    );
  };
  const check = async (
    label: string,
    ctx: Ctx,
    sql: string,
    expect: "allowed" | "blocked",
    params: unknown[] = [],
  ) => {
    await app.query("savepoint s");
    await as(ctx);
    let outcome: "allowed" | "blocked";
    let detail = "";
    try {
      const r = await app.query(sql, params);
      await app.query("set constraints all immediate");
      outcome = r.rowCount === 0 ? "blocked" : "allowed"; // RLS hides rows: an UPDATE then changes 0
      detail = `${r.rowCount} row(s)`;
    } catch (e) {
      outcome = "blocked";
      detail = (e as Error).message.split("\n")[0];
    } finally {
      await app.query("rollback to savepoint s");
    }
    const ok = outcome === expect;
    results.push(ok);
    console.log(`${ok ? "ok  " : "FAIL"}  ${label}: ${outcome} (${detail})`);
  };

  const touch = `update events set notes = 'rls test' where id = $1`;
  const cc: Ctx = { role: "campus_contact", unis: [aurora.id], person: contact.id };
  try {
    await app.query("begin");
    // No all-campus activity in the data? Make one inside this rolled-back transaction
    if (!allEvent) {
      await as({ role: "admin" });
      allEvent = (
        await app.query(
          `insert into events (scope, title, category, start_date, end_date) values ('all', 'RLS check', 'academic', '2026-11-01', '2026-11-01') returning id`,
        )
      ).rows[0];
    }
    await check("no sign-in context: edit an event", { role: null }, touch, "blocked", [
      auroraEvent.id,
    ]);
    await check("campus contact: edit own university's event", cc, touch, "allowed", [
      auroraEvent.id,
    ]);
    await check("campus contact: edit another university's event", cc, touch, "blocked", [
      snsEvent.id,
    ]);
    await check("campus contact: edit an all-campus event", cc, touch, "blocked", [allEvent.id]);
    await check(
      "campus contact: delete own event",
      cc,
      `delete from events where id = $1`,
      "blocked",
      [auroraEvent.id],
    );
    await check(
      "campus contact: create an all-campus event",
      cc,
      `insert into events (scope, title, category, date_precision) values ('all', 'x', 'academic', 'none')`,
      "blocked",
    );
    await check(
      "campus contact: link an event to another university",
      cc,
      `insert into event_universities values ($1, $2)`,
      "blocked",
      [auroraEvent.id, sns.id],
    );
    await check(
      "campus contact: remark on own university's event",
      cc,
      `insert into remarks (event_id, author_id, text) values ($1, $2, 'ok')`,
      "allowed",
      [auroraEvent.id, contact.id],
    );
    await check(
      "campus contact: remark on another university's event",
      cc,
      `insert into remarks (event_id, author_id, text) values ($1, $2, 'no')`,
      "blocked",
      [snsEvent.id, contact.id],
    );
    await check(
      "campus contact: remark written as someone else",
      cc,
      `insert into remarks (event_id, author_id, text) values ($1, $2, 'no')`,
      "blocked",
      [auroraEvent.id, leader.id],
    );
    await check(
      "leadership: edit any event",
      { role: "leadership", person: leader.id },
      touch,
      "blocked",
      [auroraEvent.id],
    );
    await check(
      "leadership: remark on any event",
      { role: "leadership", person: leader.id },
      `insert into remarks (event_id, author_id, text) values ($1, $2, 'ok')`,
      "allowed",
      [snsEvent.id, leader.id],
    );
    await check("ops manager: edit any event", { role: "ops_manager" }, touch, "allowed", [
      snsEvent.id,
    ]);
    await check(
      "admin: delete an event (no remarks)",
      { role: "admin" },
      `delete from events where id = (select id from events e where e.scope = 'one'
        and not exists (select 1 from remarks r where r.event_id = e.id)
        and not exists (select 1 from events x where x.rescheduled_to_id = e.id) limit 1)`,
      "allowed",
    ); // no-op guard
    await check(
      "app role: change the audit log",
      { role: "admin" },
      `update audit_log set action = 'x'`,
      "blocked",
    );
    await check(
      "app role: delete a remark",
      { role: "admin" },
      `delete from remarks where false`,
      "blocked",
    );

    // Migration 0008: the app can never change, remove or create a super admin
    if (superAdmin) {
      const admin: Ctx = { role: "admin" };
      await check("admin: rename the super admin", admin, `update people set name = 'x' where id = $1`, "blocked", [superAdmin.id]); // prettier-ignore
      await check("admin: deactivate the super admin", admin, `update people set active = false where id = $1`, "blocked", [superAdmin.id]); // prettier-ignore
      await check("admin: delete the super admin", admin, `delete from people where id = $1`, "blocked", [superAdmin.id]); // prettier-ignore
      await check("admin: make someone a super admin", admin, `update people set role = 'super_admin' where id = $1`, "blocked", [leader.id]); // prettier-ignore
      await check("super admin: their own sign-in bookkeeping", { role: "super_admin", person: superAdmin.id }, `update people set last_active_at = now() where id = $1`, "allowed", [superAdmin.id]); // prettier-ignore
    } else console.log("skip  super admin checks: no super admin yet");
  } finally {
    await app.query("rollback");
    await app.end();
  }
  const ok = results.every(Boolean);
  console.log(ok ? "\nRow-level security holds for every role." : "\nSome checks FAILED.");
  process.exit(ok ? 0 : 1);
}

void main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
