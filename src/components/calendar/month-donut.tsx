// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useState } from "react";

import { activityMix } from "@/domain/counts";
import { CATEGORY_LABELS, type DateStr } from "@/domain/types";
import { useCalendar, useFilteredEvents, useFilters } from "@/features/calendar/context";
import { cn } from "@/lib/utils";

import { SectionTitle } from "./primitives";

/** Validated for colour-blind readers in both themes (globals.css --chart-*). */
const FILL = {
  academic: "var(--chart-academic)",
  cocurricular: "var(--chart-cocurricular)",
  extracurricular: "var(--chart-extracurricular)",
  holiday: "var(--chart-holiday)",
} as const;

type Kind = keyof typeof FILL;

const R = 15.5; // ring radius in a 36×36 box
const C = 2 * Math.PI * R;
const GAP = 0.9; // surface gap between slices, in ring units

/**
 * Month view pie: this month by kind, holidays included. Follows the
 * University and Batch filters but not Activity, so it always shows the whole mix. Hover or focus
 * a slice or a legend row to read it in the middle; click a row to show only that kind on the
 * calendar.
 */
export function MonthDonut({
  start,
  end,
  monthName,
}: {
  start: DateStr;
  end: DateStr;
  monthName: string;
}) {
  const events = useFilteredEvents({ ignoreType: true });
  const { data } = useCalendar();
  const sundaysOff = data.sundaysOff;
  const { filters, setFilters } = useFilters();
  const [hover, setHover] = useState<Kind | null>(null);
  const { total, items } = activityMix(events, start, end);
  const shown = items.filter((i) => i.count > 0);
  const focus = items.find((i) => i.category === hover) ?? null;
  const toggle = (k: Kind) => setFilters({ type: filters.type === k ? null : k });

  // Each slice starts where the ones before it end
  const slices = shown.map((i, n) => ({
    ...i,
    len: (i.count / total) * C,
    offset: (shown.slice(0, n).reduce((a, b) => a + b.count, 0) / total) * C,
  }));

  return (
    <section aria-labelledby="mix-title" className="flex flex-col gap-2">
      <SectionTitle>
        <span id="mix-title">What {monthName} is made of</span>
      </SectionTitle>
      <div className="border-hairline rounded-[16px] border bg-surface p-4 dark:border-overlay/[.07]">
        {total === 0 ? (
          <p className="text-ink-2">Nothing on the calendar this month.</p>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="relative size-36 shrink-0">
              <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden>
                {slices.map((s) => (
                  <circle
                    key={s.category}
                    cx="18"
                    cy="18"
                    r={R}
                    fill="none"
                    stroke={FILL[s.category]}
                    strokeWidth={hover === s.category ? 5 : 4}
                    strokeDasharray={`${Math.max(s.len - (shown.length > 1 ? GAP : 0), 0.01)} ${C}`}
                    strokeDashoffset={-s.offset}
                    opacity={
                      (hover && hover !== s.category) ||
                      (filters.type && filters.type !== s.category && !hover)
                        ? 0.35
                        : 1
                    }
                    className="cursor-pointer transition-[stroke-width,opacity] duration-150"
                    onPointerEnter={() => setHover(s.category)}
                    onPointerLeave={() => setHover(null)}
                    onClick={() => toggle(s.category)}
                  />
                ))}
              </svg>
              <div
                aria-live="polite"
                className="pointer-events-none absolute inset-0 grid place-items-center text-center"
              >
                {focus ? (
                  <span>
                    <span className="block font-heading text-[1.375rem] leading-none font-black tabular-nums">
                      {focus.percent}%
                    </span>
                    <span className="mt-0.5 block text-[0.6875rem] leading-tight text-ink-2">
                      {focus.count} {CATEGORY_LABELS[focus.category].toLowerCase()}
                    </span>
                  </span>
                ) : (
                  <span>
                    <span className="block font-heading text-[1.375rem] leading-none font-black tabular-nums">
                      {total}
                    </span>
                    <span className="mt-0.5 block text-[0.6875rem] text-ink-3">
                      On the calendar
                    </span>
                  </span>
                )}
              </div>
            </div>
            {/* The legend is the table view: name, count and share, in ink; the swatch carries
                the colour */}
            <ul className="flex w-full flex-col gap-0.5">
              {items.map((i) => (
                <li key={i.category}>
                  <button
                    type="button"
                    onClick={() => toggle(i.category)}
                    onPointerEnter={() => setHover(i.category)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(i.category)}
                    onBlur={() => setHover(null)}
                    aria-pressed={filters.type === i.category}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-small transition-colors hover:bg-overlay/[.05]",
                      filters.type === i.category && "bg-overlay/[.07]",
                    )}
                  >
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: FILL[i.category] }}
                    />
                    <span className="min-w-0 flex-1 truncate text-ink">
                      {CATEGORY_LABELS[i.category]}
                    </span>
                    <span className="text-ink-2 tabular-nums">{i.count}</span>
                    <span className="w-9 text-right text-ink-3 tabular-nums">{i.percent}%</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-3 border-t border-overlay/[.07] pt-2.5 text-small text-ink-3">
          Click a kind to show only that on the calendar.
          {sundaysOff && " Sundays are holidays as well (set by an admin)."}
        </p>
      </div>
    </section>
  );
}
