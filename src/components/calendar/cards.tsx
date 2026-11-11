// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import {
  BookOpen,
  Check,
  ChevronDown,
  Code,
  Layers,
  type LucideIcon,
  Star,
  Sun,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import { CountUp, m } from "@/components/motion";
import { diffDays, durationDays } from "@/domain/dates";
import { formatDateRange, formatEventDates, progressHint } from "@/domain/format";
import type { DayCard } from "@/domain/grouping";
import { type Category, CATEGORY_LABELS, type DateStr } from "@/domain/types";
import { useCalendar, useFilters, useOpenEvent } from "@/features/calendar/context";
import { type Checkpoint, dayCheckpoints, placeLabel } from "@/features/calendar/selectors";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import {
  CATEGORY_BG,
  CategoryDot,
  ExternalTag,
  Highlight,
  SectionTitle,
  StatusPill,
} from "./primitives";

/** Category icon on the card tile, and its colour (icons and bars only, never text: §16.2). */
export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  academic: BookOpen,
  cocurricular: Code,
  extracurricular: Star,
  holiday: Sun,
};
export const CATEGORY_TEXT: Record<Category, string> = {
  academic: "text-cat-academic",
  cocurricular: "text-cat-cocurricular",
  extracurricular: "text-cat-extracurricular",
  holiday: "text-cat-holiday",
};

/** Category colour as a border (the outline of today's checkpoint). */
const CATEGORY_BORDER: Record<Category, string> = {
  academic: "border-cat-academic",
  cocurricular: "border-cat-cocurricular",
  extracurricular: "border-cat-extracurricular",
  holiday: "border-cat-holiday",
};

/**
 * A multi-day event's checkpoints: one per day on a line that fills up to
 * today. Done days are filled with a tick, today is outlined, the rest are empty.
 */
function Checkpoints({
  points,
  reached,
  category,
  label,
}: {
  points: Checkpoint[];
  reached: number;
  category: Category;
  label: string;
}) {
  return (
    <span className="flex items-center gap-3">
      <span
        role="img"
        aria-label={label}
        className="relative flex flex-1 items-center justify-between"
      >
        {/* The line runs between the first and last checkpoint centres */}
        <span
          aria-hidden
          className="absolute inset-x-[0.4375rem] top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-overlay/[.1]"
        />
        <span
          aria-hidden
          className={cn(
            "absolute top-1/2 left-[0.4375rem] h-0.5 -translate-y-1/2 rounded-full",
            CATEGORY_BG[category],
          )}
          style={{ width: `calc((100% - 0.875rem) * ${reached})` }}
        />
        {points.map((p, i) => (
          <span
            key={i}
            aria-hidden
            className={cn(
              "relative grid size-3.5 shrink-0 place-items-center rounded-full border-2",
              p === "done" && cn("border-transparent text-canvas", CATEGORY_BG[category]),
              p === "today" && cn("bg-surface", CATEGORY_BORDER[category]),
              p === "upcoming" && "border-overlay/20 bg-surface",
            )}
          >
            {p === "done" && <Check className="size-2.5" strokeWidth={4} />}
            {p === "today" && <span className={cn("size-1 rounded-full", CATEGORY_BG[category])} />}
          </span>
        ))}
      </span>
      <span className="shrink-0 text-[0.75rem] text-ink-3">{label}</span>
    </span>
  );
}

/**
 * A soft wash of the category colour from the top-left corner, fading out by the middle. The
 * strength is --card-tint, lighter in the light theme.
 */
function cardTint(category: Category): React.CSSProperties {
  return {
    backgroundImage: `linear-gradient(150deg, color-mix(in srgb, var(--cat-${category}) var(--card-tint), transparent) 0%, transparent 55%)`,
  };
}

const cardBase =
  // A defined but quiet card: a clear edge, no lift
  "group relative flex w-full flex-col overflow-hidden rounded-[16px] border border-hairline bg-surface p-4 text-left shadow-[0_1px_2px_rgba(28,25,23,.04)] transition-colors duration-(--motion-quick) hover:border-overlay/20 dark:border-overlay/[.07] dark:bg-surface dark:shadow-none";

/**
 * §6.1 Event card (the simple card): category icon and word, the title,
 * the place, a thin bar for multi-day events, then dates and status. Flat: no glow or gradient.
 * Click opens the drawer.
 */
export function EventCard({
  event,
  day,
  hidePlace = false,
  index = 0,
}: {
  event: PublicEvent;
  day?: DateStr;
  hidePlace?: boolean;
  index?: number;
}) {
  const { today, universityName } = useCalendar();
  const { filters } = useFilters();
  const [, setOpen] = useOpenEvent();
  const ref = day ?? today;
  const hint = progressHint(event, ref);
  const tentative = event.datePrecision === "week";
  const Icon = CATEGORY_ICON[event.category];
  const place = placeLabel(event, universityName);
  const checkpoints = dayCheckpoints(event, ref);
  // How far through a multi-day event the day is (the thin bar)
  const total = event.startDate && event.endDate ? durationDays(event.startDate, event.endDate) : 1;
  const done =
    total > 1 && event.startDate
      ? Math.min(total, Math.max(0, diffDays(event.startDate, ref) + 1))
      : 0;
  return (
    <button
      type="button"
      onClick={() => setOpen(event.id)}
      className={cn(
        cardBase,
        "animate-rise gap-2.5",
        tentative && "outline-1 outline-overlay/15 outline-dashed",
      )}
      style={{ ...cardTint(event.category), animationDelay: `${Math.min(index, 9) * 30}ms` }}
      aria-label={`${event.title}, ${place}${event.batch !== null ? `, Batch ${event.batch}` : ""}, ${formatEventDates(event)}`}
    >
      <span className="flex items-center gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-overlay/[.06] py-1 pr-2.5 pl-2 text-[0.75rem] font-semibold text-ink-2">
          <Icon aria-hidden className={cn("size-3.5 shrink-0", CATEGORY_TEXT[event.category])} />
          <span className="truncate">
            {CATEGORY_LABELS[event.category]}
            {event.mode === "online" && " · online"}
          </span>
        </span>
        {/* The batch always shows, even when the card sits under its university's heading */}
        <span className="shrink-0 rounded-full border border-overlay/12 px-2.5 py-0.5 text-[0.75rem] font-semibold whitespace-nowrap text-ink-2">
          {event.batch !== null ? `Batch ${event.batch}` : "All batches"}
        </span>
        {event.isExternal && <ExternalTag />}
      </span>
      <span
        className="line-clamp-2 font-heading text-[1.0625rem] leading-snug font-bold tracking-[-0.01em] text-ink"
        title={event.title}
      >
        <Highlight text={event.title} query={filters.q} />
      </span>
      {!hidePlace && (
        <span className="min-w-0 truncate text-small text-ink-2">
          <Highlight text={place} query={filters.q} />
        </span>
      )}
      {checkpoints ? (
        <Checkpoints
          points={checkpoints.points}
          reached={checkpoints.reached}
          category={event.category}
          label={hint ?? `${total} days`}
        />
      ) : (
        total > 1 && (
          <span className="flex items-center gap-2.5">
            <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-overlay/[.08]">
              <span
                className={cn("block h-full rounded-full", CATEGORY_BG[event.category])}
                style={{ width: `${Math.round((done / total) * 100)}%` }}
              />
            </span>
            <span className="shrink-0 text-[0.75rem] text-ink-3">{hint ?? `${total} days`}</span>
          </span>
        )
      )}
      {/* The footer band: dates and status in a tinted strip across the bottom */}
      <span className="-mx-4 mt-auto -mb-4 flex flex-wrap items-center justify-between gap-2 border-t border-overlay/[.06] bg-overlay/[.015] px-4 py-2.5">
        <span className="text-small text-ink-2">{formatEventDates(event)}</span>
        <StatusPill event={event} today={today} day={day} />
      </span>
    </button>
  );
}

/** §6.8 Holidays at several campuses on one day: one card that opens to the list. */
export function HolidayGroupCard({
  card,
}: {
  card: Extract<DayCard<PublicEvent>, { kind: "holiday_group" }>;
}) {
  const { universityName, data } = useCalendar();
  const [open, setOpen] = useState(false);
  const count = card.allCampuses ? data.universities.length : card.universityIds.length;
  const names = card.universityIds.map(universityName).sort();
  const shown = card.allCampuses
    ? "All campuses"
    : names.length > 3
      ? `${names.slice(0, 3).join(", ")} +${names.length - 3}`
      : names.join(", ");
  return (
    <div className={cn(cardBase, "animate-rise p-0")} style={cardTint("holiday")}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full flex-col gap-1.5 p-4 text-left"
      >
        <span className="flex items-center gap-1.5 text-small text-ink-3">
          <CategoryDot category="holiday" /> Holiday
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className="font-heading text-card-title font-bold">{count} campuses off</span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 text-ink-3 transition-transform duration-(--motion-move)",
              open && "rotate-180",
            )}
          />
        </span>
        <span className="text-ink-2">{shown}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t text-small"
          >
            <div className="px-4 py-3">
              {card.events.flatMap((e) =>
                (e.scope === "all" ? ["All campuses"] : e.universityIds.map(universityName)).map(
                  (n) => (
                    <li key={`${e.id}-${n}`} className="flex justify-between gap-3 py-0.5">
                      <span className="font-medium">{n}</span>
                      <span className="text-right text-ink-2">{e.title}</span>
                    </li>
                  ),
                ),
              )}
            </div>
          </m.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DayCardView({
  card,
  day,
  hidePlace,
  index,
}: {
  card: DayCard<PublicEvent>;
  day?: DateStr;
  hidePlace?: boolean;
  index?: number;
}) {
  return card.kind === "event" ? (
    <EventCard event={card.event} day={day} hidePlace={hidePlace} index={index} />
  ) : (
    <HolidayGroupCard card={card} />
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">{children}</div>;
}

/** §6.7 "Running in the background": long-running and all-campus items in one line. */
export function BackgroundStrip({ events }: { events: PublicEvent[] }) {
  const { universityName } = useCalendar();
  const [, setOpen] = useOpenEvent();
  const [expanded, setExpanded] = useState(false);
  if (events.length === 0) return null;
  const [first, ...rest] = events;
  const describe = (e: PublicEvent) =>
    `${placeLabel(e, universityName).toLowerCase() === "all campuses" ? "all campuses" : placeLabel(e, universityName)} · until ${formatDateRange(e.endDate, e.endDate)}`;
  return (
    <section
      aria-label="Running in the background"
      className="rounded-2xl border border-dashed bg-surface"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
        <span className="flex items-center gap-1.5 text-small font-semibold tracking-wide text-ink-3 uppercase">
          <Layers aria-hidden className="size-3.5" /> Running in the background
        </span>
        <button
          type="button"
          onClick={() => setOpen(first.id)}
          className="flex min-w-0 items-center gap-2 text-left hover:underline"
        >
          <CategoryDot category={first.category} />
          <span className="truncate font-semibold">{first.title}</span>
          <span className="hidden truncate text-ink-2 sm:inline">· {describe(first)}</span>
        </button>
        {rest.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((x) => !x)}
            aria-expanded={expanded}
            className="ml-auto flex items-center gap-1 text-small font-semibold text-ink-2 hover:text-ink"
          >
            +{rest.length} more{" "}
            <ChevronDown
              aria-hidden
              className={cn("size-4 transition-transform", expanded && "rotate-180")}
            />
          </button>
        )}
      </div>
      {expanded && (
        <ul className="border-t px-4 py-2">
          {rest.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => setOpen(e.id)}
                className="flex w-full items-center gap-2 py-1.5 text-left hover:underline"
              >
                <CategoryDot category={e.category} />
                <span className="font-medium">{e.title}</span>
                <span className="truncate text-ink-2">· {describe(e)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** §6.4 KPI tile: label, big number (counts up once), one line of context. The whole tile is a link. */
export function KpiTile({
  label,
  value,
  context,
  href,
  tone,
  index = 0,
}: {
  label: string;
  value: number | ReactNode;
  context: ReactNode;
  href: string;
  tone?: "red";
  index?: number;
}) {
  return (
    <Link
      href={href}
      className="flex lift animate-rise flex-col gap-1 rounded-[20px] border bg-surface px-5 py-4 text-ink no-underline shadow-rest"
      style={{ animationDelay: `${140 + index * 30}ms` }}
    >
      <span className="text-small font-semibold tracking-[0.08em] text-ink-3 uppercase">
        {label}
      </span>
      <span
        className={cn("font-heading text-kpi font-black", tone === "red" && "text-status-red-fg")}
      >
        {typeof value === "number" ? <CountUp value={value} /> : value}
      </span>
      <span className="text-ink-2">{context}</span>
    </Link>
  );
}

/** §4 rule 7: every empty state says why and offers the next step. */
export function EmptyState({
  title,
  children,
  icon,
}: {
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[20px] border border-dashed bg-surface px-6 py-10 text-center">
      {icon ?? (
        <svg
          aria-hidden
          width="44"
          height="44"
          viewBox="0 0 44 44"
          fill="none"
          className="text-crimson/70"
        >
          <rect x="6" y="9" width="32" height="28" rx="7" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M6 17h32M15 5v7M29 5v7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="22" cy="27" r="3" fill="#FB7185" />
        </svg>
      )}
      <p className="font-heading text-card-title font-bold">{title}</p>
      {children && <div className="text-ink-2">{children}</div>}
    </div>
  );
}

export function SectionHeading({
  id,
  children,
  action,
}: {
  id?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 id={id} className="font-heading text-section font-black">
        {children}
      </h2>
      {action}
    </div>
  );
}

export { SectionTitle };
