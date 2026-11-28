// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Gives the restricted `app_user` role (created by migration 0005) a login and a fresh random
 * password, and points DATABASE_URL in .env.local at it. The owner connection stays in
 * DATABASE_URL_UNPOOLED for migrations, seeds and imports.
 *
 *   npm run db:setup-app-role
 *
 * Re-running it rotates the password. On a host (Vercel), copy the new DATABASE_URL into the
 * project's environment variables.
 */
import "./load-env";

import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

import { Client } from "pg";

async function main() {
  const ownerUrl = process.env.DATABASE_URL_UNPOOLED;
  const currentPooled = process.env.DATABASE_URL;
  if (!ownerUrl || !currentPooled)
    throw new Error("DATABASE_URL and DATABASE_URL_UNPOOLED must be set");

  const password = randomBytes(24).toString("base64url");
  const c = new Client({ connectionString: ownerUrl });
  await c.connect();
  try {
    const exists = await c.query(`select 1 from pg_roles where rolname = 'app_user'`);
    if (!exists.rowCount) throw new Error("Role app_user not found. Run npm run db:migrate first.");
    // Identifiers can't be parameterised; the password is base64url so it's safe to quote.
    await c.query(`alter role app_user with login password '${password}'`);
  } finally {
    await c.end();
  }

  const url = new URL(currentPooled);
  // Supabase's pooler names users "<role>.<project ref>"; keep the project part
  const tenant = /^[^.]+(\.[a-z0-9]+)$/.exec(url.username)?.[1] ?? "";
  url.username = `app_user${tenant}`;
  url.password = password;

  const env = readFileSync(".env.local", "utf8");
  const line = `DATABASE_URL=${url.toString()}`;
  const next = /^DATABASE_URL=.*$/m.test(env)
    ? env.replace(/^DATABASE_URL=.*$/m, line)
    : `${env.trimEnd()}\n${line}\n`;
  writeFileSync(
    ".env.local",
    next.replace(
      "# Neon — pooled connection, used by the running app",
      "# Neon — pooled connection as the restricted app_user role (RLS applies), used by the running app",
    ),
  );

  const check = new Client({ connectionString: url.toString() });
  await check.connect();
  const who = await check.query(`select current_user as u`);
  await check.end();
  console.log(
    `app_user can log in (connected as ${who.rows[0].u}). DATABASE_URL in .env.local updated.`,
  );
}

void main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
