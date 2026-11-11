// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { Share2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { addDays } from "@/domain/dates";
import { formatDayWithWeekday, formatEventDates } from "@/domain/format";
import { appliesToBatch, CATEGORY_LABELS, coversUniversity } from "@/domain/types";
import { useCalendar } from "@/features/calendar/context";
import { CHOOSE_CAMPUS_HREF } from "@/features/calendar/campus-link";
import type { MyCampus } from "@/features/calendar/my-campus";
import { dayLabel, eventsOnDay } from "@/features/calendar/selectors";
import { longWeekends, nextExam, nextHoliday } from "@/features/calendar/student";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { campusInitials } from "./campus-picker";
import { CardGrid, EmptyState, EventCard, SectionHeading } from "./cards";
import { BannerWash, bannerHover, HeroPattern, trackBannerPointer } from "./page-banner";
import { CATEGORY_BG } from "./primitives";

// A one-second clock shared by every countdown (null on the server, so nothing mismatches)
let clockNow = Date.now();
const clockListeners = new Set<() => void>();
let clockTimer: number | undefined;
function subscribeClock(fn: () => void) {
  clockListeners.add(fn);
  if (clockTimer === undefined)
    clockTimer = window.setInterval(() => {
      clockNow = Date.now();
      for (const l of clockListeners) l();
    }, 1000);
  return () => {
    clockListeners.delete(fn);
    if (clockListeners.size === 0) {
      window.clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };
}
const useNow = () =>
  useSyncExternalStore(
    subscribeClock,
    () => clockNow,
    () => null,
  );

/** Counts down to the start of an event's first day (in IST). */
function NextUpCard({ event }: { event: PublicEvent }) {
  const now = useNow();
  const target = Date.parse(`${event.startDate}T00:00:00+05:30`);
  const left = now === null ? null : Math.max(0, Math.floor((target - now) / 1000));
  const parts =
    left === null
      ? ["--", "--", "--"]
      : [
          Math.floor(left / 86400),
          Math.floor((left % 86400) / 3600),
          Math.floor((left % 3600) / 60),
        ].map((v) => String(v).padStart(2, "0"));
  return (
    <div
      className="relative mx-auto w-full max-w-[480px] min-w-0 flex-[1_1_380px] animate-rise"
      style={{ animationDelay: "120ms" }}
    >
      <section
        aria-label="Next up"
        className="relative rounded-[20px] border border-overlay/[.08] bg-overlay/[.025] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between">
          <span className="text-small font-bold tracking-[0.14em] text-gold-soft uppercase">
            Next up
          </span>
          <span className="rounded-full bg-overlay/[.07] px-2.5 py-0.5 text-small text-ink-2">
            {CATEGORY_LABELS[event.category]}
          </span>
        </div>
        <p className="mt-1.5 font-heading text-[1.5rem] leading-tight font-bold text-ink">
          {event.title}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2.5" role="timer" aria-live="off">
          {["days", "hrs", "mins"].map((l, i) => (
            <span
              key={l}
              className="flex flex-col items-center rounded-[18px] bg-overlay/[.06] py-3"
            >
              <b className="font-display text-[2.5rem] leading-none font-black text-[#BE123C] tabular-nums dark:text-[#FB7185]">
                {parts[i]}
              </b>
              <span className="mt-1 text-[0.6875rem] tracking-[0.1em] text-ink-2 uppercase">
                {l}
              </span>
            </span>
          ))}
        </div>
        <p className="mt-4 text-small text-ink-2">
          Starts {formatDayWithWeekday(event.startDate!)}
        </p>
      </section>
    </div>
  );
}

function Tile({
  label,
  tone,
  value,
  detail,
}: {
  label: string;
  tone: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="flex lift flex-col gap-1 rounded-[22px] border bg-surface px-5.5 py-5">
      <span className={cn("text-[0.75rem] font-bold tracking-[0.12em] uppercase", tone)}>
        {label}
      </span>
      <b className="font-display text-[1.75rem] leading-tight font-black tracking-[-0.02em] text-ink">
        {value}
      </b>
      <span className="text-ink-2">{detail}</span>
    </div>
  );
}

// After a "·" it reads as its own phrase, so it starts with a capital (user, 11 Nov 2026)
const inWords = (n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);

/** "My campus" home for students (UI_REVAMP_PLAN.md §4, live design). */
export function MyCampusView({ campus }: { campus: MyCampus }) {
  const { data, today, universityBySlug } = useCalendar();
  const uni = universityBySlug.get(campus.slug);
  const mine = useMemo(
    () =>
      data.events.filter(
        (e) =>
          coversUniversity(e, campus.slug) &&
          (campus.batch === null || appliesToBatch(e, campus.batch)),
      ),
    [data.events, campus],
  );
  const todays = useMemo(
    () => eventsOnDay(mine, today).filter((e) => e.category !== "holiday"),
    [mine, today],
  );
  // Today and the six days after it, for the week board
  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((date, i) => ({
        date,
        // A tentative week-only item shows once (first day it appears), not on every column
        items: eventsOnDay(mine, date).filter(
          (e) => e.datePrecision !== "week" || i === 0 || e.startDate === date,
        ),
      })),
    [mine, today],
  );
  const nextUp = useMemo(
    () =>
      mine
        .filter((e) => e.startDate && e.startDate > today && e.datePrecision === "day")
        .sort((a, b) => (a.startDate! < b.startDate! ? -1 : 1))[0] ?? null,
    [mine, today],
  );
  const holiday = nextHoliday(mine, today);
  const exam = nextExam(mine, today, campus.slug, campus.batch);
  const breaks = useMemo(
    () =>
      uni
        ? longWeekends(mine, campus.slug, uni.workingDays, today, data.horizon.end).slice(0, 4)
        : [],
    [mine, campus.slug, uni, today, data.horizon.end],
  );

  if (!uni) {
    return (
      <EmptyState title="That campus isn't on the calendar any more.">
        <Link
          href={CHOOSE_CAMPUS_HREF}
          className="font-semibold text-crimson underline underline-offset-4"
        >
          Choose your campus again
        </Link>
      </EmptyState>
    );
  }

  const upcoming = week.slice(1);
  // Each event once, on its first day in the next 6 days (user, 11 Nov 2026: list them on the card)
  const weekList = (() => {
    const seen = new Map<string, { event: PublicEvent; date: string }>();
    for (const d of upcoming)
      for (const e of d.items) if (!seen.has(e.id)) seen.set(e.id, { event: e, date: d.date });
    return [...seen.values()];
  })();
  const weekCount = weekList.length;
  const year = campus.batch ? Number(today.slice(0, 4)) - campus.batch + 1 : null;
  const where = [uni.city, uni.state].filter(Boolean).join(", ");

  const shareWeek = async () => {
    const lines = upcoming
      .filter((d) => d.items.length)
      .map(
        (d) =>
          `${formatDayWithWeekday(d.date)}: ${d.items
            .map((e: PublicEvent) => e.title)
            .slice(0, 3)
            .join(", ")}`,
      );
    const text = `${uni.name}${campus.batch ? ` · Batch ${campus.batch}` : ""} · this week\n${lines.join("\n") || "Nothing planned this week."}\n\n${window.location.href.split("?")[0]}`;
    try {
      if (navigator.share) await navigator.share({ title: `${uni.name} this week`, text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("Your week is copied. Paste it into WhatsApp.");
      }
    } catch {
      /* the person closed the share sheet */
    }
  };

  return (
    <div className="flex flex-col gap-9">
      <section
        aria-label="My campus"
        onPointerMove={trackBannerPointer}
        className={cn(
          "on-dark relative flex flex-wrap items-center gap-x-10 gap-y-8 overflow-hidden rounded-[24px] bg-hero px-5 py-6 sm:px-8 sm:py-8 dark:bg-banner-live",
          bannerHover,
        )}
      >
        <HeroPattern />
        <BannerWash />
        <span
          aria-hidden
          className="pointer-events-none absolute -right-4 -bottom-10 max-w-full overflow-hidden font-display text-[7rem] leading-none font-black tracking-[-0.05em] whitespace-nowrap text-transparent uppercase select-none [-webkit-text-stroke:1.5px_color-mix(in_srgb,var(--overlay)_7%,transparent)] sm:text-[14rem]"
        >
          {uni.name.split(" ")[0]}
        </span>
        <div className="relative flex min-w-0 flex-[1_1_520px] animate-rise flex-col gap-5">
          <div className="flex items-center gap-3.5">
            <span className="grid size-16 shrink-0 place-items-center rounded-[20px] bg-[#BE123C] font-display text-[1.375rem] font-black text-white">
              {campusInitials(uni.name)}
            </span>
            <span className="flex flex-col leading-snug">
              <span className="text-[0.75rem] font-bold tracking-[0.14em] text-gold-soft uppercase">
                Your campus
              </span>
              <span className="text-ink-3">
                {[
                  where,
                  campus.batch
                    ? `Batch ${campus.batch}${year && year >= 1 && year <= 5 ? ` (${["1st", "2nd", "3rd", "4th", "5th"][year - 1]} year)` : ""}`
                    : "All batches",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
          </div>
          <h1 className="font-display text-[2.5rem] leading-[0.95] font-black tracking-[-0.045em] text-ink sm:text-[3.75rem]">
            {uni.name}
          </h1>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={shareWeek}
              className="inline-flex h-13 items-center gap-2.5 rounded-full bg-[#E11D48] px-6 text-[1rem] font-bold text-white transition-transform hover:-translate-y-0.5 hover:bg-[#EF2D57]"
            >
              <Share2 aria-hidden className="size-4.5" /> Share my week
            </button>
            <Link
              href={CHOOSE_CAMPUS_HREF}
              className="inline-flex h-13 items-center rounded-full border bg-surface/60 px-5.5 font-semibold text-ink no-underline transition-colors hover:bg-surface"
            >
              Change campus
            </Link>
          </div>
        </div>
        {nextUp && <NextUpCard event={nextUp} />}
      </section>

      <section aria-labelledby="today-mine">
        <SectionHeading id="today-mine">Today at {uni.name}</SectionHeading>
        {todays.length === 0 ? (
          <EmptyState title={`Nothing at ${uni.name} today.`}>
            {holiday && holiday.inDays === 0 ? `It's ${holiday.titles[0]}.` : "Enjoy the day."}
          </EmptyState>
        ) : (
          <CardGrid>
            {todays.map((e, i) => (
              <EventCard key={e.id} event={e} hidePlace index={i} />
            ))}
          </CardGrid>
        )}
      </section>

      {/* Only cards with something to say (user, 11 Nov 2026), after today's list */}
      {(() => {
        const tiles = [
          exam && (
            <Tile
              key="exam"
              label="Next exam"
              tone="text-[#1D4ED8] dark:text-[#93C5FD]"
              value={`${exam.event.title} · ${inWords(exam.inDays)}`}
              detail={formatEventDates(exam.event)}
            />
          ),
          holiday && (
            <Tile
              key="holiday"
              label="Next holiday"
              tone="text-[#0F766E] dark:text-[#5EEAD4]"
              value={`${holiday.titles[0]} · ${inWords(holiday.inDays)}`}
              detail={formatDayWithWeekday(holiday.date)}
            />
          ),
          weekCount > 0 && (
            <Tile
              key="week"
              label="This week"
              tone="text-status-green-fg"
              value={`${weekCount} ${weekCount === 1 ? "Event" : "Events"}`}
              detail="In the next 6 days"
            />
          ),
        ].filter(Boolean);
        if (tiles.length === 0) return null;
        return (
          <div
            className="grid animate-rise gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
            style={{ animationDelay: "180ms" }}
          >
            {tiles}
          </div>
        );
      })()}

      <section aria-labelledby="week-mine">
        <SectionHeading id="week-mine">
          Your week <span className="text-ink-3">· {weekCount} coming up</span>
        </SectionHeading>
        <ol className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-7 sm:overflow-visible sm:px-0">
          {week.map((d, i) => {
            const { weekday, day } = dayLabel(d.date);
            return (
              <li
                key={d.date}
                className={cn(
                  "flex min-h-44 w-40 shrink-0 animate-rise snap-start flex-col gap-2 rounded-[20px] p-3.5 sm:w-auto",
                  i === 0
                    ? "border border-[#E11D48]/35 bg-[#E11D48]/12"
                    : "border bg-overlay/[.03]",
                )}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <span className="flex items-baseline justify-between">
                  <span
                    className={cn(
                      "text-[0.75rem] font-bold tracking-[0.1em] uppercase",
                      i === 0 ? "text-[#BE123C] dark:text-[#FB7185]" : "text-ink-3",
                    )}
                  >
                    {i === 0 ? "Today" : weekday}
                  </span>
                  <b className="font-display text-[1.375rem] font-black text-ink">{day}</b>
                </span>
                {d.items.length === 0 ? (
                  <span className="text-small text-ink-3">Nothing planned</span>
                ) : (
                  d.items.slice(0, 4).map((e) => (
                    <span
                      key={e.id}
                      className="flex items-start gap-1.5 rounded-[10px] bg-overlay/[.05] px-2 py-1.5 text-[0.8125rem] leading-snug font-semibold text-ink"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "mt-1.5 size-1.5 shrink-0 rounded-full",
                          CATEGORY_BG[e.category],
                        )}
                      />
                      <span className="min-w-0">
                        {e.title}
                        {e.datePrecision === "week" && (
                          <span className="font-normal text-ink-3"> (tentative)</span>
                        )}
                      </span>
                    </span>
                  ))
                )}
                {d.items.length > 4 && (
                  <span className="text-small text-ink-3">+{d.items.length - 4} more</span>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Skipped when there are none (user, 11 Nov 2026) */}
      {breaks.length > 0 && (
        <section aria-labelledby="breaks">
          <SectionHeading id="breaks">Long weekends this term</SectionHeading>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {breaks.map((b) => (
              <li
                key={b.start}
                className="flex items-center gap-3 rounded-2xl border bg-surface px-3.5 py-3"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-2 font-heading text-lg font-black text-gold-soft">
                  {b.days}
                </span>
                <span className="flex flex-col">
                  <b className="font-semibold">
                    {formatDayWithWeekday(b.start)} – {formatDayWithWeekday(b.end)}
                  </b>
                  <span className="text-[0.8125rem] text-ink-2">
                    {b.holidays.join(", ")} · {b.days} days off
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
