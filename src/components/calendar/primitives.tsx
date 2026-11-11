// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import { formatDateRange } from "@/domain/format";
import {
  eventStatus,
  STATUS_LABEL,
  STATUS_TONE,
  type StatusTone,
  toPublicStatus,
} from "@/domain/status";
import type { Category, DateStr } from "@/domain/types";
import { useCalendar } from "@/features/calendar/context";
import { highlightParts } from "@/features/calendar/filters";
import type { PublicEvent } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

import { STATUS_ICON } from "./icons";

/** §16.2 category colours: stripes, dots and bars only, never text. */
export const CATEGORY_BG: Record<Category, string> = {
  academic: "bg-cat-academic",
  cocurricular: "bg-cat-cocurricular",
  extracurricular: "bg-cat-extracurricular",
  holiday: "bg-cat-holiday",
};

export function CategoryDot({ category, className }: { category: Category; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2 shrink-0 rounded-full", CATEGORY_BG[category], className)}
    />
  );
}

const TONE_CLASS: Record<StatusTone, string> = {
  green: "bg-status-green-bg text-status-green-fg",
  amber: "bg-status-amber-bg text-status-amber-fg",
  red: "bg-status-red-bg text-status-red-fg",
  grey: "bg-status-grey-bg text-status-grey-fg",
};

/**
 * §6.2 status pill: icon + word + colour, always together. Public wording (§13.1): "Awaiting
 * confirmation" shows as "Ended".
 */
export function StatusPill({
  event,
  today,
  day,
  className,
}: {
  event: PublicEvent;
  today: DateStr;
  day?: DateStr;
  className?: string;
}) {
  const { viewer } = useCalendar();
  const raw = eventStatus(event, { today, day });
  // Public viewers see "Ended" for the internal "Awaiting confirmation" step (§6.2).
  const status = viewer.kind === "public" ? toPublicStatus(raw) : raw;
  const { label } = STATUS_LABEL[status];
  const Icon = STATUS_ICON[status];
  const dashed = status === "tentative" || status === "dates_not_fixed";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-small font-medium whitespace-nowrap",
        TONE_CLASS[STATUS_TONE[status]],
        dashed && "border border-dashed border-current/40",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.25} />
      {label}
      {status === "rescheduled" && event.rescheduledTo && (
        <span className="inline-flex items-center gap-1 font-normal">
          <ArrowRight aria-label="to" className="size-3" />
          {formatDateRange(event.rescheduledTo.startDate, event.rescheduledTo.endDate)}
        </span>
      )}
    </span>
  );
}

export function BatchChip({ batch, className }: { batch: number | null; className?: string }) {
  if (batch === null) return null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full bg-batch-chip px-2 py-0.5 text-small font-medium whitespace-nowrap text-batch-chip-foreground",
        className,
      )}
    >
      Batch {batch}
    </span>
  );
}

/** §16.2 External: a neutral chip with ↗, no colour of its own. */
export function ExternalTag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-surface-2 px-2 py-0.5 text-small font-medium text-ink">
      <ArrowUpRight aria-hidden className="size-3" />
      External
    </span>
  );
}

export function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded-sm bg-status-amber-bg text-inherit">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-small font-semibold tracking-wide text-ink-3 uppercase">{children}</h2>
      {action}
    </div>
  );
}
