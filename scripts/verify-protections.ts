// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Proves the database-level protections from migration 0002 work. Runs inside a transaction that is
 * always rolled back, so it leaves no data behind. Run: npx tsx scripts/verify-protections.ts
 */
import "./load-env";
import { Client } from "pg";

async function expectFailure(c: Client, label: string, sql: string, params: unknown[] = []) {
  await c.query("savepoint s");
  try {
    await c.query(sql, params);
    await c.query("set constraints all immediate"); // fire deferred triggers now
    console.log(`FAIL  ${label}: was allowed`);
    return false;
  } catch (e) {
    console.log(`ok    ${label}: blocked (${(e as Error).message.split("\n")[0]})`);
    return true;
  } finally {
    await c.query("rollback to savepoint s");
  }
}

async function main() {
  const c = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await c.connect();
  const results: boolean[] = [];
  try {
    await c.query("begin");
    const a = await c.query(
      `insert into audit_log (action, object_type) values ('test', 'test') returning id`,
    );
    results.push(
      await expectFailure(
        c,
        "update audit_log",
        `update audit_log set action = 'x' where id = $1`,
        [a.rows[0].id],
      ),
    );
    results.push(
      await expectFailure(c, "delete audit_log", `delete from audit_log where id = $1`, [
        a.rows[0].id,
      ]),
    );
    results.push(await expectFailure(c, "truncate audit_log", `truncate audit_log`));

    const u = await c.query(
      `insert into universities (slug, name) values ('zz-test', 'ZZ Test') returning id`,
    );
    const e = await c.query(
      `insert into events (scope, title, category, start_date, end_date) values ('one', 'T', 'academic', '2026-11-01', '2026-11-02') returning id`,
    );
    await c.query(`insert into event_universities values ($1, $2)`, [e.rows[0].id, u.rows[0].id]);
    await c.query("set constraints all immediate");
    console.log("ok    valid scope-one event accepted");
    const r = await c.query(
      `insert into remarks (event_id, text) values ($1, 'hello') returning id`,
      [e.rows[0].id],
    );
    await c.query(`update remarks set text = 'edited', edited_at = now() where id = $1`, [
      r.rows[0].id,
    ]);
    console.log("ok    remark text edit accepted");
    results.push(
      await expectFailure(c, "delete remark", `delete from remarks where id = $1`, [r.rows[0].id]),
    );
    results.push(
      await expectFailure(
        c,
        "move remark to another event",
        `update remarks set reason = 'other' where id = $1`,
        [r.rows[0].id],
      ),
    );
    results.push(
      await expectFailure(
        c,
        "scope 'one' with no university",
        `insert into events (scope, title, category, start_date, end_date) values ('one', 'T2', 'academic', '2026-11-01', '2026-11-01')`,
      ),
    );
    results.push(
      await expectFailure(
        c,
        "scope 'all' with a university link",
        `with ev as (insert into events (scope, title, category, date_precision) values ('all', 'T3', 'academic', 'none') returning id)
       insert into event_universities select id, $1 from ev`,
        [u.rows[0].id],
      ),
    );
    results.push(
      await expectFailure(
        c,
        "week precision without dates",
        `insert into events (scope, title, category, date_precision) values ('all', 'T4', 'academic', 'week')`,
      ),
    );
    results.push(
      await expectFailure(
        c,
        "end before start",
        `insert into events (scope, title, category, start_date, end_date) values ('all', 'T5', 'academic', '2026-11-05', '2026-11-01')`,
      ),
    );
  } finally {
    await c.query("rollback");
    await c.end();
  }
  const ok = results.every(Boolean);
  console.log(ok ? "\nAll protections hold." : "\nSome protections FAILED.");
  process.exit(ok ? 0 : 1);
}

void main();
