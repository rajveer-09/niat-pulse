// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, Download, MessageSquare } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import { overlaps } from "@/domain/dates";
import { formatDateRange, formatEventDates } from "@/domain/format";
import { eventStatus, STATUS_LABEL, toPublicStatus } from "@/domain/status";
import { type Category, CATEGORY_LABELS } from "@/domain/types";
import {
  useCalendar,
  useFilteredEvents,
  useFilters,
  useOpenEvent,
  useTabHref,
} from "@/features/calendar/context";
import { groupByWeek, type Period, periodRange, placeLabel } from "@/features/calendar/selectors";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { can } from "@/domain/permissions";
import { STATUS_GROUPS, statusGroup } from "@/features/calendar/event-groups";
import { relativeDay } from "@/features/calendar/universities";
import { askToConfirm } from "@/features/calendar/confirm-action";

import { EmptyState } from "./cards";
import { EventsSummary } from "./events-summary";
import { CompactBanner, PageTop } from "./page-banner";
import {
  BatchChip,
  CATEGORY_BG,
  CategoryDot,
  ExternalTag,
  Highlight,
  StatusPill,
} from "./primitives";
import { UNDO_LABEL } from "./undo-labels";

type SortKey = "date" | "university" | "batch" | "activity" | "type" | "status";
type WeekHeader = {
  kind: "header";
  label: string;
  count: number;
  /** Week rows only (not "Dates not fixed yet"). */
  week?: { start: string; end: string; thisWeek: boolean; byCategory: Record<Category, number> };
};
type Row = WeekHeader | { kind: "event"; event: PublicEvent };

const TYPE_ORDER: Category[] = ["academic", "cocurricular", "extracurricular", "holiday"];
const countByCategory = (events: readonly PublicEvent[]) => {
  const c = { academic: 0, cocurricular: 0, extracurricular: 0, holiday: 0 };
  for (const e of events) c[e.category]++;
  return c;
};

const PERIODS: { value: Period; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "horizon", label: "Next 3 months" },
];

const COLUMNS: { key: SortKey; label: string; className: string }[] = [
  { key: "date", label: "Dates", className: "w-36" },
  { key: "university", label: "University", className: "w-44" },
  { key: "batch", label: "Batch", className: "w-24" },
  { key: "activity", label: "Activity", className: "flex-1 min-w-0" },
  { key: "type", label: "Type", className: "w-40" },
  { key: "status", label: "Status", className: "w-48" },
];

/** §7.4 Events: the complete list. Public version: no remarks or Updated columns, no Excel export. */
/**
 * Every week of the period as one strip (user, 11 Nov 2026): dates, how many events and a bar of
 * their types. The week at the top of the list is lit; click a week to jump to it.
 */
function WeekStrip({
  weeks,
  current,
  onPick,
}: {
  weeks: (WeekHeader & { week: NonNullable<WeekHeader["week"]>; index: number })[];
  current: string | null;
  onPick: (index: number) => void;
}) {
  const max = Math.max(1, ...weeks.map((w) => w.count));
  return (
    <nav aria-label="Weeks" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ol className="flex gap-2">
        {weeks.map((w) => {
          const on = current === w.label;
          return (
            <li key={w.week.start} className="shrink-0">
              <button
                type="button"
                onClick={() => onPick(w.index)}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "flex w-40 flex-col gap-1.5 rounded-2xl border px-3.5 py-2.5 text-left transition-colors",
                  on
                    ? "border-[#E11D48] bg-[#E11D48]/10"
                    : "bg-surface shadow-rest hover:border-overlay/25",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-small font-bold text-ink">
                    {formatDateRange(w.week.start, w.week.end)}
                  </span>
                  {w.week.thisWeek && (
                    <span className="size-2 rounded-full bg-[#E11D48]" aria-label="This week" />
                  )}
                </span>
                <span className="text-[0.75rem] text-ink-2">
                  {w.count} {w.count === 1 ? "event" : "events"}
                </span>
                {/* How full the week is, split by type */}
                <span
                  aria-hidden
                  className="flex h-1.5 gap-px overflow-hidden rounded-full bg-overlay/[.08]"
                  style={{ width: `${Math.max(8, (w.count / max) * 100)}%` }}
                >
                  {TYPE_ORDER.map((c) =>
                    w.week.byCategory[c] ? (
                      <span
                        key={c}
                        className={CATEGORY_BG[c]}
                        style={{ flexGrow: w.week.byCategory[c] }}
                      />
                    ) : null,
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** §7.4: status can be changed in the row by roles allowed to. */
function StatusCell({ event }: { event: PublicEvent }) {
  const { today, actor, openEditor } = useCalendar();
  const pill = <StatusPill event={event} today={today} />;
  if (!can(actor, "mark_status", { scope: event.scope, universityIds: event.universityIds }))
    return pill;
  const started = !!event.startDate && event.startDate <= today && event.datePrecision === "day";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={"Change status of " + event.title}
          className="rounded-full hover:ring-2 hover:ring-border"
        >
          {pill}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {!event.recordedStatus && started && (
            <DropdownMenuItem onClick={() => askToConfirm({ kind: "done", event })}>
              Mark done…
            </DropdownMenuItem>
          )}
          {(!event.recordedStatus || event.recordedStatus === "done") && (
            <DropdownMenuItem onClick={() => openEditor({ kind: "didnt", eventId: event.id })}>
              {"Didn't happen…"}
            </DropdownMenuItem>
          )}
          {event.recordedStatus === "didnt_happen" && (
            <DropdownMenuItem
              onClick={() => openEditor({ kind: "didnt", eventId: event.id, reschedule: true })}
            >
              Reschedule…
            </DropdownMenuItem>
          )}
          {/* Undo at any time; the others ask first */}
          {event.recordedStatus === "done" && (
            <DropdownMenuItem onClick={() => askToConfirm({ kind: "undo", event })}>
              {UNDO_LABEL.done}…
            </DropdownMenuItem>
          )}
          {(event.recordedStatus === "didnt_happen" || event.recordedStatus === "rescheduled") && (
            <DropdownMenuItem onClick={() => askToConfirm({ kind: "undo", event })}>
              {UNDO_LABEL[event.recordedStatus]}…
            </DropdownMenuItem>
          )}
          {!event.recordedStatus && event.datePrecision !== "day" && (
            <DropdownMenuItem onClick={() => openEditor({ kind: "edit", eventId: event.id })}>
              Add dates…
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

export function EventsView() {
  const { today, data, universityName, internal, actor, meta } = useCalendar();
  const tabHref = useTabHref();
  const signedIn = !!internal;
  const canBulk = can(actor, "bulk_edit"); // ops and admin (§7.4 bulk actions)
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const now = new Date(today + "T12:00:00+05:30");
  const { filters, clearFilters, active: filtersActive } = useFilters();
  const events = useFilteredEvents();
  const [, openEvent] = useOpenEvent();
  const [period, setPeriod] = useQueryState(
    "period",
    parseAsStringLiteral(["week", "month", "horizon"] as const).withDefault("month"),
  );
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "date", dir: 1 });
  // Completed / not completed (user, 11 Nov 2026), kept in the address like the period
  const [group, setGroup] = useQueryState(
    "status",
    parseAsStringLiteral(STATUS_GROUPS).withOptions({ history: "replace" }),
  );

  const range = periodRange(period, today, data.horizon, data.weekStart);
  const exportParams = new URLSearchParams({ period });
  for (const [k, v] of Object.entries(filters))
    if (v !== null && v !== "") exportParams.set(k, String(v));
  const exportHref = "/app/events/export?" + exportParams.toString();
  const inPeriod = useMemo(
    () =>
      events.filter(
        (e) => !e.startDate || overlaps(e.startDate, e.endDate!, range.start, range.end),
      ),
    [events, range.start, range.end],
  );

  const listed = useMemo(
    () => (group ? inPeriod.filter((e) => statusGroup(e, today, signedIn) === group) : inPeriod),
    [inPeriod, group, today, signedIn],
  );

  const rows = useMemo<Row[]>(() => {
    const statusOf = (e: PublicEvent) =>
      STATUS_LABEL[toPublicStatus(eventStatus(e, { today }))].label;
    const value: Record<SortKey, (e: PublicEvent) => string | number> = {
      date: (e) => `${e.startDate ?? "9999"}${e.endDate ?? ""}`,
      university: (e) => placeLabel(e, universityName),
      batch: (e) => e.batch ?? 0,
      activity: (e) => e.title.toLowerCase(),
      type: (e) => CATEGORY_LABELS[e.category],
      status: statusOf,
    };
    const sorted = [...listed].sort((a, b) => {
      const va = value[sort.key](a);
      const vb = value[sort.key](b);
      const c = typeof va === "number" ? va - (vb as number) : String(va).localeCompare(String(vb));
      return c * sort.dir || a.title.localeCompare(b.title);
    });
    if (sort.key !== "date") return sorted.map((event) => ({ kind: "event", event }));
    const { weeks, undated } = groupByWeek(sorted, data.weekStart);
    const out: Row[] = [];
    const ordered = sort.dir === 1 ? weeks : [...weeks].reverse();
    for (const w of ordered) {
      const thisWeek = w.start <= today && today <= w.end;
      const label = `${thisWeek ? "This week · " : ""}${formatDateRange(w.start, w.end)}`;
      out.push({
        kind: "header",
        label,
        count: w.events.length,
        week: { start: w.start, end: w.end, thisWeek, byCategory: countByCategory(w.events) },
      });
      for (const event of w.events) out.push({ kind: "event", event });
    }
    if (undated.length) {
      out.push({ kind: "header", label: "Dates not fixed yet", count: undated.length });
      for (const event of undated) out.push({ kind: "event", event });
    }
    return out;
  }, [listed, sort, today, universityName, data.weekStart]);

  const weekRows = rows.flatMap((r, index) =>
    r.kind === "header" && r.week ? [{ ...r, week: r.week, index }] : [],
  );

  // Only the visible rows are drawn, so 2,000+ events stay smooth (§7.4)
  const listRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => setOffset(listRef.current?.offsetTop ?? 0), []);
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: (i) => (rows[i].kind === "header" ? 44 : 56),
    overscan: 12,
    scrollMargin: offset,
    // The top bar and the table's sticky heading sit over the top of the window
    scrollPaddingStart: 96,
  });
  const items = virtualizer.getVirtualItems();

  // Sticky label for the week currently at the top (derived on each scroll render)
  const scrollTop = virtualizer.scrollOffset ?? 0;
  let currentHeader: string | null = null;
  const firstVisible = items.find((i) => i.end > scrollTop + 120) ?? items[0];
  // Only once the list's own first header has scrolled away, so the label is never shown twice.
  if (firstVisible && scrollTop > offset - 160) {
    for (let i = firstVisible.index; i >= 0; i--) {
      const r = rows[i];
      if (r.kind === "header") {
        currentHeader = r.label;
        break;
      }
    }
  }

  // Choosing a status group takes you down to the events it shows (user, 12 Nov 2026)
  const listTopRef = useRef<HTMLDivElement>(null);
  const pickGroup = (g: (typeof STATUS_GROUPS)[number] | null) => {
    void setGroup(g);
    if (!g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      listTopRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
    );
  };

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: 1 }));

  return (
    <div className="flex flex-col gap-4">
      <PageTop
        banner={
          <CompactBanner
            eyebrow="Events"
            title={PERIODS.find((p) => p.value === period)?.label ?? "Events"}
            right={
              <span>
                <b>{inPeriod.length.toLocaleString("en-IN")}</b> of{" "}
                {data.events.length.toLocaleString("en-IN")} events
              </span>
            }
          />
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="sr-only">Events list</h2>
          <div
            role="radiogroup"
            aria-label="Period"
            className="flex gap-1 rounded-lg bg-surface-2 p-1"
          >
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={period === p.value}
                onClick={() => setPeriod(p.value === "month" ? null : p.value)}
                className={cn(
                  "rounded-md px-3 py-1 text-small font-medium",
                  period === p.value ? "bg-surface shadow-rest" : "text-ink-2 hover:text-ink",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-ink-2 tabular-nums">
            {data.events.length.toLocaleString("en-IN")} events · showing{" "}
            {listed.length.toLocaleString("en-IN")}
          </p>
          {signedIn && can(actor, "export_excel") && (
            <Button
              variant="outline"
              size="lg"
              nativeButton={false}
              render={<a href={exportHref} download />}
            >
              <Download aria-hidden /> Export to Excel
            </Button>
          )}
          {canBulk && (
            <Button
              variant={selecting ? "secondary" : "outline"}
              size="lg"
              aria-pressed={selecting}
              onClick={() => {
                setSelecting((x) => !x);
                setSelected(new Set());
              }}
            >
              {selecting ? "Done selecting" : "Select"}
            </Button>
          )}
        </div>
      </div>

      {inPeriod.length > 0 && (
        <EventsSummary
          events={inPeriod}
          today={today}
          team={signedIn}
          group={group}
          onGroup={pickGroup}
          attentionHref={
            signedIn
              ? (g) =>
                  g === "missed"
                    ? tabHref("/attention") + "#didnt-happen"
                    : g === "to_confirm"
                      ? tabHref("/attention") + "#to-confirm"
                      : null
              : undefined
          }
        />
      )}

      {/* Where a chosen status group scrolls to: the week strip and the list */}
      <div ref={listTopRef} aria-hidden className="-mb-4 scroll-mt-[calc(var(--header-h)+1rem)]" />

      {sort.key === "date" && weekRows.length > 1 && (
        <WeekStrip
          weeks={weekRows}
          current={currentHeader}
          onPick={(index) => virtualizer.scrollToIndex(index, { align: "start" })}
        />
      )}

      {listed.length === 0 && inPeriod.length > 0 ? (
        <EmptyState title="No events in this group for this period.">
          <button
            type="button"
            onClick={() => setGroup(null)}
            className="font-medium text-ink underline underline-offset-4"
          >
            Show all
          </button>
        </EmptyState>
      ) : inPeriod.length === 0 ? (
        filtersActive ? (
          <EmptyState
            title={
              filters.q
                ? `No university or activity matches “${filters.q}”.`
                : "Your filters hide everything in this period."
            }
          >
            {filters.q ? "Try a shorter word or " : ""}
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-ink underline underline-offset-4"
            >
              {filters.q ? "clear filters" : "Clear filters"}
            </button>
          </EmptyState>
        ) : (
          <EmptyState title="Nothing planned in this period.">Try “Next 3 months”.</EmptyState>
        )
      ) : (
        <div className="rounded-xl border bg-surface shadow-rest">
          <div className="sticky top-(--header-h) z-20 rounded-t-xl border-b bg-surface">
            <div role="row" className="hidden items-center gap-3 px-4 py-2 md:flex">
              {selecting && <span className="w-4" />}
              {COLUMNS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  role="columnheader"
                  aria-sort={
                    sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"
                  }
                  onClick={() => toggleSort(c.key)}
                  className={cn(
                    "flex items-center gap-1 text-left text-small font-semibold text-ink-3 hover:text-ink",
                    c.className,
                  )}
                >
                  {c.label}
                  {sort.key === c.key &&
                    (sort.dir === 1 ? (
                      <ArrowUp aria-hidden className="size-3.5" />
                    ) : (
                      <ArrowDown aria-hidden className="size-3.5" />
                    ))}
                </button>
              ))}
              {signedIn && (
                <>
                  <span className="w-10 text-small font-semibold text-ink-3" title="Remarks">
                    <MessageSquare aria-label="Remarks" className="size-4" />
                  </span>
                  <span className="w-20 text-small font-semibold text-ink-3">Updated</span>
                </>
              )}
            </div>
            {sort.key === "date" && currentHeader && (
              <div className="border-t bg-surface-2/70 px-4 py-1.5 text-small font-semibold tracking-wide text-ink-2 uppercase">
                {currentHeader}
              </div>
            )}
          </div>

          <div
            ref={listRef}
            role="rowgroup"
            className="relative tabular-nums"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {items.map((vi) => {
              const row = rows[vi.index];
              return (
                <div
                  key={vi.key}
                  data-index={vi.index}
                  ref={virtualizer.measureElement}
                  className="absolute inset-x-0"
                  style={{ transform: `translateY(${vi.start - offset}px)` }}
                >
                  {row.kind === "header" ? (
                    <div
                      className={cn(
                        "flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-l-4 bg-overlay/[.05] px-4 py-3",
                        row.week?.thisWeek ? "border-l-[#E11D48]" : "border-l-overlay/20",
                      )}
                    >
                      <span className="font-heading font-bold text-ink">
                        {row.week ? formatDateRange(row.week.start, row.week.end) : row.label}
                      </span>
                      {row.week?.thisWeek && (
                        <span className="rounded-full bg-[#E11D48] px-2 py-0.5 text-[0.6875rem] font-bold text-white">
                          This week
                        </span>
                      )}
                      <span className="text-small font-semibold text-ink-2">
                        {row.count} {row.count === 1 ? "event" : "events"}
                      </span>
                      {row.week && (
                        <span className="ml-auto flex flex-wrap items-center gap-3 text-small text-ink-2">
                          {TYPE_ORDER.filter((c) => row.week!.byCategory[c] > 0).map((c) => (
                            <span key={c} className="inline-flex items-center gap-1.5">
                              <CategoryDot category={c} />
                              {CATEGORY_LABELS[c]} {row.week!.byCategory[c]}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 border-b px-4 py-3 hover:bg-surface-2/60">
                      {selecting && (
                        <input
                          type="checkbox"
                          aria-label={"Select " + row.event.title}
                          className="size-4 shrink-0 accent-[var(--brand)]"
                          checked={selected.has(row.event.id)}
                          onChange={() => toggle(row.event.id)}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => openEvent(row.event.id)}
                        className="flex min-w-0 flex-1 flex-col gap-1 text-left md:flex-row md:items-center md:gap-3"
                      >
                        <span className="w-36 shrink-0 text-ink-2 tabular-nums max-md:text-small">
                          {formatEventDates(row.event)}
                        </span>
                        <span className="w-44 shrink-0 truncate font-medium">
                          <Highlight
                            text={placeLabel(row.event, universityName)}
                            query={filters.q}
                          />
                        </span>
                        <span className="w-24 shrink-0 max-md:hidden">
                          <BatchChip batch={row.event.batch} />
                        </span>
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="truncate">
                            <Highlight text={row.event.title} query={filters.q} />
                          </span>
                          {row.event.isExternal && <ExternalTag />}
                        </span>
                        <span className="flex w-40 shrink-0 items-center gap-2 text-ink-2 max-md:hidden">
                          <CategoryDot category={row.event.category} />
                          {CATEGORY_LABELS[row.event.category]}
                        </span>
                      </button>
                      <span className="w-48 shrink-0">
                        <StatusCell event={row.event} />
                      </span>
                      {signedIn && (
                        <>
                          <span className="w-10 shrink-0 text-small text-ink-2 tabular-nums max-md:hidden">
                            {meta(row.event.id)?.remarkCount || ""}
                          </span>
                          <span className="w-20 shrink-0 text-small text-ink-3 max-md:hidden">
                            {relativeDay(meta(row.event.id)?.updatedAt ?? null, now).replace(
                              /^./,
                              (c) => c.toUpperCase(),
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selecting && selected.size > 0 && (
        <div className="sticky bottom-20 z-30 mx-auto flex items-center gap-3 rounded-xl border bg-surface px-4 py-2 shadow-drawer md:bottom-6">
          <span className="font-medium tabular-nums">{selected.size} selected</span>
          <Button
            variant="brand"
            size="lg"
            onClick={() =>
              askToConfirm({
                kind: "bulk_done",
                ids: [...selected],
                onDone: () => setSelected(new Set()),
              })
            }
          >
            Mark done…
          </Button>
          <Button variant="ghost" size="lg" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}
    </div>
  );
}
