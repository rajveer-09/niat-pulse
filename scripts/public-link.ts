// NIAT Pulse · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Pulse by NxtWave
/** Prints the public calendar link (§13.1). Run: npm run public-link [-- --base https://example.com] */
import "./load-env";

import { parseArgs } from "node:util";

import { eq } from "drizzle-orm";

import { getDb } from "@/server/db/client";
import { settings } from "@/server/db/schema";

const { values } = parseArgs({
  options: { base: { type: "string", default: "http://localhost:3000" } },
});

async function main() {
  const db = getDb();
  try {
    const [row] = await db
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, "public_link_token"));
    if (!row) console.log("No public link yet. Run: npm run db:seed");
    else console.log(`${values.base}/c/${row.value as string}`);
  } finally {
    await db.$client.end();
  }
}

void main();
