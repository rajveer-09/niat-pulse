// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, Download, MessageSquare } from "lucide-react";
import dynamic from "next/dynamic";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import { overlaps } from "@/domain/dates";
import { formatDateRange, formatEventDates } from "@/domain/format";
import { eventStatus, STATUS_LABEL, toPublicStatus } from "@/domain/status";
import { CATEGORY_LABELS } from "@/domain/types";
import {
  useCalendar,
  useFilteredEvents,
  useFilters,
  useOpenEvent,
} from "@/features/calendar/context";
import { hasActiveFilters } from "@/features/calendar/filters";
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
import { relativeDay } from "@/features/calendar/universities";
import { useEventActions } from "@/features/calendar/use-event-actions";

import { EmptyState } from "./cards";
import { CompactBanner, PageTop } from "./page-banner";
import { BatchChip, CategoryDot, ExternalTag, Highlight, StatusPill } from "./primitives";
import { UNDO_LABEL } from "./undo-labels";

// Signed-in only, so loaded on demand
const UndoStatusDialog = dynamic(() => import("./undo-status").then((m) => m.UndoStatusDialog));

type SortKey = "date" | "university" | "batch" | "activity" | "type" | "status";
type Row = { kind: "header"; label: string; count: number } | { kind: "event"; event: PublicEvent };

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
/** §7.4: status can be changed in the row by roles allowed to. */
function StatusCell({ event }: { event: PublicEvent }) {
  const { today, actor, openEditor } = useCalendar();
  const actions = useEventActions();
  const [asking, setAsking] = useState(false);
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
            <DropdownMenuItem onClick={() => actions.markDone(event)}>Mark done</DropdownMenuItem>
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
            <DropdownMenuItem onClick={() => actions.undoStatus(event)}>
              {UNDO_LABEL.done}
            </DropdownMenuItem>
          )}
          {(event.recordedStatus === "didnt_happen" || event.recordedStatus === "rescheduled") && (
            <DropdownMenuItem onClick={() => setAsking(true)}>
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
      {asking && <UndoStatusDialog event={event} open={asking} onClose={() => setAsking(false)} />}
    </>
  );
}

export function EventsView() {
  const { today, data, universityName, internal, actor, meta } = useCalendar();
  const signedIn = !!internal;
  const canBulk = can(actor, "bulk_edit"); // ops and admin (§7.4 bulk actions)
  const actions = useEventActions();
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
  const { filters, clearFilters } = useFilters();
  const events = useFilteredEvents();
  const [, openEvent] = useOpenEvent();
  const [period, setPeriod] = useQueryState(
    "period",
    parseAsStringLiteral(["week", "month", "horizon"] as const).withDefault("month"),
  );
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "date", dir: 1 });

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
    const sorted = [...inPeriod].sort((a, b) => {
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
      const label = `${w.start <= today && today <= w.end ? "This week · " : ""}${formatDateRange(w.start, w.end)}`;
      out.push({ kind: "header", label, count: w.events.length });
      for (const event of w.events) out.push({ kind: "event", event });
    }
    if (undated.length) {
      out.push({ kind: "header", label: "Dates not fixed yet", count: undated.length });
      for (const event of undated) out.push({ kind: "event", event });
    }
    return out;
  }, [inPeriod, sort, today, universityName, data.weekStart]);

  // Only the visible rows are drawn, so 2,000+ events stay smooth (§7.4)
  const listRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => setOffset(listRef.current?.offsetTop ?? 0), []);
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: (i) => (rows[i].kind === "header" ? 44 : 56),
    overscan: 12,
    scrollMargin: offset,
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
            {inPeriod.length.toLocaleString("en-IN")}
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

      {inPeriod.length === 0 ? (
        hasActiveFilters(filters) ? (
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
                    <div className="flex items-center gap-3 border-b bg-surface-2/40 px-4 py-3 text-small font-semibold tracking-wide text-ink-2 uppercase">
                      {row.label}
                      <span className="font-normal normal-case">{row.count}</span>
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
                            {relativeDay(meta(row.event.id)?.updatedAt ?? null, now)}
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
            onClick={async () => {
              if (await actions.bulkMarkDone([...selected])) setSelected(new Set());
            }}
          >
            Mark done
          </Button>
          <Button variant="ghost" size="lg" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}
    </div>
  );
}
