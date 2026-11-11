// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The rolling planning horizon (spec cover table: "Rolling 3 months"; plan decision #6):
 * the current month plus the next two, worked out in IST. Never hard-coded to Nov–Jan.
 *
 * Calendar dates are plain "YYYY-MM-DD" strings throughout the domain layer, so no Date object
 * ever drifts across a time-zone boundary.
 */

export const IST = "Asia/Kolkata";

const istDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar date in IST for an instant, as "YYYY-MM-DD". */
export function istDate(instant: Date): string {
  return istDateFormat.format(instant); // en-CA formats as YYYY-MM-DD
}

export interface Horizon {
  /** First day of the first month, "YYYY-MM-DD". */
  start: string;
  /** Last day of the last month, "YYYY-MM-DD". */
  end: string;
  /** Each month in the horizon, "YYYY-MM". */
  months: string[];
}

const pad = (n: number) => String(n).padStart(2, "0");

export function planningHorizon(now: Date, monthCount = 3): Horizon {
  if (!Number.isInteger(monthCount) || monthCount < 1) {
    throw new RangeError("monthCount must be a positive integer");
  }
  const [year, month] = istDate(now).split("-").map(Number);
  const months = Array.from({ length: monthCount }, (_, i) => {
    const index = month - 1 + i;
    return `${year + Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
  });
  const last = months[months.length - 1];
  const [lastYear, lastMonth] = last.split("-").map(Number);
  const lastDay = new Date(Date.UTC(lastYear, lastMonth, 0)).getUTCDate();
  return { start: `${months[0]}-01`, end: `${last}-${pad(lastDay)}`, months };
}

/** Whole months covering two dates ("YYYY-MM-DD"), e.g. for analytics over everything loaded. */
export function horizonBetween(first: string, last: string): Horizon {
  if (last < first) throw new RangeError("last must not be before first");
  const [y1, m1] = first.split("-").map(Number);
  const [y2, m2] = last.split("-").map(Number);
  const count = (y2 - y1) * 12 + (m2 - m1) + 1;
  return planningHorizon(new Date(Date.UTC(y1, m1 - 1, 15)), count);
}
