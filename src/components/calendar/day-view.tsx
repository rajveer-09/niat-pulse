// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { type ReactNode, useEffect, useState } from "react";

import { splitBackground } from "@/domain/background";
import { busyRatios, dayCounts } from "@/domain/counts";
import { addDays, isDateStr, monthRange } from "@/domain/dates";
import { formatGreetingDate, plural } from "@/domain/format";
import { groupHolidays } from "@/domain/grouping";
import { isSundayOff, SUNDAY_HOLIDAY } from "@/domain/sundays";
import { useCalendar, useFilteredEvents, useFilters } from "@/features/calendar/context";
import {
  dayLabel,
  dayStrip,
  eventsOnDay,
  groupEvents,
  type GroupBy,
  monthLabel,
  sortHappeningNow,
} from "@/features/calendar/selectors";
import { cn } from "@/lib/utils";
import { m, SPRING } from "@/components/motion";

import { CompactBanner, PageTop } from "./page-banner";
import { BackgroundStrip, CardGrid, DayCardView, EmptyState } from "./cards";

const GROUPS: { value: GroupBy; label: string }[] = [
  { value: "university", label: "University" },
  { value: "category", label: "Category" },
  { value: "batch", label: "Batch" },
];

/** §7.2 Day-wise: pick any day in the horizon and see everything on it. */
export function DayView() {
  const { today, data, universityName } = useCalendar();
  const { filters, clearFilters, active: filtersActive } = useFilters();
  const events = useFilteredEvents();
  const [dParam, setD] = useQueryState("d", parseAsString.withOptions({ history: "replace" }));
  const [groupBy, setGroupBy] = useQueryState(
    "group",
    parseAsStringLiteral(["university", "category", "batch"] as const).withDefault("university"),
  );

  const { start: hStart, end: hEnd } = data.horizon;
  const clamp = (d: string) => (d < hStart ? hStart : d > hEnd ? hEnd : d);
  const selected = clamp(dParam && isDateStr(dParam) ? dParam : today);
  const month = selected.slice(0, 7);
  const select = (d: string) => setD(d === today ? null : clamp(d));

  // ‹ › move the strip a week without changing the day; picking a day brings it home again
  const [pan, setPan] = useState({ from: selected, weeks: 0 });
  const strip = dayStrip(selected, pan.from === selected ? pan.weeks : 0, data.horizon);
  const days = strip.days;
  const move = (by: number) => setPan({ from: selected, weeks: strip.weeks + by });
  const start = days[0]!;
  const end = days[days.length - 1]!;
  const outside = (d: string) => d < hStart || d > hEnd;

  const counts = dayCounts(events, start, end);
  const ratios = busyRatios(counts);
  const holidayDays = new Set(
    days.filter((d) =>
      events.some((e) => e.category === "holiday" && e.startDate! <= d && d <= e.endDate!),
    ),
  );

  const onDay = eventsOnDay(events, selected);
  const { main, background } = splitBackground(onDay, !!filters.uni);
  const groups = groupEvents(
    sortHappeningNow(main, selected, universityName),
    groupBy,
    universityName,
  );

  // Keyboard: ← → move a day, T jumps to today (§7.2)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t.closest("input, textarea, select, [role=dialog], [role=listbox], [role=menu]") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      if (e.key === "ArrowLeft") select(addDays(selected, -1));
      else if (e.key === "ArrowRight") select(addDays(selected, 1));
      else if (e.key.toLowerCase() === "t") select(today);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const months = data.horizon.months;
  const mi = months.indexOf(month);

  return (
    <div className="flex flex-col gap-6">
      <PageTop
        banner={
          <CompactBanner
            eyebrow={selected === today ? "Day-wise · Today" : "Day-wise"}
            title={formatGreetingDate(selected)}
            right={
              <span>
                <b>{main.length}</b> {main.length === 1 ? "event" : "events"}
                {background.length > 0 && ` · +${background.length} in the background`}
              </span>
            }
          />
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            disabled={mi <= 0}
            onClick={() => select(monthRange(months[mi - 1]).start)}
            className="rounded-lg p-2 hover:bg-surface-2 disabled:opacity-30"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <h2 className="min-w-40 text-center font-heading text-section font-bold">
            {monthLabel(month)}
          </h2>
          <button
            type="button"
            aria-label="Next month"
            disabled={mi >= months.length - 1}
            onClick={() => select(monthRange(months[mi + 1]).start)}
            className="rounded-lg p-2 hover:bg-surface-2 disabled:opacity-30"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-3">
          <span>Today is outlined in green · deeper colour, busier day · teal dot, a holiday</span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <Kbd>
              <ArrowLeft aria-label="Left arrow" className="size-3" />
            </Kbd>
            <Kbd>
              <ArrowRight aria-label="Right arrow" className="size-3" />
            </Kbd>
            Move a day
            <Kbd>T</Kbd>
            Today
          </span>
        </p>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <StripArrow dir="back" disabled={!strip.canBack} onClick={() => move(-1)} />
        <div
          role="listbox"
          aria-label="Days"
          className="grid min-w-0 flex-1 grid-cols-7 gap-1 py-1 sm:gap-1.5 md:grid-cols-14 xl:grid-cols-21"
        >
          {days.map((d, i) => {
            const { weekday, day } = dayLabel(d);
            const off = outside(d);
            const isSel = d === selected;
            const isToday = d === today;
            const n = counts.get(d) ?? 0;
            const ratio = ratios.get(d) ?? 0;
            return (
              <button
                key={d}
                type="button"
                role="option"
                aria-selected={isSel}
                data-selected={isSel}
                disabled={off}
                onClick={() => select(d)}
                aria-label={`${formatGreetingDate(d)}${isToday ? ", today" : ""}, ${plural(n, "event")}${holidayDays.has(d) ? ", holiday" : ""}`}
                className={cn(
                  "relative flex h-[76px] min-w-0 flex-col items-center justify-between rounded-[14px] border bg-surface pt-1.5 pb-2 transition-[color,background-color,transform] duration-200 active:scale-95",
                  i >= 7 && "hidden md:flex",
                  i >= 14 && "md:hidden xl:flex",
                  d < today && !isSel && "opacity-55",
                  off && "pointer-events-none opacity-25",
                  isSel
                    ? "border-transparent bg-transparent text-canvas"
                    : "hover:-translate-y-0.5 hover:bg-surface-2",
                  isToday && !isSel && "border-2 border-status-green",
                )}
                style={
                  isSel || off
                    ? undefined
                    : {
                        // Colour, not grey (client, 11 Nov 2026): busier days deeper crimson; a campus’s holidays teal
                        backgroundColor:
                          holidayDays.has(d) && filters.uni
                            ? "color-mix(in srgb, var(--cat-holiday) 14%, var(--surface))"
                            : n > 0
                              ? `color-mix(in srgb, #E11D48 ${(4 + ratio * 18).toFixed(1)}%, var(--surface))`
                              : undefined,
                      }
                }
              >
                {isSel && (
                  <m.span
                    aria-hidden
                    layoutId="day-pill"
                    transition={SPRING}
                    className="absolute -inset-px rounded-[14px] bg-ink"
                  />
                )}
                <span
                  className={cn(
                    "relative text-[0.75rem] uppercase",
                    isSel ? "text-canvas/75" : "text-ink-3",
                  )}
                >
                  {day === 1 ? monthLabel(d.slice(0, 7), "short") : weekday}
                </span>
                <span className="relative font-heading text-card-title font-bold">{day}</span>
                <span aria-hidden className="relative flex h-1.5 w-7 items-end">
                  {n > 0 && (
                    <span
                      className={cn("h-1.5 rounded-full", isSel ? "bg-canvas/60" : "bg-[#E11D48]")}
                      style={{ width: `max(2px, ${ratio * 100}%)` }}
                    />
                  )}
                </span>
                {holidayDays.has(d) && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1 right-1 size-1.5 rounded-full",
                      isSel ? "bg-[#0F766E]" : "bg-cat-holiday",
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>
        <StripArrow dir="forward" disabled={!strip.canForward} onClick={() => move(1)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-section font-semibold">
          {formatGreetingDate(selected)}
          {selected === today && <span className="text-ink-2"> · Today</span>}
          <span className="font-normal text-ink-2"> · {plural(main.length, "event")}</span>
        </h2>
        <div
          role="radiogroup"
          aria-label="Group by"
          className="flex items-center gap-1 rounded-lg bg-surface-2 p-1"
        >
          <span className="px-2 text-small text-ink-3">Group by</span>
          {GROUPS.map((g) => (
            <button
              key={g.value}
              type="button"
              role="radio"
              aria-checked={groupBy === g.value}
              onClick={() => setGroupBy(g.value === "university" ? null : g.value)}
              className={cn(
                "rounded-md px-3 py-1 text-small font-medium",
                groupBy === g.value ? "bg-surface shadow-rest" : "text-ink-2 hover:text-ink",
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <BackgroundStrip events={background} />

      {/* Admin setting: Sundays are a holiday everywhere; activities added on a Sunday still show */}
      {isSundayOff(selected, data.sundaysOff) && (
        <p className="flex items-center gap-2.5 rounded-[16px] border border-dashed border-overlay/15 bg-surface px-4 py-3 text-ink-2">
          <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-cat-holiday" />
          <span>
            <b className="font-semibold text-ink">{SUNDAY_HOLIDAY}</b> at every campus
            {groups.length > 0 ? ". Anything planned on it is below." : "."}
          </span>
        </p>
      )}

      {groups.length === 0 && isSundayOff(selected, data.sundaysOff) ? null : groups.length ===
        0 ? (
        filtersActive ? (
          <EmptyState title="Your filters hide everything for this day.">
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-ink underline underline-offset-4"
            >
              Clear filters
            </button>
          </EmptyState>
        ) : (
          <EmptyState title="Nothing planned on this day.">
            Pick another day above, or use the arrow keys.
          </EmptyState>
        )
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`g-${g.key}`}>
              <h3
                id={`g-${g.key}`}
                className="sticky top-(--header-h) z-10 -mx-1 mb-3 flex items-center gap-3 bg-canvas/95 px-1 py-1.5 text-small font-semibold tracking-wide text-ink-2 uppercase backdrop-blur"
              >
                {g.label}
                <span className="h-px flex-1 bg-border" />
                <span className="font-normal normal-case">{g.events.length}</span>
              </h3>
              <CardGrid>
                {groupHolidays(g.events).map((c, i) => (
                  <DayCardView
                    key={c.kind === "event" ? c.event.id : `h${i}`}
                    card={c}
                    day={selected}
                    hidePlace={groupBy === "university" && g.key !== "~all"}
                  />
                ))}
              </CardGrid>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function StripArrow({
  dir,
  disabled,
  onClick,
}: {
  dir: "back" | "forward";
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = dir === "back" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={dir === "back" ? "Earlier days" : "Later days"}
      disabled={disabled}
      onClick={onClick}
      className="grid h-[76px] w-8 shrink-0 place-items-center rounded-[14px] border bg-surface text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink disabled:pointer-events-none disabled:opacity-35 sm:w-10"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-md border bg-surface px-1 font-sans text-[0.6875rem] font-semibold text-ink-2 shadow-[0_1px_0_var(--hairline)]">
      {children}
    </kbd>
  );
}
