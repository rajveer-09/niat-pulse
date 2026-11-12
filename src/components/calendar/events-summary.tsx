// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { type Category, CATEGORY_LABELS } from "@/domain/types";
import {
  categoryCounts,
  STATUS_GROUP_LABEL,
  STATUS_GROUPS,
  type StatusGroup,
  statusGroupCounts,
} from "@/features/calendar/event-groups";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { STATUS_ICON } from "./icons";
import { CATEGORY_BG } from "./primitives";

const GROUP_ICON: Record<StatusGroup, LucideIcon> = {
  coming: STATUS_ICON.upcoming,
  ongoing: STATUS_ICON.ongoing,
  completed: STATUS_ICON.done,
  to_confirm: STATUS_ICON.awaiting_confirmation,
  missed: STATUS_ICON.didnt_happen,
};
/** The status colours the rest of the app uses for these states (always with icon and word). */
const GROUP_TONE: Record<StatusGroup, string> = {
  coming: "text-ink-2",
  ongoing: "text-status-green",
  completed: "text-status-green",
  to_confirm: "text-status-amber",
  missed: "text-status-red",
};
/** "29%", or "Under 1%" for a few, never a misleading 0%. */
const share = (n: number, of: number) => {
  const pct = of > 0 ? (n / of) * 100 : 0;
  return n > 0 && pct < 1 ? "Under 1%" : `${Math.round(pct)}%`;
};
const TYPES: Category[] = ["academic", "cocurricular", "extracurricular", "holiday"];

/**
 * The Events page summary (user, 11 Nov 2026): the period's events split into completed and not
 * completed groups (click one to show only those), and how many of each type.
 */
export function EventsSummary({
  events,
  today,
  team,
  group,
  onGroup,
  attentionHref,
}: {
  events: readonly PublicEvent[];
  today: string;
  team: boolean;
  group: StatusGroup | null;
  onGroup: (g: StatusGroup | null) => void;
  /** Team: a group that lives in Needs attention links there instead of filtering (user, 12 Nov 2026). */
  attentionHref?: (g: StatusGroup) => string | null;
}) {
  const counts = useMemo(() => statusGroupCounts(events, today, team), [events, today, team]);
  const types = useMemo(() => categoryCounts(events), [events]);
  const groups = STATUS_GROUPS.filter((g) => team || g !== "to_confirm");
  const maxType = Math.max(1, ...TYPES.map((t) => types[t]));

  return (
    <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="by-status" className="flex flex-col gap-2">
        <h2 id="by-status" className="sr-only">
          By status
        </h2>
        <div
          className={cn(
            "grid grid-cols-2 gap-2.5 sm:grid-cols-3",
            team ? "lg:grid-cols-5" : "lg:grid-cols-4",
          )}
        >
          {groups.map((g) => {
            const Icon = GROUP_ICON[g];
            const on = group === g;
            const href = attentionHref?.(g) ?? null;
            const tile =
              "flex flex-col gap-1 rounded-2xl border px-4 py-3 text-left transition-colors";
            const body = (
              <>
                <span className="inline-flex items-center gap-1.5 text-small font-semibold text-ink-2">
                  <Icon aria-hidden className={cn("size-4", GROUP_TONE[g])} />
                  {STATUS_GROUP_LABEL[g]}
                  {href && <ArrowUpRight aria-hidden className="ml-auto size-4 text-ink-3" />}
                </span>
                <b className="font-display text-[1.75rem] leading-tight font-black text-ink tabular-nums">
                  {counts[g].toLocaleString("en-IN")}
                </b>
                <span className="text-[0.75rem] text-ink-3">
                  {href
                    ? "See in Needs attention"
                    : `${share(counts[g], events.length)} of this period`}
                </span>
              </>
            );
            if (href)
              return (
                <Link
                  key={g}
                  href={href}
                  className={cn(tile, "bg-surface shadow-rest hover:border-overlay/25")}
                >
                  {body}
                </Link>
              );
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() => onGroup(on ? null : g)}
                className={cn(
                  tile,
                  on
                    ? "border-[#E11D48] bg-[#E11D48]/10"
                    : "bg-surface shadow-rest hover:border-overlay/25",
                )}
              >
                {body}
              </button>
            );
          })}
        </div>
        {group && (
          <p className="text-small text-ink-2">
            Showing only “{STATUS_GROUP_LABEL[group]}” ·{" "}
            <button
              type="button"
              onClick={() => onGroup(null)}
              className="font-semibold text-ink underline underline-offset-4"
            >
              Show all
            </button>
          </p>
        )}
      </section>

      <section
        aria-labelledby="by-type"
        className="rounded-2xl border bg-surface px-4 py-3.5 shadow-rest"
      >
        <h2 id="by-type" className="mb-2.5 font-heading font-bold text-ink">
          By type
        </h2>
        <ul className="flex flex-col gap-2">
          {TYPES.map((t) => (
            <li key={t} className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-small">
              <span className="truncate text-ink-2">{CATEGORY_LABELS[t]}</span>
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn("h-2.5 rounded-r-[4px]", CATEGORY_BG[t])}
                  style={{ width: `${types[t] ? Math.max(2, (types[t] / maxType) * 100) : 0}%` }}
                />
                <span className="shrink-0 font-semibold text-ink tabular-nums">
                  {types[t].toLocaleString("en-IN")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
