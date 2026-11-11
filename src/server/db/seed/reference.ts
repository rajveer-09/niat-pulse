// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Reference data: real, safe to re-run (inserts only what's missing).
 * - §10 heads-up notes (client data) and the all-campus events they describe
 * - §15.5 category keywords
 * - default settings (§9.4, §12, §13.3)
 * - fixed-date national holidays in the horizon. Movable festival dates (Diwali, Sankranti…) differ
 *   by year and region, so they come from each university's holiday list, not from here.
 */
import { randomBytes } from "node:crypto";

import { and, eq, isNull } from "drizzle-orm";

import { DEFAULT_CATEGORY_KEYWORDS } from "@/domain/category";
import type { Db } from "@/server/db/client";
import { auditLog, categoryKeywords, events, notes, settings } from "@/server/db/schema";

export const DEFAULT_SETTINGS: Record<string, unknown> = {
  horizon_months: 3,
  week_start: "monday",
  quiet_hours: { startHour: 20, endHour: 8 },
  message_limits: { perSenderPerDay: 50, perRecipientPerDay: 10, maxBulkRecipients: 100 },
  notification_rules: {
    didnt_happen: { enabled: true, channels: ["email", "whatsapp", "in_app"] },
    reminder_unconfirmed: { enabled: true, afterWorkingDays: 1, channels: ["whatsapp", "in_app"] },
    escalation_unconfirmed: { enabled: true, afterWorkingDays: 2, channels: ["email", "in_app"] },
    unplanned_next_month: { enabled: true, dayOfMonth: 25, channels: ["email", "whatsapp"] },
    dates_not_fixed_lookahead: { enabled: true, daysBefore: 14, channels: ["email"] },
    weekly_digest: { enabled: true, weekday: 1, hour: 8, channels: ["email"] },
  },
  public_view: { enabled: true },
  // A long, hard-to-guess token for the public link (§13.1). Rotated from the admin panel.
  public_link_token: null, // filled at seed time
  attention_tab_label: "Needs attention", // client to confirm vs "Not updated" (§5.1)
};

/** §10 heads-up notes, in the client's order. */
const HEADS_UP_NOTES = [
  { title: "NIDAR", type: "External event", category: "cocurricular", isExternal: true, whenText: "January · dates not fixed", startDate: "2027-01-01", endDate: "2027-01-31", audience: null, detail: null },
  { title: "SIH (Smart India Hackathon)", type: "External event", category: "cocurricular", isExternal: true, whenText: "Dates not fixed", startDate: null, endDate: null, audience: null, detail: null },
  { title: "Trilight", type: "Co-curricular", category: "cocurricular", isExternal: false, whenText: "Central dates not fixed", startDate: null, endDate: null, audience: "All campuses", detail: null },
  { title: "Club activities", type: "Extracurricular", category: "extracurricular", isExternal: false, whenText: "Every month · dates not fixed", startDate: null, endDate: null, audience: "All campuses", detail: null },
  { title: "GSoC & Open Source Training 2026, Batch 3", type: "Online training", category: "cocurricular", isExternal: false, whenText: "2nd week of Nov", startDate: "2026-11-08", endDate: "2026-11-14", audience: "Selected students only", detail: "Python & JavaScript" },
  { title: "GSoC & Open Source Training, 2025 batch", type: "Online 1:1 training", category: "cocurricular", isExternal: false, whenText: "Daily through Nov–Dec", startDate: "2026-11-02", endDate: "2026-12-31", audience: "All campuses · about 10 students per class", detail: "In the student's slot" },
  { title: "External Hackathon Training", type: "Online training", category: "cocurricular", isExternal: false, whenText: "2nd week of Nov", startDate: "2026-11-08", endDate: "2026-11-14", audience: "Students who applied to external hackathons", detail: null },
  { title: "SPI Awareness Announcement", type: "Classroom announcement", category: "cocurricular", isExternal: false, whenText: "Nov 3rd week or Dec 1st week", startDate: null, endDate: null, audience: "All universities", detail: "After attendance, module quiz and skill-assessment issues are sorted" },
] as const; // prettier-ignore

/**
 * All-campus events the notes describe. Only §10 item 6 (the §15.2 example): items 5 and 7 are
 * week-level trainings for selected students, shown as heads-up notes and dashed bands, not as
 * events (as events they would count toward every batch's planning health, §14.2).
 */
const ALL_CAMPUS_EVENTS = [
  { title: "GSoC & Open Source training", batch: 2025, startDate: "2026-11-02", endDate: "2026-12-31", datePrecision: "day", audience: "selected", audienceNote: "1:1, about 10 students per class, in the student's slot", note: "GSoC & Open Source Training, 2025 batch" },
] as const; // prettier-ignore

/** Fixed-date national holidays (gazetted) in Nov 2026 – Jan 2027. */
const NATIONAL_HOLIDAYS = [
  { title: "Christmas", date: "2026-12-25" },
  { title: "Republic Day", date: "2027-01-26" },
];

export async function seedReference(db: Db) {
  const report: string[] = [];

  // Category keywords
  const kw = await db
    .insert(categoryKeywords)
    .values(DEFAULT_CATEGORY_KEYWORDS.map((k) => ({ ...k, source: "seed" as const })))
    .onConflictDoNothing()
    .returning({ id: categoryKeywords.id });
  report.push(`category keywords: ${kw.length} added`);

  // Settings
  const settingRows = Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({
    key,
    value: key === "public_link_token" ? randomBytes(24).toString("base64url") : value,
  }));
  const st = await db
    .insert(settings)
    .values(settingRows)
    .onConflictDoNothing()
    .returning({ key: settings.key });
  report.push(`settings: ${st.length} added`);

  // All-campus events, then notes linked to them
  const linked = new Map<string, string>();
  let eventsAdded = 0;
  for (const e of ALL_CAMPUS_EVENTS) {
    const [existing] = await db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.title, e.title), eq(events.scope, "all"), isNull(events.deletedAt)));
    if (existing) {
      linked.set(e.note, existing.id);
      continue;
    }
    const [row] = await db
      .insert(events)
      .values({
        scope: "all",
        batch: e.batch,
        title: e.title,
        category: "cocurricular",
        startDate: e.startDate,
        endDate: e.endDate,
        datePrecision: e.datePrecision,
        mode: "online",
        audience: e.audience,
        audienceNote: e.audienceNote,
      })
      .returning({ id: events.id });
    linked.set(e.note, row.id);
    eventsAdded++;
  }
  for (const h of NATIONAL_HOLIDAYS) {
    const [existing] = await db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.title, h.title), eq(events.startDate, h.date), eq(events.scope, "all")));
    if (existing) continue;
    await db.insert(events).values({
      scope: "all",
      batch: null,
      title: h.title,
      category: "holiday",
      startDate: h.date,
      endDate: h.date,
    });
    eventsAdded++;
  }
  report.push(`all-campus events and national holidays: ${eventsAdded} added`);

  const existingNotes = new Set(
    (await db.select({ title: notes.title }).from(notes)).map((n) => n.title),
  );
  const newNotes = HEADS_UP_NOTES.map((n, i) => ({ ...n, sortOrder: i + 1, linkedEventId: linked.get(n.title) ?? null })).filter(
    (n) => !existingNotes.has(n.title),
  ); // prettier-ignore
  if (newNotes.length) await db.insert(notes).values(newNotes);
  report.push(`heads-up notes: ${newNotes.length} added`);

  if (kw.length || st.length || eventsAdded || newNotes.length) {
    await db
      .insert(auditLog)
      .values({ action: "seed.reference", objectType: "system", after: { report } });
  }
  return report;
}
