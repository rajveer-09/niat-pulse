// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Heads-up notes (Today's "Heads-up", the Month rail): the edit form's data, validated the same way
 * in the browser and on the server. Dates are optional; a note gets them once they're known, and
 * then shows in its weeks on the Month view.
 */
import { z } from "zod";

import { isDateStr } from "@/domain/dates";

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters.`);
const optionalDate = z
  .string()
  .refine((s) => s === "" || isDateStr(s), "Choose a date.")
  .transform((s) => (s === "" ? null : s));

export const noteInputSchema = z
  .object({
    id: z.string().uuid(),
    title: text(200).min(1, "Give it a name."),
    whenText: text(200).min(1, "Say when, even roughly (e.g. “2nd week of Nov”)."),
    audience: text(200).transform((s) => s || null),
    detail: text(1000).transform((s) => s || null),
    startDate: optionalDate,
    endDate: optionalDate,
  })
  .transform((n) => ({ ...n, endDate: n.startDate ? (n.endDate ?? n.startDate) : null }))
  .refine((n) => !n.startDate || !n.endDate || n.startDate <= n.endDate, {
    message: "The end date can't be before the start date.",
    path: ["endDate"],
  });

export type NoteInput = z.input<typeof noteInputSchema>;
export type NoteFields = z.output<typeof noteInputSchema>;
