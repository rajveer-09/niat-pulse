// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useMemo, useState } from "react";

import { formatDateRange, plural } from "@/domain/format";
import { type Category, CATEGORY_LABELS } from "@/domain/types";
import { useCalendar, useFilters, useOpenEvent } from "@/features/calendar/context";
import { monthTable } from "@/features/calendar/month-table";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { SectionTitle } from "./cards";
import { CATEGORY_BG, CategoryDot } from "./primitives";

const TYPES: Category[] = ["academic", "cocurricular", "extracurricular", "holiday"];
const FIRST = 12;

/**
 * Under the Month grid (user, 11 Nov 2026): the month's events by type with their dates, as a
 * table. Tabs pick a type; the same activity on the same dates at several campuses is one row.
 */
export function MonthTable({
  events,
  start,
  end,
  monthName,
}: {
  events: readonly PublicEvent[];
  start: string;
  end: string;
  monthName: string;
}) {
  const { universityName } = useCalendar();
  const { filters } = useFilters();
  const [, openEvent] = useOpenEvent();
  const [tab, setTab] = useState<Category | "all">("all");
  const [all, setAll] = useState(false);
  const rows = useMemo(() => monthTable(events, start, end), [events, start, end]);
  const counts = useMemo(() => {
    const c = { academic: 0, cocurricular: 0, extracurricular: 0, holiday: 0 };
    for (const r of rows) c[r.category]++;
    return c;
  }, [rows]);
  const shown = tab === "all" ? rows : rows.filter((r) => r.category === tab);
  const visible = all ? shown : shown.slice(0, FIRST);
  const oneCampus = !!filters.uni;

  const where = (r: (typeof rows)[number]) =>
    r.allCampuses
      ? "All campuses"
      : r.campuses.length === 1
        ? universityName(r.campuses[0])
        : plural(r.campuses.length, "campus", "campuses");

  return (
    <section aria-labelledby="month-table" className="flex flex-col gap-2">
      <SectionTitle>
        <span id="month-table">{monthName} by type</span>
      </SectionTitle>
      <div className="border-hairline overflow-hidden rounded-[16px] border bg-surface dark:border-overlay/[.07]">
        <div
          role="tablist"
          aria-label="Type"
          className="flex gap-1 overflow-x-auto border-b border-overlay/[.07] p-2"
        >
          {(["all", ...TYPES] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                setAll(false);
              }}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-small font-semibold transition-colors",
                tab === t
                  ? "bg-ink text-canvas"
                  : "text-ink-2 hover:bg-overlay/[.06] hover:text-ink",
              )}
            >
              {t !== "all" && (
                <span aria-hidden className={cn("size-2 rounded-full", CATEGORY_BG[t])} />
              )}
              {t === "all" ? "All" : CATEGORY_LABELS[t]}
              <span className="tabular-nums opacity-70">
                {t === "all" ? rows.length : counts[t]}
              </span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="px-4 py-6 text-ink-2">Nothing of this type in {monthName}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-small">
              <thead className="text-ink-3">
                <tr className="border-b border-overlay/[.07]">
                  <th className="px-4 py-2 font-semibold">Dates</th>
                  <th className="px-4 py-2 font-semibold">Activity</th>
                  {tab === "all" && <th className="px-4 py-2 font-semibold">Type</th>}
                  {!oneCampus && <th className="px-4 py-2 font-semibold">Where</th>}
                  <th className="px-4 py-2 font-semibold">Batch</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr
                    key={r.key}
                    onClick={() => openEvent(r.firstId)}
                    className="cursor-pointer border-b border-overlay/[.05] last:border-0 hover:bg-overlay/[.04]"
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap text-ink-2 tabular-nums">
                      {formatDateRange(r.startDate, r.endDate)}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEvent(r.firstId);
                        }}
                        className="text-left font-semibold text-ink hover:underline"
                      >
                        {r.title}
                      </button>
                      {r.tentative && (
                        <span className="ml-2 rounded-full bg-status-amber-bg px-2 py-0.5 text-[0.6875rem] font-semibold text-status-amber-fg">
                          Tentative
                        </span>
                      )}
                    </td>
                    {tab === "all" && (
                      <td className="px-4 py-2.5 whitespace-nowrap text-ink-2">
                        <span className="inline-flex items-center gap-1.5">
                          <CategoryDot category={r.category} />
                          {CATEGORY_LABELS[r.category]}
                        </span>
                      </td>
                    )}
                    {!oneCampus && <td className="px-4 py-2.5 text-ink-2">{where(r)}</td>}
                    <td className="px-4 py-2.5 whitespace-nowrap text-ink-2">
                      {r.batches.length === 0
                        ? "All batches"
                        : r.batches.length === 1
                          ? `Batch ${r.batches[0]}`
                          : `Batches ${r.batches.join(", ")}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {shown.length > FIRST && (
          <button
            type="button"
            onClick={() => setAll((a) => !a)}
            className="w-full border-t border-overlay/[.07] px-4 py-2.5 text-left text-small font-semibold text-ink-2 hover:text-ink"
          >
            {all ? "Show fewer" : `Show all ${shown.length}`}
          </button>
        )}
      </div>
    </section>
  );
}
