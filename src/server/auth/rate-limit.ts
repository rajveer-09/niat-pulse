// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { sql } from "drizzle-orm";

import type { Db } from "@/server/db/client";

/**
 * Fixed-window counters in Postgres (§13.2, §13.3): one row per key, reset when the window passes.
 * Atomic, so two requests at once can't both slip under the limit.
 */
export async function hit(db: Db, key: string, windowSeconds: number, max: number) {
  const { rows } = await db.execute<{ count: number; locked_until: string | null }>(sql`
    insert into rate_limits (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                          then now() else rate_limits.window_start end,
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else rate_limits.count + 1 end
    returning count, locked_until`);
  return { count: rows[0].count, allowed: rows[0].count <= max };
}

export async function lockedUntil(db: Db, key: string): Promise<Date | null> {
  const { rows } = await db.execute<{ locked_until: string | null }>(
    sql`select locked_until from rate_limits where key = ${key} and locked_until > now()`,
  );
  return rows[0]?.locked_until ? new Date(rows[0].locked_until) : null;
}

export async function lock(db: Db, key: string, seconds: number) {
  await db.execute(sql`
    insert into rate_limits (key, window_start, count, locked_until)
    values (${key}, now(), 0, now() + make_interval(secs => ${seconds}))
    on conflict (key) do update set locked_until = excluded.locked_until`);
}

export async function reset(db: Db, key: string) {
  await db.execute(sql`delete from rate_limits where key = ${key}`);
}
