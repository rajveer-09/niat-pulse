// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Fake development data: 42 demo universities and ~2,500 events over the planning horizon, shaped
 * to exercise every rule (planned / partly / not planned batches, 1-batch universities, grouped
 * holidays, background items, tentative and undated items, done / didn't happen / unconfirmed /
 * rescheduled events, clashes). Deterministic: the same seed gives the same data.
 *
 * Everything is marked (universities.is_demo, events.source = 'demo') and removed by `--reset`.
 * Refuses to run once real (non-demo) universities exist.
 */
import { eq, inArray, sql } from "drizzle-orm";

import { addDays, diffDays, durationDays, isoWeekday, monthRange } from "@/domain/dates";
import { planningHorizon } from "@/domain/horizon";
import { normaliseName, slugify } from "@/domain/text";
import type { Category, DatePrecision, RecordedStatus } from "@/domain/types";
import { weekRange } from "@/domain/weekText";
import type { Db } from "@/server/db/client";
import {
  auditLog,
  eventUniversities,
  events,
  notes,
  remarks,
  universities,
  universityAliases,
  universityBatches,
} from "@/server/db/schema";

// Names marked illustrative in the spec, then clearly fake ones.
const SPEC_NAMES = ["Annamacharya", "Aurora", "NIU", "SNS", "Chalapathi", "Alard", "ADYPU", "Crescent", "Geeta University"]; // prettier-ignore
const DEMO_NAMES = [
  ...SPEC_NAMES,
  ...Array.from({ length: 33 }, (_, i) => `Demo Campus ${i + 10}`),
];
const CITIES = [["Hyderabad", "Telangana"], ["Pune", "Maharashtra"], ["Chennai", "Tamil Nadu"], ["Bengaluru", "Karnataka"], ["Tirupati", "Andhra Pradesh"], ["Coimbatore", "Tamil Nadu"], ["Panipat", "Haryana"], ["Noida", "Uttar Pradesh"]] as const; // prettier-ignore

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    chance: (p: number) => next() < p,
    pick: <T>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)],
  };
}

interface DemoEvent {
  universityIds: string[];
  batch: number | null;
  title: string;
  category: Category;
  isExternal?: boolean;
  startDate: string | null;
  endDate: string | null;
  datePrecision: DatePrecision;
  mode?: "campus" | "online";
  recordedStatus?: RecordedStatus | null;
  remark?: { text: string; reason: "rescheduled" | "cancelled" | "faculty_unavailable" | "students_unavailable" | "venue_issue" | "other" }; // prettier-ignore
  rescheduleTo?: { startDate: string; endDate: string };
}

const MISSED_REASONS = [
  { reason: "faculty_unavailable", text: "Faculty unavailable that week" },
  { reason: "students_unavailable", text: "Students on exam leave" },
  { reason: "venue_issue", text: "Lab under maintenance" },
  { reason: "cancelled", text: "Cancelled by the university" },
] as const;

export async function resetDemo(db: Db) {
  return db.transaction(async (tx) => {
    const demoEvents = await tx
      .select({ id: events.id })
      .from(events)
      .where(eq(events.source, "demo"));
    const ids = demoEvents.map((e) => e.id);
    // Remarks on demo events are the one kind that may be deleted (migration 0004).
    for (let i = 0; i < ids.length; i += 1000) {
      const part = ids.slice(i, i + 1000);
      await tx.update(notes).set({ linkedEventId: null }).where(inArray(notes.linkedEventId, part));
      await tx.delete(remarks).where(inArray(remarks.eventId, part));
    }
    // Clear self-references first, then delete (event_universities cascade).
    await tx.update(events).set({ rescheduledToId: null }).where(eq(events.source, "demo"));
    await tx.delete(events).where(eq(events.source, "demo"));
    const removed = await tx
      .delete(universities)
      .where(
        sql`${universities.isDemo} and not exists (select 1 from ${eventUniversities} where ${eventUniversities.universityId} = ${universities.id})`,
      )
      .returning({ id: universities.id });
    await tx.insert(auditLog).values({ action: "seed.demo_reset", objectType: "system", after: { events: ids.length, universities: removed.length } }); // prettier-ignore
    return { removedEvents: ids.length, removedUniversities: removed.length };
  });
}

export async function seedDemo(db: Db, now = new Date(), seed = 42) {
  const [{ real }] = await db
    .select({ real: sql<number>`count(*)::int` })
    .from(universities)
    .where(eq(universities.isDemo, false));
  if (real > 0)
    throw new Error("Real universities exist. Demo data is only for an empty database.");
  const [{ existing }] = await db
    .select({ existing: sql<number>`count(*)::int` })
    .from(events)
    .where(eq(events.source, "demo"));
  if (existing > 0) throw new Error("Demo data already exists. Run with --reset first.");

  const r = rng(seed);
  const horizon = planningHorizon(now);
  const today = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);

  return db.transaction(async (tx) => {
    // ---- Universities and batches ----
    const created = await tx
      .insert(universities)
      .values(
        DEMO_NAMES.map((name, i) => ({
          name,
          slug: slugify(name),
          city: CITIES[i % CITIES.length][0],
          state: CITIES[i % CITIES.length][1],
          workingDays: i % 7 === 0 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6],
          isDemo: true,
        })),
      )
      .returning({ id: universities.id, name: universities.name });
    await tx
      .insert(universityAliases)
      .values([
        ...created.map((u) => ({ universityId: u.id, alias: normaliseName(u.name) })),
        { universityId: created[8].id, alias: "geeta" },
      ]);

    // Batches: everyone has 2026 except 4 universities that only have 2025; ~75% have 2025;
    // a few have 2023 (§7.5 batch rule cases).
    const batchesOf = new Map<string, number[]>();
    created.forEach((u, i) => {
      const b: number[] = [];
      if (i % 11 !== 3) b.push(2026);
      if (i % 4 !== 1 || i % 11 === 3) b.push(2025);
      if (i % 13 === 5) b.push(2023);
      batchesOf.set(u.id, b);
    });
    await tx
      .insert(universityBatches)
      .values(
        [...batchesOf].flatMap(([universityId, bs]) =>
          bs.map((batch) => ({ universityId, batch })),
        ),
      );

    // ---- Events ----
    const list: DemoEvent[] = [];
    const add = (e: DemoEvent) => list.push(e);
    const months = horizon.months;
    const firstMonth = monthRange(months[0]);

    // Shared holidays so several campuses have a holiday on one day (grouped card, §6.8).
    const holidayDays = [
      { title: "Diwali holiday", date: firstMonth.start.slice(0, 8) + "09", share: 0.6 },
      { title: "Kanakadasa Jayanti", date: firstMonth.start.slice(0, 8) + "27", share: 0.15 },
      { title: "New Year holiday", date: monthRange(months[2]).start, share: 0.5 },
      { title: "Sankranti holidays", date: monthRange(months[2]).start.slice(0, 8) + "14", share: 0.35, days: 3 },
    ]; // prettier-ignore

    const uniBatches = [...batchesOf].flatMap(([u, bs]) => bs.map((b) => [u, b] as const));
    // Planning-health cases for the first month: some batches empty (red), some academics only (amber).
    const notPlanned = new Set(
      uniBatches.filter((_, i) => i % 19 === 4).map(([u, b]) => `${u}:${b}`),
    );
    const academicsOnly = new Set(
      uniBatches.filter((_, i) => i % 11 === 7).map(([u, b]) => `${u}:${b}`),
    );

    for (const u of created) {
      for (const h of holidayDays) {
        if (!r.chance(h.share)) continue;
        add({ universityIds: [u.id], batch: null, title: h.title, category: "holiday", startDate: h.date, endDate: addDays(h.date, (h.days ?? 1) - 1), datePrecision: "day" }); // prettier-ignore
      }
    }

    for (const [uid, batch] of uniBatches) {
      const key = `${uid}:${batch}`;
      for (const [mi, month] of months.entries()) {
        const { start, end } = monthRange(month);
        const skipAll = mi === 0 && notPlanned.has(key);
        const skipActivities = mi === 0 && academicsOnly.has(key);
        if (skipAll) continue;
        const day = (d: number) => addDays(start, Math.min(d, diffDays(start, end)));

        // Academics
        for (let w = 0; w < 4; w++) {
          const s = day(w * 7 + r.int(0, 2));
          add({ universityIds: [uid], batch, title: "University classes", category: "academic", startDate: s, endDate: addDays(s, r.int(3, 5)), datePrecision: "day" }); // prettier-ignore
        }
        const midStart = day(r.int(8, 16));
        add({ universityIds: [uid], batch, title: mi % 2 === 0 ? "MID 1 Exams" : "MID 2 Exams", category: "academic", startDate: midStart, endDate: addDays(midStart, r.int(3, 5)), datePrecision: "day" }); // prettier-ignore
        for (const d of [r.int(2, 6), r.int(18, 24)]) {
          add({ universityIds: [uid], batch, title: `Unit test ${d < 10 ? 1 : 2}`, category: "academic", startDate: day(d), endDate: day(d + r.int(0, 1)), datePrecision: "day" }); // prettier-ignore
        }
        for (let w = 0; w < 4; w++) {
          add({ universityIds: [uid], batch, title: "Module quiz", category: "academic", startDate: day(w * 7 + 4), endDate: day(w * 7 + 4), datePrecision: "day" }); // prettier-ignore
        }
        if (r.chance(0.5)) {
          const s = day(r.int(20, 25));
          add({ universityIds: [uid], batch, title: "Model practicals", category: "academic", startDate: s, endDate: addDays(s, 3), datePrecision: "day" }); // prettier-ignore
        }
        if (skipActivities) continue;

        // Activities
        for (let w = 0; w < 4; w++) {
          if (r.chance(0.8)) add({ universityIds: [uid], batch, title: "Grit", category: "cocurricular", startDate: day(w * 7 + 2), endDate: day(w * 7 + 2), datePrecision: "day" }); // prettier-ignore
        }
        if (r.chance(0.4)) add({ universityIds: [uid], batch, title: "Trilight assessment", category: "cocurricular", startDate: day(r.int(10, 20)), endDate: null, datePrecision: "day" }); // prettier-ignore
        if (r.chance(0.3)) add({ universityIds: [uid], batch, title: "SK-2", category: "cocurricular", startDate: day(r.int(5, 25)), endDate: null, datePrecision: "day" }); // prettier-ignore
        const club = r.next();
        if (club < 0.55) add({ universityIds: [uid], batch, title: "Club activity", category: "extracurricular", startDate: day(r.int(1, 27)), endDate: null, datePrecision: "day" }); // prettier-ignore
        else if (club < 0.75) add({ universityIds: [uid], batch, title: "Club activity", category: "extracurricular", startDate: null, endDate: null, datePrecision: "none" }); // prettier-ignore
        if (r.chance(0.25)) add({ universityIds: [uid], batch, title: r.pick(["Sports meet", "Cultural fest", "Diwali celebrations"]), category: "extracurricular", startDate: day(r.int(3, 26)), endDate: null, datePrecision: "day" }); // prettier-ignore
        if (r.chance(0.15)) {
          const wk = weekRange(Number(month.slice(0, 4)), Number(month.slice(5)), r.int(2, 4))!;
          add({ universityIds: [uid], batch, title: "Hackathon", category: "cocurricular", startDate: wk.start, endDate: wk.end, datePrecision: "week" }); // prettier-ignore
        }
      }
    }

    // Fill in end dates, then record statuses for events that ended before today.
    for (const e of list) {
      if (e.startDate && !e.endDate) e.endDate = e.startDate;
      if (e.datePrecision !== "day" || !e.endDate || e.endDate >= today || e.category === "holiday")
        continue;
      const roll = r.next();
      if (roll < 0.72) e.recordedStatus = "done";
      else if (roll < 0.8) {
        const m = r.pick(MISSED_REASONS);
        e.recordedStatus = "didnt_happen";
        e.remark = { text: m.text, reason: m.reason };
      } else if (roll < 0.83) {
        const len = durationDays(e.startDate!, e.endDate);
        let s = addDays(today, r.int(3, 9));
        if (isoWeekday(s) === 7) s = addDays(s, 1);
        e.recordedStatus = "rescheduled";
        e.remark = { text: "Moving to next week", reason: "rescheduled" };
        e.rescheduleTo = { startDate: s, endDate: addDays(s, len - 1) };
      }
      // else: left unconfirmed → Awaiting confirmation
    }

    // Insert in chunks
    let inserted = 0;
    for (let i = 0; i < list.length; i += 400) {
      const part = list.slice(i, i + 400);
      const rows = await tx
        .insert(events)
        .values(
          part.map((e) => ({
            scope: "one" as const,
            batch: e.batch,
            title: e.title,
            category: e.category,
            isExternal: e.isExternal ?? false,
            startDate: e.startDate,
            endDate: e.endDate,
            datePrecision: e.datePrecision,
            mode: e.mode ?? "campus",
            recordedStatus: e.recordedStatus ?? null,
            source: "demo" as const,
          })),
        )
        .returning({ id: events.id });
      await tx
        .insert(eventUniversities)
        .values(
          rows.map((row, j) => ({ eventId: row.id, universityId: part[j].universityIds[0] })),
        );
      const rem = rows.flatMap((row, j) => (part[j].remark ? [{ eventId: row.id, text: part[j].remark!.text, reason: part[j].remark!.reason }] : [])); // prettier-ignore
      if (rem.length) await tx.insert(remarks).values(rem);

      // Rescheduled → a new linked event (§9.1)
      for (const [j, row] of rows.entries()) {
        const e = part[j];
        if (!e.rescheduleTo) continue;
        const [next] = await tx
          .insert(events)
          .values({
            scope: "one",
            batch: e.batch,
            title: e.title,
            category: e.category,
            startDate: e.rescheduleTo.startDate,
            endDate: e.rescheduleTo.endDate,
            source: "demo",
          }) // prettier-ignore
          .returning({ id: events.id });
        await tx
          .insert(eventUniversities)
          .values({ eventId: next.id, universityId: e.universityIds[0] });
        await tx.update(events).set({ rescheduledToId: next.id }).where(eq(events.id, row.id));
        inserted++;
      }
      inserted += rows.length;
    }

    await tx.insert(auditLog).values({ action: "seed.demo", objectType: "system", after: { universities: created.length, events: inserted, seed } }); // prettier-ignore
    return { universities: created.length, universityBatches: uniBatches.length, events: inserted };
  });
}
