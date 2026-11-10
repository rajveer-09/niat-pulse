// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/server/db/client";

/**
 * GET /api/health: deploy and uptime check. Runs at request time (never prerendered) and
 * never reveals error details.
 */
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ status: "ok" }, { headers });
  } catch {
    return Response.json({ status: "degraded" }, { status: 503, headers });
  }
}
