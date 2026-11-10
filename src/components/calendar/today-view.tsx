// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  MapPin,
  Pencil,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { parseAsBoolean, useQueryState } from "nuqs";
import { useMemo, useState } from "react";

import { addDays, monthRange } from "@/domain/dates";
import { formatGreetingDate, plural } from "@/domain/format";
import type { DayCard } from "@/domain/grouping";
import { can } from "@/domain/permissions";
import { fullyPlannedUniversities, planningHealth, summariseUniversities } from "@/domain/health";
import { needsAttention } from "@/features/calendar/attention";
import {
  useCalendar,
  useFilteredEvents,
  useFilters,
  useOpenEvent,
  useTabHref,
} from "@/features/calendar/context";
import { hasActiveFilters } from "@/features/calendar/filters";
import { openCampusPicker, useMyCampus } from "@/features/calendar/my-campus";
import {
  type DaySummary,
  dayLabel,
  placeLabel,
  todaySnapshot,
} from "@/features/calendar/selectors";
import { nextHoliday } from "@/features/calendar/student";
import type { PublicEvent, PublicNote } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { BackgroundStrip, CardGrid, DayCardView, EmptyState, SectionHeading } from "./cards";
import { MyCampusView } from "./my-campus-view";
// Ops and admins only, so loaded on demand
const NoteDialog = dynamic(() => import("./note-dialog").then((m) => m.NoteDialog));
import { FilterBar, FilterChips } from "./filter-bar";
import { HeroAction, HeroTile, PlanRing, TodayHero } from "./today-hero";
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

function noteLine(n: PublicNote) {
  return [n.isExternal ? "external" : null, n.whenText, n.audience].filter(Boolean).join(" · ");
}

/** Team only (the public feed has no notes). Ops and admins click a note to edit it or add dates. */
function HeadsUp() {
  const { data, actor } = useCalendar();
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState<PublicNote | null>(null);
  const canEdit = can(actor, "manage_reference");
  const notes = all ? data.notes : data.notes.slice(0, 3);
  if (data.notes.length === 0) return null;
  return (
    <section aria-labelledby="headsup">
      <SectionHeading
        id="headsup"
        action={
          data.notes.length > 3 && (
            <button
              type="button"
              onClick={() => setAll((a) => !a)}
              className="flex items-center gap-1 text-small font-semibold text-ink-2 hover:text-ink"
            >
              {all ? "Show fewer" : `Show all ${data.notes.length}`}
              <ChevronDown
                aria-hidden
                className={cn("size-4 transition-transform", all && "rotate-180")}
              />
            </button>
          )
        }
      >
        Heads-up · dates not fixed and external
      </SectionHeading>
      <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {notes.map((n, i) => {
          const body = (
            <>
              <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0 text-status-amber" />
              <span className="min-w-0 flex-1">
                <b className="font-semibold">{n.title}</b>{" "}
                <span className="text-ink-2">· {noteLine(n)}</span>
              </span>
              {canEdit && (
                <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-small font-semibold text-ink-3 group-hover:text-ink">
                  {n.startDate ? (
                    <Pencil aria-hidden className="size-3.5" />
                  ) : (
                    <CalendarPlus aria-hidden className="size-3.5" />
                  )}
                  {n.startDate ? "Edit" : "Add dates"}
                </span>
              )}
            </>
          );
          const box =
            "flex h-full w-full items-start gap-2.5 rounded-2xl border border-dashed bg-surface px-4 py-3 text-left";
          return (
            <li key={n.id} className="animate-rise" style={{ animationDelay: `${i * 30}ms` }}>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setEditing(n)}
                  aria-label={`${n.title}: ${n.startDate ? "edit" : "add dates or edit"}`}
                  className={cn(box, "group transition-colors hover:border-overlay/30")}
                >
                  {body}
                </button>
              ) : (
                <div className={box}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <NoteDialog note={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

/** §7.1 Today's snapshot for all campuses: the 30-second screen. */
function AllCampusesToday() {
  const { today, data, universityName, internal, viewer, universityBySlug } = useCalendar();
  const { filters, clearFilters } = useFilters();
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
    const month = monthRange(today.slice(0, 7));
    const batches = data.universities.flatMap((u) =>
      u.batches.map((batch) => ({ universityId: u.slug, batch, active: true })),
    );
    const health = planningHealth(batches, data.events, month);
    const late = attention.awaiting.filter((a) => a.overdue).length;
    const red = attention.notPlanned.filter((h) => h.health === "not_planned").length;
    return {
      attention,
      fully: fullyPlannedUniversities(health).size,
      summary: summariseUniversities(health),
      withBatches: data.universities.filter((u) => u.batches.length > 0).length,
      context: [
        attention.didntHappen.length && `${attention.didntHappen.length} didn't happen`,
        late && `${late} late`,
        red && `${red} not planned`,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  }, [internal, data, today, viewer]);

  const maxNext = Math.max(1, ...snap.next7.map((d) => d.count));
  const from = dayLabel(addDays(today, 1)).weekday;
  const to = dayLabel(addDays(today, 7)).weekday;
  const uni = filters.uni ? universityBySlug.get(filters.uni) : undefined;
  const holiday = nextHoliday(events, today);
  const holidayWhen = holiday
    ? holiday.inDays === 0
      ? "today"
      : holiday.inDays === 1
        ? "tomorrow"
        : `in ${holiday.inDays} days`
    : "";
  const holidayWhere = holiday
    ? holiday.campuses === null
      ? "all campuses"
      : `${holiday.campuses} ${holiday.campuses === 1 ? "campus" : "campuses"}`
    : "";
  const isPublic = viewer.kind === "public";

  return (
    <div className="flex flex-col gap-8">
      <TodayHero
        eyebrow={
          <>
            {formatGreetingDate(today)} · {uni ? uni.name : `${data.universities.length} campuses`}
            {holiday && holiday.inDays === 0 && ` · ${holiday.titles[0]} at ${holidayWhere}`}
          </>
        }
        title={
          uni ? (
            <>
              {uni.name}
              <br />
              <span className="shimmer-text">Today.</span>
            </>
          ) : (
            <>
              Every campus.
              <br />
              <span className="shimmer-text">Every day.</span>
            </>
          )
        }
        subtitle={
          <>
            <b>{snap.happening.length}</b> {snap.happening.length === 1 ? "event is" : "events are"}{" "}
            on right now
            {!uni && (
              <>
                {" "}
                at <b>{snap.universities}</b> {snap.universities === 1 ? "campus" : "campuses"}
              </>
            )}
            , and <b>{snap.startingNext7}</b> start in the next 7 days.
          </>
        }
        actions={
          <>
            <HeroAction href={href("/day")} primary>
              Open today&apos;s list <ArrowRight aria-hidden className="size-4.5" />
            </HeroAction>
            {isPublic ? (
              <HeroAction onClick={() => openCampusPicker(true)} label="Student? Find your campus">
                <MapPin aria-hidden className="size-4.5" /> Find your campus
              </HeroAction>
            ) : signedIn && signedIn.attention.count > 0 ? (
              <HeroAction href={href("/attention")}>
                Review {plural(signedIn.attention.count, "item")} that{" "}
                {signedIn.attention.count === 1 ? "needs" : "need"} attention
              </HeroAction>
            ) : (
              <HeroAction href={href("/month")}>Open Month view</HeroAction>
            )}
          </>
        }
        stats={[
          { value: snap.happening.length, label: "on now" },
          { value: snap.universities, label: "campuses active" },
          { value: snap.startingNext7, label: "start in the next 7 days" },
          signedIn
            ? { value: signedIn.fully, suffix: `/${signedIn.withBatches}`, label: "fully planned" }
            : { value: data.universities.length, label: "campuses" },
        ]}
        happening={snap.happening}
        tiles={
          signedIn ? (
            <>
              <HeroTile href={href("/universities")}>
                <span className="flex items-center gap-3">
                  <PlanRing value={signedIn.fully} of={signedIn.withBatches} />
                  <span className="flex flex-col">
                    <b className="font-display text-[1.625rem] leading-none font-black text-ink">
                      {signedIn.fully}
                      <span className="text-[1rem] text-ink-3">/{signedIn.withBatches}</span>
                    </b>
                    <span className="text-small text-ink-3">fully planned</span>
                  </span>
                </span>
              </HeroTile>
              <HeroTile
                href={href("/attention")}
                tone={signedIn.attention.count > 0 ? "attention" : undefined}
              >
                <span className="text-[0.6875rem] font-bold tracking-[0.08em] text-status-amber-fg uppercase">
                  Needs attention
                </span>
                <b className="font-display text-[1.75rem] leading-tight font-black text-status-amber-fg">
                  {signedIn.attention.count}
                </b>
                <span className="text-small text-ink-2">
                  {signedIn.attention.count > 0 ? signedIn.context : "all clear"}
                </span>
              </HeroTile>
            </>
          ) : (
            <>
              <HeroTile href={href("/events", { period: "week" })}>
                <span className="text-[0.6875rem] font-bold tracking-[0.08em] text-ink-3 uppercase">
                  This week
                </span>
                <b className="font-display text-[1.75rem] leading-tight font-black text-ink">
                  {snap.startingNext7}
                </b>
                <span className="text-small text-ink-2">
                  starting {from} – {to}
                </span>
              </HeroTile>
              <HeroTile href={href("/day", holiday ? { d: holiday.date } : {})}>
                <span className="text-[0.6875rem] font-bold tracking-[0.08em] text-ink-3 uppercase">
                  Next holiday
                </span>
                <b className="font-display text-[1.25rem] leading-tight font-black text-ink">
                  {holiday ? `${holiday.titles[0]}` : "None soon"}
                </b>
                <span className="text-small text-ink-2">
                  {holiday ? `${holidayWhen} · ${holidayWhere}` : "in the next 3 months"}
                </span>
              </HeroTile>
            </>
          )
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
          Happening now
        </SectionHeading>
        {snap.cards.length > 0 ? (
          <CardGrid>
            {snap.cards.slice(0, MAX_CARDS).map((c, i) => (
              <DayCardView key={c.kind === "event" ? c.event.id : `h${i}`} card={c} index={i} />
            ))}
          </CardGrid>
        ) : hasActiveFilters(filters) && events.length === 0 ? (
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

      <HeadsUp />
    </div>
  );
}

/** Students who chose their campus get "My campus"; everyone else sees all campuses. */
export function TodayView() {
  const { viewer } = useCalendar();
  const mine = useMyCampus();
  const [showAll, setShowAll] = useQueryState("all", parseAsBoolean.withDefault(false));
  if (viewer.kind === "public" && mine && !showAll) {
    return <MyCampusView campus={mine} onShowAll={() => setShowAll(true)} />;
  }
  return (
    <>
      {viewer.kind === "public" && mine && showAll && (
        <button
          type="button"
          onClick={() => setShowAll(null)}
          className="mb-4 inline-flex items-center gap-1.5 font-semibold text-crimson"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Back to my campus
        </button>
      )}
      <AllCampusesToday />
    </>
  );
}
