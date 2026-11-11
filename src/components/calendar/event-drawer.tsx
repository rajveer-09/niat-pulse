// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { Laptop, MapPin, Users } from "lucide-react";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";

import { formatLongRange } from "@/domain/format";
import { type Category, CATEGORY_LABELS } from "@/domain/types";
import { weekLabel } from "@/domain/weekText";
import { useCalendar, useOpenEvent } from "@/features/calendar/context";
import { placeLabel } from "@/features/calendar/selectors";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

// Signed-in only, so loaded on demand
const EventPanel = dynamic(() => import("./event-panel").then((m) => m.EventPanel));
import { BatchChip, CategoryDot, ExternalTag, StatusPill } from "./primitives";

function Row({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("rounded-2xl border bg-surface px-3.5 py-3", wide && "col-span-2")}>
      <dt className="text-[0.6875rem] font-semibold tracking-[0.1em] text-ink-3 uppercase">
        {label}
      </dt>
      <dd className="mt-1 min-w-0 font-medium">{children}</dd>
    </div>
  );
}

/** A soft wash of the category colour behind the drawer header (§16.2: colour, never text). */
const HEADER_TINT: Record<Category, string> = {
  academic: "from-cat-academic/14",
  cocurricular: "from-cat-cocurricular/14",
  extracurricular: "from-cat-extracurricular/14",
  holiday: "from-cat-holiday/14",
};
const HEADER_BAR: Record<Category, string> = {
  academic: "bg-cat-academic",
  cocurricular: "bg-cat-cocurricular",
  extracurricular: "bg-cat-extracurricular",
  holiday: "bg-cat-holiday",
};

/**
 * §6.5 Event drawer, public version: no remarks, reasons, contacts or actions (§13.1). Remarks and
 * buttons arrive for signed-in people in Phases 3–4. Opens from ?event=<id>, so it can be shared.
 */
export function EventDrawer() {
  const { eventById, universityName, today, viewer } = useCalendar();
  const [openId, setOpenId] = useOpenEvent();
  const event = openId ? eventById.get(openId) : undefined;

  return (
    <Sheet open={!!event} onOpenChange={(open) => !open && setOpenId(null)}>
      <SheetContent
        className="w-full gap-0 overflow-y-auto bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-[460px]"
        side="right"
      >
        {event && (
          <>
            <SheetHeader
              className={cn(
                "relative gap-2.5 border-b bg-gradient-to-b to-transparent p-5 pt-6 pr-12",
                HEADER_TINT[event.category],
              )}
            >
              <span
                aria-hidden
                className={cn("absolute inset-x-0 top-0 h-1", HEADER_BAR[event.category])}
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-2.5 py-1 text-small font-semibold text-ink-2">
                  <CategoryDot category={event.category} />
                  {CATEGORY_LABELS[event.category]}
                </span>
                {event.isExternal && <ExternalTag />}
              </div>
              <SheetTitle className="font-heading text-[1.625rem] leading-tight font-black">
                {event.title}
              </SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-2 text-body text-ink-2">
                <span>{placeLabel(event, universityName, 6)}</span>
                <BatchChip batch={event.batch} />
              </SheetDescription>
            </SheetHeader>
            <dl className="grid grid-cols-2 gap-2.5 px-5 pt-4">
              <Row label="When" wide>
                {event.datePrecision === "week" && event.startDate
                  ? `${weekLabel(event.startDate)} (exact dates not fixed)`
                  : formatLongRange(event.startDate, event.endDate)}
              </Row>
              <Row label="Status">
                <StatusPill event={event} today={today} />
              </Row>
              <Row label="Where">
                <span className="inline-flex items-center gap-1.5">
                  {event.mode === "online" ? (
                    <Laptop aria-hidden className="size-4 text-ink-3" />
                  ) : (
                    <MapPin aria-hidden className="size-4 text-ink-3" />
                  )}
                  {event.mode === "online" ? "Online" : "On campus"}
                </span>
              </Row>
              <Row label="For" wide>
                <span className="inline-flex items-start gap-1.5">
                  <Users aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" />
                  <span>
                    {event.audience === "all" ? "All students" : "Selected students"}
                    {event.audienceNote && (
                      <span className="block text-ink-2">{event.audienceNote}</span>
                    )}
                  </span>
                </span>
              </Row>
              {event.scope !== "one" && (
                <Row label="Campuses" wide>
                  {event.scope === "all"
                    ? "All campuses"
                    : event.universityIds.map(universityName).join(", ")}
                </Row>
              )}
            </dl>
            {viewer.kind === "person" && <EventPanel event={event} />}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
