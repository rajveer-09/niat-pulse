// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { serverEnv } from "@/env";

import * as schema from "./schema";

/**
 * Drizzle over node-postgres, using Neon's pooled connection string.
 *
 * Why `pg` and not the Neon HTTP driver: every write runs in an interactive transaction
 * (change + audit row, and later a per-transaction `app.person_id` setting for RLS), which needs
 * a real session.
 *
 * Not marked `server-only` so seed and import scripts can reuse it; the data-access modules that
 * pages call (server/queries, server/actions) import "server-only" instead.
 *
 * TODO(deploy): on Vercel Fluid compute, register the pool with `attachDatabasePool` from
 * @vercel/functions so idle clients are released before the instance suspends.
 */
export type Db = NodePgDatabase<typeof schema> & { $client: Pool };

const globalForDb = globalThis as typeof globalThis & { __campusDb?: Db };

export function getDb(): Db {
  // Reuse one pool per process (and across hot reloads in development).
  if (!globalForDb.__campusDb) {
    const pool = new Pool({
      connectionString: serverEnv().DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
    globalForDb.__campusDb = drizzle({ client: pool, schema, casing: "snake_case" });
  }
  return globalForDb.__campusDb;
}

const globalForAdmin = globalThis as typeof globalThis & { __campusAdminDb?: Db };

/**
 * The owner connection (bypasses row-level security). For scripts only: migrations, seeds, imports
 * run from the command line. Never use it in request handling.
 */
export function getAdminDb(): Db {
  if (!globalForAdmin.__campusAdminDb) {
    const url = serverEnv().DATABASE_URL_UNPOOLED;
    if (!url) throw new Error("DATABASE_URL_UNPOOLED (the owner connection) is not set");
    const pool = new Pool({ connectionString: url, max: 3 });
    globalForAdmin.__campusAdminDb = drizzle({ client: pool, schema, casing: "snake_case" });
  }
  return globalForAdmin.__campusAdminDb;
}
