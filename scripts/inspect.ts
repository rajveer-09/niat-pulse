// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Runs the domain rules over what's in the database and prints the answers the screens will show.
 * A quick sanity check of data and rules together. Run: npm run db:inspect [-- --today 2026-11-08]
 */
import "./load-env";

import { parseArgs } from "node:util";

import { splitBackground } from "@/domain/background";
import { busyRatios, categoryBreakdown, dayCounts, isOnDay } from "@/domain/counts";
import { monthRange } from "@/domain/dates";
import { groupHolidays } from "@/domain/grouping";
import { fullyPlannedUniversities, planningHealth, summariseUniversities } from "@/domain/health";
import { istDate, planningHorizon } from "@/domain/horizon";
import { eventStatus } from "@/domain/status";
import { getDb } from "@/server/db/client";
import { loadCalendarEvents, loadUniversityBatches } from "@/server/db/mappers";

const { values } = parseArgs({ options: { today: { type: "string" } } });

async function main() {
  const db = getDb();
  try {
    const today = values.today ?? istDate(new Date());
    const horizon = planningHorizon(new Date(`${today}T12:00:00+05:30`));
    const t0 = performance.now();
    const events = await loadCalendarEvents(db, horizon);
    const batches = await loadUniversityBatches(db);
    console.log(`Today ${today} · horizon ${horizon.start} → ${horizon.end} · ${events.length} events loaded in ${Math.round(performance.now() - t0)} ms`);

    const t1 = performance.now();
    const statuses: Record<string, number> = {};
    for (const e of events) {
      const s = eventStatus(e, { today });
      statuses[s] = (statuses[s] ?? 0) + 1;
    }
    console.log("\nStatus as of today:", statuses);

    const onToday = events.filter((e) => isOnDay(e, today));
    const { main, background } = splitBackground(onToday);
    const cards = groupHolidays(main);
    console.log(`\nHappening now: ${main.length} (+${background.length} in background) → ${cards.length} cards`);
    for (const c of cards.filter((c) => c.kind === "holiday_group")) {
      if (c.kind === "holiday_group") console.log(`  Holiday · ${c.allCampuses ? "all" : c.universityIds.length} campuses`);
    }
    console.log("  background:", background.map((e) => e.title).join(", ") || "none");

    const month = monthRange(horizon.months[0]);
    const health = planningHealth(batches, events, month);
    console.log(`\n${horizon.months[0]} planning (by worst batch):`, summariseUniversities(health), `· fully planned: ${fullyPlannedUniversities(health).size}`);

    const donut = categoryBreakdown(events, month.start, month.end);
    console.log(`\nWhat ${horizon.months[0]} is made of: ${donut.total} ·`, donut.items.map((i) => `${i.category} ${i.count} (${i.percent}%)`).join(" · "));

    const counts = dayCounts(events, month.start, month.end);
    const ratios = busyRatios(counts);
    const busiest = [...counts].sort((a, b) => b[1] - a[1])[0];
    console.log(`\nBusiest day: ${busiest[0]} with ${busiest[1]} activities`);
    console.log("First week:", [...counts].slice(0, 7).map(([d, n]) => `${d.slice(8)}:${n} ${"▇".repeat(Math.round((ratios.get(d) ?? 0) * 8))}`).join("  "));
    console.log(`\nAll rules over ${events.length} events took ${Math.round(performance.now() - t1)} ms`);
  } finally {
    await db.$client.end();
  }
} // prettier-ignore

void main();
