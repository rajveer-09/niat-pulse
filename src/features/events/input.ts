// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §8 Add / edit event: the form's data, validated the same way in the browser and on the server.
 */
import { z } from "zod";

import { isDateStr } from "@/domain/dates";
import type { DatePrecision, DateStr } from "@/domain/types";
import { weekRange } from "@/domain/weekText";

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters.`);
const date = z.string().refine(isDateStr, "Choose a date.");

export const whenSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("exact"), start: date, end: date }).refine((w) => w.start <= w.end, {
    message: "The end date can't be before the start date.",
    path: ["end"],
  }),
  z.object({
    kind: z.literal("week"),
    month: z.string().regex(/^\d{4}-\d{2}$/, "Choose a month."),
    week: z.number().int().min(1).max(5),
  }),
  z.object({ kind: z.literal("none") }),
]);

export const eventInputSchema = z
  .object({
    /** Set when editing one existing event. */
    id: z.string().uuid().optional(),
    allCampuses: z.boolean().default(false),
    universitySlugs: z.array(z.string().min(1)).default([]),
    /** Empty = every batch the university has (e.g. holidays). One event is created per batch (§8). */
    batches: z.array(z.number().int().min(2000).max(2100)).default([]),
    title: text(1000).min(1, "Give the event a name."),
    category: z.enum(["academic", "cocurricular", "extracurricular", "holiday"]),
    isExternal: z.boolean().default(false),
    when: whenSchema,
    mode: z.enum(["campus", "online"]).default("campus"),
    audience: z.enum(["all", "selected"]).default("all"),
    audienceNote: text(1000).optional(),
    notes: text(1000).optional(),
    /** Editing the dates of an event that has started: record it as Rescheduled (§8). */
    isReschedule: z.boolean().default(false),
  })
  .refine((v) => v.allCampuses || v.universitySlugs.length > 0, {
    message: "Choose a university.",
    path: ["universitySlugs"],
  });

export type EventInput = z.input<typeof eventInputSchema>;
export type ValidEventInput = z.output<typeof eventInputSchema>;

/** The stored dates and precision for the "When" choice. */
export function resolveWhen(when: ValidEventInput["when"]): {
  startDate: DateStr | null;
  endDate: DateStr | null;
  datePrecision: DatePrecision;
} {
  if (when.kind === "exact")
    return { startDate: when.start, endDate: when.end, datePrecision: "day" };
  if (when.kind === "week") {
    const [y, m] = when.month.split("-").map(Number);
    const r = weekRange(y, m, when.week);
    if (!r) throw new Error("That week doesn't exist in this month.");
    return { startDate: r.start, endDate: r.end, datePrecision: "week" };
  }
  return { startDate: null, endDate: null, datePrecision: "none" };
}

export function scopeFor(input: Pick<ValidEventInput, "allCampuses" | "universitySlugs">) {
  if (input.allCampuses) return "all" as const;
  return input.universitySlugs.length > 1 ? ("several" as const) : ("one" as const);
}

/** §9.2 "Why?" options, in the order shown. */
export const DIDNT_HAPPEN_REASONS = [
  { value: "rescheduled", label: "Rescheduled" },
  { value: "cancelled", label: "Cancelled" },
  { value: "faculty_unavailable", label: "Faculty not available" },
  { value: "students_unavailable", label: "Students not available (exams / leave)" },
  { value: "university_holiday", label: "University holiday" },
  { value: "venue_issue", label: "Lab or venue issue" },
  { value: "other", label: "Other" },
] as const;

export type DidntHappenReason = (typeof DIDNT_HAPPEN_REASONS)[number]["value"];

export const REASON_LABEL: Record<string, string> = Object.fromEntries(
  DIDNT_HAPPEN_REASONS.map((r) => [r.value, r.label]),
);

export const didntHappenSchema = z
  .object({
    eventId: z.string().uuid(),
    reason: z.enum(
      DIDNT_HAPPEN_REASONS.map((r) => r.value) as [DidntHappenReason, ...DidntHappenReason[]],
    ),
    remark: text(1000).min(1, "Write what happened."),
    newStart: date.optional(),
    newEnd: date.optional(),
  })
  .refine((v) => v.reason !== "rescheduled" || (v.newStart && v.newEnd), {
    message: "Choose the new dates.",
    path: ["newStart"],
  })
  .refine((v) => !v.newStart || !v.newEnd || v.newStart <= v.newEnd, {
    message: "The end date can't be before the start date.",
    path: ["newEnd"],
  });

export type DidntHappenInput = z.input<typeof didntHappenSchema>;
