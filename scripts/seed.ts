// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 *   npm run db:seed                reference data (notes, keywords, settings, national holidays)
 *   npm run db:seed -- --demo      + fake demo universities and ~2,500 events (empty database only)
 *   npm run db:seed -- --reset-demo   remove the demo data again
 */
import "./load-env";

import { parseArgs } from "node:util";

import { getAdminDb as getDb } from "@/server/db/client";
import { resetDemo, seedDemo } from "@/server/db/seed/demo";
import { seedReference } from "@/server/db/seed/reference";

const { values: args } = parseArgs({
  options: {
    demo: { type: "boolean", default: false },
    "reset-demo": { type: "boolean", default: false },
  },
});

async function main() {
  const db = getDb();
  try {
    if (args["reset-demo"]) {
      console.log("Demo data reset:", await resetDemo(db));
      return;
    }
    for (const line of await seedReference(db)) console.log(`reference · ${line}`);
    if (args.demo) console.log("demo ·", await seedDemo(db));
  } catch (err) {
    console.error((err as Error).message);
    process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}

void main();
