// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import {
  ArrowRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Pencil,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";
import { useMemo, useRef, useState } from "react";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { isBackground, splitBackground } from "@/domain/background";
import { maxDate, monthRange, overlaps } from "@/domain/dates";
import { can } from "@/domain/permissions";
import { formatDateRange, formatGreetingDate, plural } from "@/domain/format";
import { groupHolidays } from "@/domain/grouping";
import { isSundayOff, SUNDAY_HOLIDAY } from "@/domain/sundays";
import {
  useCalendar,
  useFilteredEvents,
  useFilters,
  useOpenEvent,
  useTabHref,
} from "@/features/calendar/context";
import {
  dayDensity,
  eventsOnDay,
  groupEvents,
  hiddenPerDay,
  monthLabel,
  monthWeeks,
  notOnCalendarYet,
  placeLabel,
  sortHappeningNow,
  weekBands,
  weekBars,
} from "@/features/calendar/selectors";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { CompactBanner, PageTop } from "./page-banner";
import { DayCardView, SectionTitle } from "./cards";
import { MonthDonut } from "./month-donut";
import { MonthTable } from "./month-table";
import { CATEGORY_BG } from "./primitives";

const MAX_LANES = 3;
const MAX_BANDS = 3;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const COUNT_CATEGORIES = ["academic", "cocurricular", "extracurricular"] as const;
/** Category colours as CSS values, for tints mixed into the surface. */
const CATEGORY_VAR = {
  academic: "var(--cat-academic)",
  cocurricular: "var(--cat-cocurricular)",
  extracurricular: "var(--cat-extracurricular)",
  holiday: "var(--cat-holiday)",
} as const;
const tint = (color: string, pct: number) =>
  `color-mix(in srgb, ${color} ${pct.toFixed(1)}%, var(--surface))`;
const LEGEND = [
  { c: "academic", label: "Academic" },
  { c: "cocurricular", label: "Co-curricular" },
  { c: "extracurricular", label: "Extracurricular" },
  { c: "holiday", label: "Holiday" },
] as const;

/** The same list as Day-wise, in a side panel (§7.3 "click a day → day panel"). */
function DayPanel({
  day,
  events,
  onClose,
}: {
  day: string | null;
  events: PublicEvent[];
  onClose: () => void;
}) {
  const { universityName } = useCalendar();
  const { filters } = useFilters();
  const onDay = day ? eventsOnDay(events, day) : [];
  const { main, background } = splitBackground(onDay, !!filters.uni);
  const groups = day
    ? groupEvents(sortHappeningNow(main, day, universityName), "university", universityName)
    : [];
  return (
    <Sheet open={!!day} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto data-[side=right]:sm:max-w-[440px]"
      >
        <SheetHeader className="border-b p-5">
          <SheetTitle className="text-section font-semibold">
            {day && formatGreetingDate(day)}
          </SheetTitle>
          <p className="text-ink-2">
            {plural(main.length, "event")}
            {background.length > 0 && ` · +${background.length} in the background`}
          </p>
        </SheetHeader>
        <div className="flex flex-col gap-5 p-5">
          {groups.length === 0 && <p className="text-ink-2">Nothing planned on this day.</p>}
          {groups.map((g) => (
            <section key={g.key}>
              <h3 className="mb-2 text-small font-semibold tracking-wide text-ink-2 uppercase">
                {g.label}
              </h3>
              <div className="flex flex-col gap-3">
                {groupHolidays(g.events).map((c, i) => (
                  <DayCardView
                    key={c.kind === "event" ? c.event.id : `h${i}`}
                    card={c}
                    day={day!}
                    hidePlace={g.key !== "~all"}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Tentative (week-only) items this month, one per title with how many campuses have it. */
function tentativeIn(events: readonly PublicEvent[], start: string, end: string) {
  const byTitle = new Map<string, { title: string; campuses: Set<string>; first: PublicEvent }>();
  for (const e of events) {
    if (
      e.datePrecision !== "week" ||
      !e.startDate ||
      !overlaps(e.startDate, e.endDate!, start, end)
    )
      continue;
    const g = byTitle.get(e.title) ?? { title: e.title, campuses: new Set<string>(), first: e };
    for (const u of e.universityIds) g.campuses.add(u);
    byTitle.set(e.title, g);
  }
  return [...byTitle.values()];
}

/**
 * Under the calendar (client, 11 Nov 2026): tentative items (dates not final). Heads-up notes and
 * undated items have one home, Needs attention (user, 11 Nov 2026); the team gets a link to it.
 */
function UndatedBelow({
  tentative,
  undated,
  attentionHref,
}: {
  tentative: ReturnType<typeof tentativeIn>;
  /** Team only: heads-up notes and items with no dates (null for the public). */
  undated: number | null;
  attentionHref: string;
}) {
  const [, openEvent] = useOpenEvent();
  // Nothing to say: skip it
  if (tentative.length === 0 && !undated) return null;
  return (
    <section aria-labelledby="tentative" className="flex flex-col gap-2">
      <SectionTitle>
        <span id="tentative">Dates not final</span>
      </SectionTitle>
      <div className="border-hairline flex flex-col gap-3 rounded-[16px] border bg-surface p-4 dark:border-overlay/[.07]">
        {tentative.length === 0 ? (
          <p className="text-small text-ink-2">Every date on the calendar this month is final.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {tentative.map((g) => (
              <li key={g.title}>
                <button
                  type="button"
                  onClick={() => openEvent(g.first.id)}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-dashed border-status-amber/40 px-3 py-2 text-left hover:bg-surface-2"
                >
                  <CircleHelp aria-hidden className="size-4 shrink-0 text-status-amber" />
                  <span className="flex min-w-0 flex-col">
                    <b className="truncate font-semibold">{g.title}</b>
                    <span className="text-small text-ink-3">
                      {g.first.scope === "all"
                        ? "All campuses"
                        : `${g.campuses.size} ${g.campuses.size === 1 ? "campus" : "campuses"}`}{" "}
                      · {formatDateRange(g.first.startDate, g.first.endDate)} · Tentative
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!!undated && (
          <Link
            href={attentionHref}
            className="flex items-center gap-2 border-t border-overlay/[.07] pt-3 text-small font-semibold text-ink no-underline hover:text-[#BE123C] dark:hover:text-[#FB7185]"
          >
            <CalendarClock aria-hidden className="size-4 shrink-0 text-status-amber" />
            <span className="flex-1">
              {plural(undated, "heads-up or undated item", "heads-up and undated items")} in Needs
              attention
            </span>
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </section>
  );
}

/** §7.3 Month view: changes how dense it is depending on what is selected, so it never overloads. */
export function MonthView() {
  const { today, data, universityName, actor, viewer, openEditor } = useCalendar();
  const { filters } = useFilters();
  const events = useFilteredEvents();
  const [, openEvent] = useOpenEvent();
  const [mParam, setM] = useQueryState("m", parseAsString.withOptions({ history: "replace" }));
  const [panelDay, setPanelDay] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const signedIn = viewer.kind === "person";
  const selectedRef = useRef<HTMLElement>(null);
  // Below xl the Selected day card sits under the grid: bring it into view when a day is tapped
  const pick = (date: string) => {
    setPicked(date);
    if (!window.matchMedia("(min-width: 1280px)").matches)
      selectedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const href = useTabHref();

  const months = data.horizon.months;
  const month = mParam && months.includes(mParam) ? mParam : today.slice(0, 7);
  const mi = months.indexOf(month);
  const { start, end } = monthRange(month);
  const weeks = useMemo(() => monthWeeks(month, data.weekStart), [month, data.weekStart]);
  const weekdays = data.weekStart === 7 ? ["Sun", ...WEEKDAYS.slice(0, 6)] : WEEKDAYS;
  const oneUni = !!filters.uni;
  const canAddHere =
    oneUni && can(actor, "edit_event", { scope: "one", universityIds: [filters.uni!] });

  const density = useMemo(
    () =>
      dayDensity(
        events,
        weeks.flat().map((d) => d.date),
      ),
    [events, weeks],
  );
  const maxTotal = Math.max(1, ...[...density.values()].map((d) => d.total));
  const background = oneUni
    ? []
    : events.filter((e) => isBackground(e) && overlaps(e.startDate!, e.endDate!, start, end));
  const barEvents = useMemo(
    () => events.filter((e) => e.category !== "holiday" || oneUni),
    [events, oneUni],
  );
  const rail = notOnCalendarYet(events, data.notes, month);
  const tentative = tentativeIn(events, start, end);

  const setMonth = (m: string) => setM(m === today.slice(0, 7) ? null : m);
  // The selected day (light grey): the one clicked, else today in this month, else the 1st
  const selected =
    picked && picked.startsWith(month) ? picked : today.startsWith(month) ? today : start;
  const selectedEvents = splitBackground(eventsOnDay(events, selected), oneUni).main;
  const selectedUnis = new Set(selectedEvents.flatMap((e) => e.universityIds)).size;

  return (
    <div className="flex flex-col gap-6">
      <PageTop
        banner={
          <CompactBanner
            eyebrow={
              oneUni ? (
                `Month view · ${universityName(filters.uni!)}`
              ) : (
                <>
                  Month view<span className="max-sm:hidden"> · all campuses</span>
                </>
              )
            }
            title={
              <>
                {monthLabel(month).split(" ")[0]}{" "}
                <span className="shimmer-text">{month.slice(0, 4)}</span>
              </>
            }
            right={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous month"
                  disabled={mi <= 0}
                  onClick={() => setMonth(months[mi - 1])}
                  className="grid size-10 place-items-center rounded-full border border-overlay/18 bg-overlay/6 text-ink transition-colors hover:bg-overlay/12 disabled:opacity-30"
                >
                  <ChevronLeft aria-hidden className="size-4.5" />
                </button>
                {/* Back to the current month, labelled "Today". Quiet
                    while you're on it; solid once you've moved to another month. */}
                <button
                  type="button"
                  onClick={() => setMonth(today.slice(0, 7))}
                  aria-current={month === today.slice(0, 7) ? "date" : undefined}
                  className={cn(
                    "h-10 rounded-full px-5 text-[0.875rem] font-bold transition-[transform,background-color,color]",
                    month === today.slice(0, 7)
                      ? "border border-overlay/18 bg-overlay/6 text-ink-2"
                      : "bg-ink text-canvas hover:-translate-y-px",
                  )}
                >
                  Today
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  disabled={mi >= months.length - 1}
                  onClick={() => setMonth(months[mi + 1])}
                  className="grid size-10 place-items-center rounded-full border border-overlay/18 bg-overlay/6 text-ink transition-colors hover:bg-overlay/12 disabled:opacity-30"
                >
                  <ChevronRight aria-hidden className="size-4.5" />
                </button>
              </div>
            }
          />
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-2">
          {/* Each day is its own tile (client, 11 Nov 2026: colour, and blocks you can tell apart) */}
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-7 gap-1.5">
              {weekdays.map((w) => (
                <div
                  key={w}
                  className="py-1.5 text-center text-[0.75rem] font-bold tracking-[0.1em] text-ink-3 uppercase"
                >
                  {w}
                </div>
              ))}
            </div>

            {weeks.map((week) => {
              const bars = oneUni ? weekBars(barEvents, week) : [];
              const hidden = hiddenPerDay(bars, MAX_LANES);
              const lanes = Math.min(MAX_LANES, Math.max(0, ...bars.map((b) => b.lane + 1)));
              // Tentative strips only in the one-university view; all campuses list them aside
              const allBands = oneUni ? weekBands(events, [], week) : [];
              const bands = allBands.slice(0, MAX_BANDS);
              const extraBands = allBands.length - bands.length;
              const moreRow = hidden.some(Boolean);
              // Rows: day number/counts · one row per bar lane · "+N more" · dashed bands
              const rows = [
                // Fixed first row: the day cells span every row, so this one can't size itself.
                oneUni ? "2.25rem" : "auto",
                ...Array(lanes).fill("1.375rem"),
                moreRow ? "1.25rem" : null,
                ...Array(bands.length + (extraBands > 0 ? 1 : 0)).fill("1.5rem"),
                oneUni ? "minmax(0.5rem, 1fr)" : null,
              ].filter(Boolean);
              return (
                <div
                  key={week[0].date}
                  className={cn(
                    "relative grid grid-cols-7 gap-x-1.5",
                    oneUni && "min-h-22 sm:min-h-26",
                  )}
                  style={{ gridTemplateRows: rows.join(" ") }}
                >
                  {week.map(({ date, inMonth }, col) => {
                    const dd = density.get(date)!;
                    const isToday = date === today;
                    // Sundays first: when the admin setting is on, they're a holiday everywhere
                    const sunday = isSundayOff(date, data.sundaysOff);
                    const holidayLabel = sunday
                      ? SUNDAY_HOLIDAY
                      : oneUni
                        ? null
                        : dd.holidayAllCampuses
                          ? "Holiday · all"
                          : dd.holidayCampuses > 0
                            ? `Holiday ×${dd.holidayCampuses}`
                            : null;
                    return (
                      <button
                        key={date}
                        type="button"
                        onClick={() => pick(date)}
                        aria-pressed={date === selected}
                        aria-label={`${formatGreetingDate(date)}${isToday ? ", today" : ""}${sunday ? ", Sunday holiday" : ""}, ${plural(dd.total, "event")}`}
                        className={cn(
                          "flex animate-rise flex-col items-stretch gap-1 rounded-xl border border-overlay/10 p-1.5 text-left shadow-rest transition-[box-shadow,border-color] duration-(--motion-quick) hover:border-overlay/30 sm:p-2.5",
                          "min-h-16 sm:min-h-[84px]",
                          // Days outside the month: faded, no colour
                          !inMonth && "border-dashed shadow-none [&>*]:opacity-35",
                          isToday && date !== selected && "ring-2 ring-status-green ring-inset",
                          // Picked day: glassy, see-through, with a crimson edge (user, 11 Nov 2026)
                          date === selected &&
                            "border-2 border-[#E11D48] bg-[linear-gradient(160deg,rgba(255,255,255,0.22),rgba(225,29,72,0.16)_45%,rgba(225,29,72,0.08))] text-ink shadow-[0_12px_32px_-12px_rgba(225,29,72,0.75),inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-md",
                        )}
                        style={{
                          gridColumn: col + 1,
                          gridRow: "1 / -1",
                          animationDelay: `${col * 20}ms`,
                          ...(date === selected
                            ? {}
                            : !inMonth
                              ? { backgroundColor: "transparent" }
                              : sunday || (oneUni && dd.holidayCampuses > 0)
                                ? // Holidays: teal
                                  { backgroundColor: tint(CATEGORY_VAR.holiday, 14) }
                                : !oneUni && dd.total > 0
                                  ? // All campuses: deeper crimson, busier day
                                    {
                                      backgroundColor: tint(
                                        "#E11D48",
                                        5 + (dd.total / maxTotal) * 22,
                                      ),
                                    }
                                  : { backgroundColor: "var(--surface)" }),
                        }}
                      >
                        <span className="flex items-center justify-between gap-1">
                          <span
                            className={cn(
                              "font-display text-[1rem] leading-none font-black sm:text-[1.25rem]",
                              isToday && date !== selected && "text-status-green-fg",
                              date === selected && "text-[#BE123C] dark:text-[#FB7185]",
                            )}
                          >
                            {Number(date.slice(8))}
                          </span>
                          {holidayLabel && (
                            <span
                              className={cn(
                                "truncate rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold max-sm:hidden",
                                date === selected
                                  ? "bg-overlay/[.12] text-ink"
                                  : "bg-cat-holiday/20 text-ink",
                              )}
                            >
                              {holidayLabel}
                            </span>
                          )}
                        </span>
                        {!oneUni && inMonth && dd.total > 0 && (
                          <span className="text-[0.75rem] font-semibold opacity-90">
                            {dd.total}
                            <span className="max-sm:hidden">
                              {" "}
                              {dd.total === 1 ? "activity" : "activities"}
                            </span>
                          </span>
                        )}
                        {/* One dot per kind of activity that day, in its category colour */}
                        {!oneUni && inMonth && dd.total > 0 && (
                          <span aria-hidden className="mt-auto flex gap-1 pt-1">
                            {COUNT_CATEGORIES.filter((c) => dd.byCategory[c] > 0).map((c) => (
                              <span
                                key={c}
                                className={cn(
                                  "size-2 rounded-full sm:size-2.5",
                                  CATEGORY_BG[c],
                                  date === selected && "ring-2 ring-surface/70",
                                )}
                              />
                            ))}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* §7.3: one university selected + edit rights → "+" adds an event on that day */}
                  {canAddHere &&
                    week.map(({ date, inMonth }, col) =>
                      inMonth ? (
                        <button
                          key={`add-${date}`}
                          type="button"
                          onClick={() =>
                            openEditor({
                              kind: "add",
                              defaults: { universitySlug: filters.uni!, date },
                            })
                          }
                          aria-label={`Add an event on ${formatGreetingDate(date)}`}
                          className="z-20 m-1 grid size-6 place-items-center self-start justify-self-end rounded-md text-ink-3 opacity-40 hover:bg-surface hover:text-ink hover:opacity-100 focus-visible:opacity-100"
                          style={{ gridColumn: col + 1, gridRow: 1 }}
                        >
                          <Plus aria-hidden className="size-4" />
                        </button>
                      ) : null,
                    )}
                  {bars
                    .filter((b) => b.lane < MAX_LANES)
                    .map((b) => (
                      <button
                        key={b.event.id}
                        type="button"
                        onClick={() => openEvent(b.event.id)}
                        title={b.event.title}
                        className={cn(
                          "z-10 mx-0.5 my-px flex items-center gap-1 overflow-hidden rounded px-1.5 text-left text-[0.75rem] font-medium text-ink shadow-rest hover:brightness-110",
                          b.continuesLeft && "ml-0 rounded-l-none",
                          b.continuesRight && "mr-0 rounded-r-none",
                        )}
                        style={{
                          gridColumn: `${b.start + 1} / span ${b.span}`,
                          gridRow: b.lane + 2,
                          backgroundColor: tint(CATEGORY_VAR[b.event.category], 26),
                        }}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "h-3 w-1 shrink-0 rounded-full",
                            CATEGORY_BG[b.event.category],
                          )}
                        />
                        <span className="truncate">
                          {b.event.title}
                          {b.event.batch && <span className="text-ink-3"> · {b.event.batch}</span>}
                        </span>
                      </button>
                    ))}

                  {hidden.map((n, col) =>
                    n > 0 ? (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setPanelDay(week[col].date)}
                        className="z-10 px-2 text-left text-[0.75rem] font-medium text-ink-2 hover:text-ink"
                        style={{ gridColumn: col + 1, gridRow: lanes + 2 }}
                      >
                        +{n} more
                      </button>
                    ) : null,
                  )}

                  {bands.map((b, i) => (
                    <button
                      key={b.id}
                      type="button"
                      disabled={b.events.length === 0}
                      onClick={() =>
                        b.events.length === 1
                          ? openEvent(b.events[0].id)
                          : b.events.length > 1 && setPanelDay(maxDate(b.startDate, week[0].date))
                      }
                      className="z-10 mx-1 my-0.5 truncate rounded border border-dashed border-ink-3/60 bg-surface/80 px-2 text-left text-[0.75rem] text-ink-2 enabled:hover:bg-surface-2"
                      style={{
                        gridColumn: `${b.start + 1} / span ${b.span}`,
                        gridRow: 2 + lanes + (moreRow ? 1 : 0) + i,
                      }}
                      title={b.title}
                    >
                      <CircleHelp aria-hidden className="mr-1 inline size-3 align-[-2px]" />
                      Tentative: {b.title}
                      {b.campuses > 1 && ` · ${b.campuses} campuses`}
                    </button>
                  ))}
                  {extraBands > 0 && (
                    <span
                      className="z-10 px-2 text-[0.75rem] font-medium text-ink-2"
                      style={{
                        gridColumn: "1 / -1",
                        gridRow: 2 + lanes + (moreRow ? 1 : 0) + bands.length,
                      }}
                    >
                      +{extraBands} more tentative this week
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-small text-ink-2">
            {LEGEND.map((l) => (
              <span key={l.c} className="inline-flex items-center gap-2">
                <span aria-hidden className={cn("size-2.5 rounded-full", CATEGORY_BG[l.c])} />
                {l.label}
              </span>
            ))}
            {!oneUni && (
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden
                  className="h-2.5 w-10 rounded-full"
                  style={{
                    background: `linear-gradient(to right, ${tint("#E11D48", 5)}, ${tint("#E11D48", 27)})`,
                  }}
                />
                Deeper colour, busier day
              </span>
            )}
          </div>
          {/* Under the grid: the month as a table by type (user, 11 Nov 2026) */}
          <div className="mt-4">
            <MonthTable
              events={events}
              start={start}
              end={end}
              monthName={monthLabel(month).split(" ")[0]}
            />
          </div>
        </div>

        <aside aria-label="About this month" className="flex flex-col gap-5">
          <section
            ref={selectedRef}
            aria-label="Selected day"
            className="on-dark flex scroll-mt-20 flex-col gap-3 rounded-[24px] bg-hero p-5 dark:bg-banner-live"
          >
            <span className="text-[0.75rem] font-bold tracking-[0.12em] text-[#BE123C] uppercase dark:text-[#FB7185]">
              {selected === today ? "Today" : "Selected day"}
            </span>
            <h2 className="font-display text-[1.625rem] leading-tight font-black tracking-[-0.03em] text-ink">
              {formatGreetingDate(selected)}
            </h2>
            <p className="text-ink-2">
              {selectedEvents.length} {selectedEvents.length === 1 ? "activity" : "activities"}
              {!oneUni && ` across ${plural(selectedUnis, "campus", "campuses")}`}
            </p>
            {isSundayOff(selected, data.sundaysOff) && (
              <p className="flex items-center gap-2 text-small text-ink-2">
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-cat-holiday" />
                {SUNDAY_HOLIDAY} at every campus. A class or activity can still be added.
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {selectedEvents.slice(0, 4).map((e) => (
                <li
                  key={e.id}
                  className="flex items-stretch gap-1.5 rounded-2xl border border-overlay/[.07] bg-overlay/[.04] transition-colors hover:bg-overlay/[.08]"
                >
                  <button
                    type="button"
                    onClick={() => openEvent(e.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3.5 text-left"
                  >
                    <span
                      aria-hidden
                      className={cn("w-1 self-stretch rounded-full", CATEGORY_BG[e.category])}
                    />
                    <span className="flex min-w-0 flex-col leading-snug">
                      <b className="truncate font-semibold text-ink">{e.title}</b>
                      <span className="truncate text-small text-ink-3">
                        {placeLabel(e, universityName)}
                        {e.batch !== null && ` · Batch ${e.batch}`}
                      </span>
                    </span>
                  </button>
                  {/* Signed in with rights to this event: edit it straight from the day */}
                  {can(actor, "edit_event", { scope: e.scope, universityIds: e.universityIds }) && (
                    <button
                      type="button"
                      onClick={() => openEditor({ kind: "edit", eventId: e.id })}
                      aria-label={`Edit ${e.title}`}
                      title="Edit"
                      className="m-1.5 grid size-9 shrink-0 place-items-center self-center rounded-full border border-overlay/15 text-ink-2 transition-colors hover:bg-overlay/10 hover:text-ink"
                    >
                      <Pencil aria-hidden className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {selectedEvents.length > 4 && (
              <p className="text-small text-ink-3">+{selectedEvents.length - 4} more</p>
            )}
            <div className="flex flex-col gap-2">
              <Link
                href={href("/day", { d: selected })}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#E11D48] font-bold text-white no-underline transition-transform hover:-translate-y-0.5 hover:bg-[#EF2D57]"
              >
                Open this day <ArrowRight aria-hidden className="size-4" />
              </Link>
              {/* Add on the picked day, Sundays included */}
              {can(actor, "add_event") && (
                <button
                  type="button"
                  onClick={() =>
                    openEditor({
                      kind: "add",
                      defaults: { date: selected, universitySlug: filters.uni ?? undefined },
                    })
                  }
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-overlay/15 font-semibold text-ink transition-colors hover:bg-overlay/[.06]"
                >
                  <Plus aria-hidden className="size-4" /> Add event on this day
                </button>
              )}
              {selectedEvents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPanelDay(selected)}
                  className="h-10 font-semibold text-ink-2 hover:text-ink"
                >
                  See all {selectedEvents.length}
                </button>
              )}
            </div>
          </section>
          <MonthDonut start={start} end={end} monthName={monthLabel(month).split(" ")[0]} />
          <UndatedBelow
            tentative={tentative}
            undated={signedIn ? rail.notes.length + rail.groups.length : null}
            attentionHref={href("/attention")}
          />
          {background.length > 0 && (
            <section aria-label="Running in the background" className="flex flex-col gap-2">
              <SectionTitle>Running in the background</SectionTitle>
              {background.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => openEvent(e.id)}
                  className="flex items-center gap-2.5 rounded-2xl border bg-surface px-3.5 py-2.5 text-left hover:bg-surface-2"
                >
                  <span
                    aria-hidden
                    className={cn("w-1 self-stretch rounded-full", CATEGORY_BG[e.category])}
                  />
                  <span className="flex min-w-0 flex-col">
                    <b className="truncate font-semibold">{e.title}</b>
                    <span className="truncate text-small text-ink-3">
                      {e.scope === "all"
                        ? "All campuses"
                        : plural(e.universityIds.length, "campus", "campuses")}{" "}
                      · {formatDateRange(e.startDate, e.endDate)}
                    </span>
                  </span>
                </button>
              ))}
            </section>
          )}
          {oneUni && <p className="text-small text-ink-3">Bars run across the days they cover.</p>}
        </aside>
      </div>

      <DayPanel day={panelDay} events={events} onClose={() => setPanelDay(null)} />
    </div>
  );
}
