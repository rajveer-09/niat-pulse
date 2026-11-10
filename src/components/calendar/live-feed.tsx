// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { durationDays, diffDays } from "@/domain/dates";
import { useCalendar, useOpenEvent } from "@/features/calendar/context";
import { placeLabel } from "@/features/calendar/selectors";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { CATEGORY_BG } from "./primitives";

const VISIBLE = 4;

/**
 * Today's hero panel: what is running right now. Still: the
 * first four, then how many more, instead of a rotating list.
 */
export function LiveFeed({ events }: { events: PublicEvent[] }) {
  const { today, universityName } = useCalendar();
  const [, openEvent] = useOpenEvent();
  const n = events.length;
  if (n === 0) return null;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-small font-bold tracking-[0.12em] text-ink-2 uppercase">On now</span>
        <span className="text-small text-ink-3 tabular-nums">
          {n} {n === 1 ? "event" : "events"}
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        {events.slice(0, VISIBLE).map((e) => {
          const start = e.startDate ?? today;
          const total = e.endDate ? durationDays(start, e.endDate) : 1;
          const day = Math.min(total, diffDays(start, today) + 1);
          const place = placeLabel(e, universityName, 1);
          return (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => void openEvent(e.id)}
                className="flex h-15 w-full items-center gap-3 rounded-2xl border border-overlay/[.06] bg-overlay/[.035] px-3.5 text-left transition-colors hover:bg-overlay/[.07]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#FFE4E6] font-display text-[0.75rem] font-black text-[#9F1239] dark:bg-[#F4EEEF] dark:text-[#7F1018]">
                  {place.slice(0, 2).toUpperCase()}
                </span>
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className={cn("size-2 shrink-0 rounded-full", CATEGORY_BG[e.category])}
                    />
                    <b className="truncate text-body font-semibold text-ink">{e.title}</b>
                  </span>
                  <span className="truncate text-small text-ink-3">
                    {place}
                    {total > 1 && ` · Day ${day} of ${total}`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {n > VISIBLE && <li className="px-1 text-small text-ink-3">+{n - VISIBLE} more on now</li>}
      </ul>
    </div>
  );
}
