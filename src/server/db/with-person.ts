// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { sql } from "drizzle-orm";

import type { Role } from "@/domain/permissions";

import { type Db, getDb } from "./client";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface DbActor {
  id: string;
  role: Role;
  /** University ids (uuids) the person covers. */
  universityIds: readonly string[];
}

/**
 * Runs `fn` in a transaction "as" a person: sets app.person_id, app.role and app.university_ids,
 * which the row-level security policies (migration 0005) check on every write. The settings are
 * local to the transaction, so they can't leak to another request sharing the pooled connection.
 */
export async function withPerson<T>(
  actor: DbActor,
  fn: (tx: Tx) => Promise<T>,
  db: Db = getDb(),
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select
      set_config('app.person_id', ${actor.id}, true),
      set_config('app.role', ${actor.role}, true),
      set_config('app.university_ids', ${`{${actor.universityIds.join(",")}}`}, true)`);
    return fn(tx);
  });
}
