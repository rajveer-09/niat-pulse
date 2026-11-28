// NIAT Campuswise Calendar · Author: Rajveer Sharma · 28 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Prepares a Supabase database for this app (user, 28 Nov 2026: moved from Neon). Safe to re-run.
 *
 *   npm run db:setup-supabase     before the first db:migrate, and again after it
 *
 * 1. Postgres before 18 has no built-in uuidv7(), which every table's id defaults to: adds one
 *    (same layout: 48-bit millisecond time, version 7, random rest).
 * 2. Supabase's REST API (PostgREST) reaches the public schema as `anon` and `authenticated`, and by
 *    default they get every new table. This app never uses that API, so they get nothing: the
 *    tables are reached only through the app (app_user, RLS) and scripts (owner).
 */
import "./load-env";

import { Client } from "pg";

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED;
  if (!url) throw new Error("DATABASE_URL_UNPOOLED (the owner connection) is not set");
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    const { rows } = await c.query<{ v: number }>(`select current_setting('server_version_num')::int as v`); // prettier-ignore
    if (rows[0].v < 180000) {
      await c.query(`
        create or replace function public.uuidv7() returns uuid
        language sql volatile parallel safe as $$
          select encode(
            set_bit(set_bit(
              overlay(uuid_send(gen_random_uuid())
                placing substring(int8send(floor(extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
                from 1 for 6),
              52, 1), 53, 1),
            'hex')::uuid
        $$`);
      console.log("uuidv7(): added (Postgres before 18)");
    } else console.log("uuidv7(): built in");

    const api = await c.query(`select rolname from pg_roles where rolname in ('anon', 'authenticated')`); // prettier-ignore
    const roles = api.rows.map((r) => r.rolname as string);
    if (roles.length) {
      const to = roles.join(", ");
      for (const sql of [
        `revoke all on all tables in schema public from ${to}`,
        `revoke all on all sequences in schema public from ${to}`,
        `revoke all on all functions in schema public from ${to}`,
        `alter default privileges in schema public revoke all on tables from ${to}`,
        `alter default privileges in schema public revoke all on sequences from ${to}`,
        `alter default privileges in schema public revoke all on functions from ${to}`,
      ])
        await c.query(sql);
      console.log(`REST API roles (${to}): no access to the public schema`);
    }
  } finally {
    await c.end();
  }
}

void main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
