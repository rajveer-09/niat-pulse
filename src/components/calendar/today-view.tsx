// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { plural } from "@/domain/format";
import type { DayCard } from "@/domain/grouping";
import { needsAttention } from "@/features/calendar/attention";
import {
  useCalendar,
  useFilteredEvents,
  useFilters,
  useOpenEvent,
  useTabHref,
} from "@/features/calendar/context";
import { useMyCampus } from "@/features/calendar/my-campus";
import {
  type DaySummary,
  dayLabel,
  placeLabel,
  todaySnapshot,
} from "@/features/calendar/selectors";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { BackgroundStrip, CardGrid, DayCardView, EmptyState, SectionHeading } from "./cards";
import { MyCampusView } from "./my-campus-view";
import { FilterBar, FilterChips } from "./filter-bar";
import { HeroAction, TodayHero } from "./today-hero";
import { CategoryDot } from "./primitives";

const MAX_CARDS = 9;

function cardText(card: DayCard<PublicEvent>, name: (s: string) => string) {
  if (card.kind === "holiday_group")
    return `Holiday at ${card.allCampuses ? "all" : card.universityIds.length} campuses`;
  const e = card.event;
  return `${e.title} (${placeLabel(e, name, 1)}${e.batch ? ` · Batch ${e.batch}` : ""})`;
}

function ComingUpRow({ day, max }: { day: DaySummary<PublicEvent>; max: number }) {
  const { universityName } = useCalendar();
  const [, openEvent] = useOpenEvent();
  const [open, setOpen] = useState(false);
  const { weekday, day: d } = dayLabel(day.date);
  const width = day.count === 0 ? 0 : Math.max(6, (day.count / max) * 100);
  const preview = day.cards.slice(0, 2).map((c) => cardText(c, universityName));
  const more = day.cards.length - 2;
  return (
    <li className="border-t first:border-t-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        disabled={day.count === 0}
        className="grid w-full grid-cols-[4rem_7rem_2.75rem_1fr_auto] items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-surface-3 disabled:hover:bg-transparent max-sm:grid-cols-[3.5rem_2.5rem_1fr_auto]"
      >
        <span className="font-semibold">
          {weekday} {d}
        </span>
        <span aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-2 max-sm:hidden">
          <span className="block h-2 rounded-full bg-overlay/35" style={{ width: `${width}%` }} />
        </span>
        <span className="text-right font-heading font-black tabular-nums">{day.count}</span>
        <span className="min-w-0 truncate text-ink-2">
          {day.count === 0 ? "Nothing planned" : preview.join(" · ")}
          {more > 0 && <span className="text-ink-3"> · +{more}</span>}
        </span>
        {day.count > 0 && (
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 text-ink-3 transition-transform duration-(--motion-move)",
              open && "rotate-180",
            )}
          />
        )}
      </button>
      {open && (
        <ul className="grid animate-rise gap-1 px-4 pb-3 sm:grid-cols-2">
          {day.cards.map((c, i) => (
            <li key={i}>
              {c.kind === "event" ? (
                <button
                  type="button"
                  onClick={() => openEvent(c.event.id)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-surface-2"
                >
                  <CategoryDot category={c.event.category} />
                  <span className="truncate">{cardText(c, universityName)}</span>
                </button>
              ) : (
                <span className="flex items-center gap-2 px-2 py-1.5">
                  <CategoryDot category="holiday" />
                  {cardText(c, universityName)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** §7.1 Today's snapshot for all campuses: the 30-second screen. */
function AllCampusesToday() {
  const { today, data, universityName, internal, viewer, universityBySlug } = useCalendar();
  const { filters, clearFilters, active: filtersActive } = useFilters();
  const href = useTabHref();
  const events = useFilteredEvents();
  const snap = useMemo(
    () =>
      todaySnapshot(events, today, {
        name: universityName,
        universitySelected: !!filters.uni,
        totalUniversities: data.universities.length,
        horizonEnd: data.horizon.end,
      }),
    [events, today, universityName, filters.uni, data],
  );
  // Signed-in only (§13.1): planning health and attention
  const signedIn = useMemo(() => {
    if (!internal) return null;
    const attention = needsAttention({
      events: data.events,
      meta: internal.meta,
      universities: data.universities,
      today,
      scopeSlugs:
        viewer.kind === "person" && viewer.role === "campus_contact"
          ? viewer.universitySlugs
          : null,
    });
    return { attention };
  }, [internal, data, today, viewer]);

  const maxNext = Math.max(1, ...snap.next7.map((d) => d.count));
  const uni = filters.uni ? universityBySlug.get(filters.uni) : undefined;

  return (
    <div className="flex flex-col gap-8">
      <TodayHero
        title={
          uni ? (
            <>
              {uni.name}
              <br />
              <span className="shimmer-text">Today.</span>
            </>
          ) : (
            <>
              NxtWave of Innovation in
              <br />
              <span className="shimmer-text">Advanced Technologies.</span>
            </>
          )
        }
        actions={
          <>
            <HeroAction href={href("/day")} primary>
              Open today&apos;s list <ArrowRight aria-hidden className="size-4.5" />
            </HeroAction>
            {signedIn && signedIn.attention.count > 0 ? (
              <HeroAction href={href("/attention")}>
                Review {plural(signedIn.attention.count, "item")} that{" "}
                {signedIn.attention.count === 1 ? "needs" : "need"} attention
              </HeroAction>
            ) : (
              <HeroAction href={href("/month")}>Open Month view</HeroAction>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-2 rounded-2xl border bg-surface p-2 shadow-rest">
        <FilterBar />
        <FilterChips />
      </div>

      <BackgroundStrip events={snap.background} />

      <section aria-labelledby="now">
        <SectionHeading
          id="now"
          action={
            snap.cards.length > MAX_CARDS && (
              <Link
                href={href("/day")}
                className="inline-flex items-center gap-1 font-semibold no-underline"
              >
                See all {snap.happening.length} <ArrowRight aria-hidden className="size-4" />
              </Link>
            )
          }
        >
          Live today
        </SectionHeading>
        {snap.cards.length > 0 ? (
          <CardGrid>
            {snap.cards.slice(0, MAX_CARDS).map((c, i) => (
              <DayCardView key={c.kind === "event" ? c.event.id : `h${i}`} card={c} index={i} />
            ))}
          </CardGrid>
        ) : filtersActive && events.length === 0 ? (
          <EmptyState title="Your filters hide everything for this day.">
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-crimson underline underline-offset-4"
            >
              Clear filters
            </button>
          </EmptyState>
        ) : (
          <EmptyState title="Nothing running today.">
            {snap.nextBusyDay && (
              <Link
                href={href("/day", { d: snap.nextBusyDay.date })}
                className="inline-flex items-center gap-1 font-semibold no-underline"
              >
                Next up: {dayLabel(snap.nextBusyDay.date).weekday}{" "}
                {dayLabel(snap.nextBusyDay.date).day} · {plural(snap.nextBusyDay.count, "event")}
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            )}
          </EmptyState>
        )}
      </section>

      <section aria-labelledby="next7">
        <SectionHeading id="next7">Coming up · next 7 days</SectionHeading>
        <ul className="overflow-hidden rounded-[20px] border bg-surface shadow-rest">
          {snap.next7.map((d) => (
            <ComingUpRow key={d.date} day={d} max={maxNext} />
          ))}
        </ul>
      </section>
    </div>
  );
}

/**
 * The public sees one campus at a time (client, 11 Nov 2026): that campus's own Today. The team
 * sees every campus.
 */
export function TodayView() {
  const { campus } = useCalendar();
  const mine = useMyCampus();
  if (campus) {
    return (
      <MyCampusView campus={{ slug: campus, batch: mine?.slug === campus ? mine.batch : null }} />
    );
  }
  return <AllCampusesToday />;
}
