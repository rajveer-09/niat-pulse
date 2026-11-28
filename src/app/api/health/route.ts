// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/server/db/client";
import { buildReport, httpStatus, runCheck } from "@/server/health";

/**
 * GET /api/health: deploy and uptime check. Runs at request time (never prerendered), times the
 * database round trip (3 s timeout) and never reveals error details.
 *
 * 200 `ok` · 200 `degraded` (database slower than 1 s) · 503 `down` (database unreachable).
 * HEAD does the same check with no body, for uptime monitors that only read the status code.
 */
const HEADERS = { "Cache-Control": "no-store, max-age=0" };

async function check() {
  await connection();
  const database = await runCheck(() => getDb().execute(sql`select 1`));
  return buildReport({
    database,
    env: process.env,
    uptimeSeconds: process.uptime(),
    time: new Date(),
  });
}

export async function GET() {
  const report = await check();
  return Response.json(report, { status: httpStatus(report.status), headers: HEADERS });
}

export async function HEAD() {
  const report = await check();
  return new Response(null, { status: httpStatus(report.status), headers: HEADERS });
}
