// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Clears sign-in rate limits and locks for one email or number (e.g. after testing).
 *   npm run auth:clear-limits -- ops@example.com
 */
import "./load-env";

import { Client } from "pg";

async function main() {
  const id = process.argv[2]?.trim().toLowerCase();
  if (!id) throw new Error("Usage: npm run auth:clear-limits -- <email or +91number>");
  const c = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await c.connect();
  try {
    const person = await c.query(`select id from people where email = $1 or whatsapp = $1`, [id]);
    const keys = [
      `otp-req:${id}`,
      ...person.rows.flatMap((p) => [`otp-fail:${p.id}`, `otp-lock:${p.id}`]),
    ];
    const r1 = await c.query(`delete from rate_limits where key = any($1)`, [keys]);
    const r2 = await c.query(`delete from rate_limits where key like 'otp-req-ip:%'`);
    console.log(
      `Cleared ${r1.rowCount} limit(s) for ${id} and ${r2.rowCount} per-connection limit(s).`,
    );
  } finally {
    await c.end();
  }
}

void main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
