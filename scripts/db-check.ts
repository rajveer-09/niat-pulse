// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Connectivity check for Neon. Run: npm run db:check
 * Prints server version and table count for both connection strings. Never prints credentials.
 */
import "./load-env";
import { Client } from "pg";

async function check(key: "DATABASE_URL" | "DATABASE_URL_UNPOOLED") {
  const url = process.env[key];
  if (!url) {
    console.log(`${key}: not set`);
    return false;
  }
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    const { rows } = await client.query<{ v: string; db: string; u: string; tables: number }>(
      `select version() as v, current_database() as db, current_user as u,
              (select count(*)::int from information_schema.tables where table_schema = 'public') as tables`,
    );
    const r = rows[0];
    console.log(
      `${key}: OK | ${r.v.split(",")[0]} | db=${r.db} user=${r.u} | public tables=${r.tables}`,
    );
    return true;
  } catch (err) {
    console.log(`${key}: FAILED | ${(err as Error).message}`);
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

async function main() {
  const results = [await check("DATABASE_URL"), await check("DATABASE_URL_UNPOOLED")];
  process.exit(results.every(Boolean) ? 0 : 1);
}

void main();
