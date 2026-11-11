// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/** Prints where the public calendar is. Run: npm run public-link [-- --base https://example.com] */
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
    void row;
    console.log(`${values.base}/  (the public calendar is at the site's own address)`);
  } finally {
    await db.$client.end();
  }
}

void main();
