// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { plural } from "@/domain/format";
import type { CampusAttention } from "@/features/calendar/attention";
import { useCalendar, useFilters } from "@/features/calendar/context";

/** What makes up a campus's open items, in words (tooltip and table). */
function breakdown(r: CampusAttention): string {
  return [
    r.didntHappen && `${r.didntHappen} didn't happen`,
    r.toConfirm && `${r.toConfirm} to confirm`,
    r.notPlanned && plural(r.notPlanned, "batch not planned", "batches not planned"),
    r.datesNotFixed && `${r.datesNotFixed} dates not fixed`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Needs attention chart (client, 11 Nov 2026): the campuses with the most open items, one bar
 * each. One series, so one colour; the number sits at the end of each bar, the breakdown shows on
 * hover or focus, and a table carries the same numbers. Clicking a campus filters to it.
 */
export function AttentionChart({ rows }: { rows: CampusAttention[] }) {
  const { universityName } = useCalendar();
  const { setFilters } = useFilters();
  if (rows.length < 2) return null;
  const max = Math.max(...rows.map((r) => r.total));
  return (
    <section
      aria-labelledby="attention-chart"
      className="rounded-[20px] border bg-surface p-4 shadow-rest sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="attention-chart" className="font-heading text-card-title font-bold">
          Campuses with the most open items
        </h2>
        <p className="text-small text-ink-3">Click a campus to see only its items</p>
      </div>
      <ul className="flex flex-col gap-1">
        {rows.map((r) => (
          <li key={r.slug} className="group relative">
            <button
              type="button"
              onClick={() => setFilters({ uni: r.slug })}
              aria-label={`${universityName(r.slug)}: ${plural(r.total, "open item")} (${breakdown(r)}). Show only this campus`}
              className="grid w-full grid-cols-[minmax(6rem,11rem)_1fr] items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-overlay/[.05] focus-visible:bg-overlay/[.05]"
            >
              <span className="truncate text-small font-medium text-ink">
                {universityName(r.slug)}
              </span>
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="h-2.5 rounded-r-[4px] bg-[#E11D48] transition-[filter] group-hover:brightness-110"
                  style={{ width: `${Math.max(2, (r.total / max) * 100)}%` }}
                />
                <span className="shrink-0 text-small font-semibold text-ink tabular-nums">
                  {r.total}
                </span>
              </span>
            </button>
            {/* The breakdown on hover or keyboard focus */}
            <span
              role="tooltip"
              className="pointer-events-none absolute top-full left-[min(12rem,40%)] z-20 mt-1 hidden rounded-lg border bg-surface-2 px-3 py-2 text-small whitespace-nowrap text-ink shadow-rest group-focus-within:block group-hover:block"
            >
              <b className="font-semibold">{universityName(r.slug)}</b> · {breakdown(r)}
            </span>
          </li>
        ))}
      </ul>
      <details className="mt-3 text-small">
        <summary className="cursor-pointer text-ink-2 hover:text-ink">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-ink-3">
            <tr>
              <th className="py-1 font-medium">Campus</th>
              <th className="py-1 font-medium">Didn&apos;t happen</th>
              <th className="py-1 font-medium">To confirm</th>
              <th className="py-1 font-medium">Not planned</th>
              <th className="py-1 font-medium">Dates not fixed</th>
              <th className="py-1 font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug} className="border-t border-overlay/[.06]">
                <td className="py-1">{universityName(r.slug)}</td>
                <td className="py-1">{r.didntHappen}</td>
                <td className="py-1">{r.toConfirm}</td>
                <td className="py-1">{r.notPlanned}</td>
                <td className="py-1">{r.datesNotFixed}</td>
                <td className="py-1 font-semibold">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
