// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { CalendarClock, Check, ChevronDown, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";

import { AnimatePresence } from "motion/react";

import { EASE_OUT, m } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { formatEventDates, plural } from "@/domain/format";
import { can } from "@/domain/permissions";
import { type Category, CATEGORY_LABELS } from "@/domain/types";
import { filterAttention, needsAttention } from "@/features/calendar/attention";
import {
  useCalendar,
  useFilteredEvents,
  useFilters,
  useOpenEvent,
  useTabHref,
} from "@/features/calendar/context";
import { monthLabel, placeLabel } from "@/features/calendar/selectors";
import type { PublicEvent, PublicNote } from "@/features/calendar/types";
import { askToConfirm } from "@/features/calendar/confirm-action";
import { REASON_LABEL } from "@/features/events/input";
import { healthReason } from "@/features/calendar/universities";
import { cn } from "@/lib/utils";

import { CATEGORY_ICON, CATEGORY_TEXT } from "./cards";
import { HEALTH_ICON, STATUS_ICON } from "./icons";
import { BannerChip, CompactBanner, PageTop } from "./page-banner";
import { UndoStatusButton } from "./undo-status";

// Ops and admins only, so loaded on demand
const NoteDialog = dynamic(() => import("./note-dialog").then((m) => m.NoteDialog));

const SHOW_FIRST = 8;

/** One section: collapsible, shows its count, hides when empty, shows 8 rows then "Show all" (§4, §7.6). */
function Section({
  id,
  title,
  count,
  children,
}: {
  /** An anchor other pages link to (Events: "Didn't happen", "To confirm"). */
  id?: string;
  title: string;
  count: number;
  children: ReactNode[];
}) {
  const [open, setOpen] = useState(true);
  const [all, setAll] = useState(false);
  if (count === 0) return null; // §7.6: hides itself when empty
  const shown = all ? children : children.slice(0, SHOW_FIRST);
  return (
    <section
      id={id}
      className="scroll-mt-[calc(var(--header-h)+1rem)] overflow-hidden rounded-[20px] border bg-surface shadow-rest"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/50"
      >
        <h2 className="font-heading text-card-title font-bold">
          {title}{" "}
          <span className="ml-1 rounded-full bg-surface-2 px-2 py-0.5 text-small font-semibold text-ink-2 tabular-nums">
            {count}
          </span>
        </h2>
        <ChevronDown
          aria-hidden
          className={cn("ml-auto size-4 text-ink-3 transition-transform", open && "rotate-180")}
        />
      </button>
      {open && (
        <>
          {/* A register page: faint ruled lines and a crimson margin rule (Quiet crimson) */}
          <ul className="relative divide-y divide-overlay/[.05] border-t bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,color-mix(in_srgb,var(--overlay)_3%,transparent)_31px,color-mix(in_srgb,var(--overlay)_3%,transparent)_32px)] before:pointer-events-none before:absolute before:inset-y-0 before:left-12 before:w-0.5 before:bg-[#E11D48]/40">
            <AnimatePresence initial={false}>{shown}</AnimatePresence>
          </ul>
          {children.length > SHOW_FIRST && (
            <button
              type="button"
              onClick={() => setAll((a) => !a)}
              className="w-full border-t px-4 py-2.5 text-left text-small font-medium text-ink-2 hover:text-ink"
            >
              {all ? "Show fewer" : `Show all ${children.length}`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** The status stamped on a register row: a tilted double-line box, like an office stamp. */
/** "Late", "Didn't happen", "To confirm": a plain pill like the status pills on cards. The row's
 * icon sits beside it. */
function Stamp({ label, tone }: { label: string; tone: "red" | "amber" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-small font-medium whitespace-nowrap",
        tone === "red"
          ? "bg-status-red-bg text-status-red-fg"
          : "bg-status-amber-bg text-status-amber-fg",
      )}
    >
      {label}
    </span>
  );
}

function Row({
  icon: Icon,
  iconClass,
  children,
  actions,
  stamp,
}: {
  icon: LucideIcon;
  iconClass: string;
  children: ReactNode;
  actions?: ReactNode;
  stamp?: ReactNode;
}) {
  return (
    <m.li
      layout="position"
      exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, x: 24 }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      className="relative flex flex-col gap-2 overflow-hidden py-3.5 pr-4 pl-16 sm:flex-row sm:items-center"
    >
      <Icon
        aria-hidden
        className={cn("absolute top-4 left-4 size-[1.125rem] shrink-0", iconClass)}
      />
      <div className="min-w-0 flex-1">{children}</div>
      {(stamp || actions) && (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {stamp && <span className="mr-2 hidden sm:inline-flex">{stamp}</span>}
          {actions}
        </div>
      )}
    </m.li>
  );
}

/** The event's type on its row (client, 11 Nov 2026: categories in Needs attention). */
function TypeTag({ category }: { category: Category }) {
  const Icon = CATEGORY_ICON[category];
  return (
    <span className="mr-2 inline-flex items-center gap-1 rounded-full bg-overlay/[.06] py-0.5 pr-2 pl-1.5 align-[1px] text-[0.75rem] font-semibold text-ink-2">
      <Icon aria-hidden className={cn("size-3.5", CATEGORY_TEXT[category])} />
      {CATEGORY_LABELS[category]}
    </span>
  );
}

/** Shown when nothing is left: a one-time pop, never a loop (UI_REVAMP_PLAN.md §6). */
function AllClear() {
  return (
    <m.section
      initial={{ opacity: 0, scale: 0.94, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      className="flex flex-col items-center gap-3 rounded-[24px] border bg-surface px-6 py-12 text-center shadow-rest"
    >
      <m.span
        aria-hidden
        initial={{ scale: 0.4, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.08 }}
        className="grid size-16 place-items-center rounded-full bg-status-green-bg text-status-green-fg"
      >
        <Check className="size-8" strokeWidth={2.5} />
      </m.span>
      <h2 className="font-display text-[2.25rem] leading-none font-black tracking-tight text-crimson dark:text-gold-soft">
        All clear
      </h2>
      <p className="max-w-sm text-ink-2">
        Nothing needs your attention right now. Every event is confirmed and every batch is planned.
      </p>
    </m.section>
  );
}

/** §7.6 Needs attention: the action list. Everything here comes with a button. */
export function AttentionView() {
  const { data, internal, today, viewer, actor, universityName, openEditor } = useCalendar();
  const [, openEvent] = useOpenEvent();
  const href = useTabHref();
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<PublicNote | null>(null);
  const canEditNotes = can(actor, "manage_reference");
  const scopeSlugs =
    viewer.kind === "person" && viewer.role === "campus_contact" ? viewer.universitySlugs : null;
  // The filter bar works here too (client, 11 Nov 2026)
  const { filters } = useFilters();
  const filtered = useFilteredEvents();
  const shownIds = useMemo(() => new Set(filtered.map((e) => e.id)), [filtered]);
  const a = useMemo(
    () =>
      filterAttention(
        needsAttention({
          events: data.events,
          meta: internal?.meta ?? {},
          universities: data.universities,
          today,
          scopeSlugs,
        }),
        { shown: shownIds, uni: filters.uni, batch: filters.batch },
      ),
    [data, internal, today, scopeSlugs, shownIds, filters.uni, filters.batch],
  );
  const month = monthLabel(today.slice(0, 7)).split(" ")[0];
  const total =
    a.didntHappen.length +
    a.awaiting.length +
    a.notPlanned.length +
    a.datesNotFixed.length +
    data.notes.length;
  // Heads-up notes (external events, dates not fixed): their one home (user, 11 Nov 2026)
  const noteRows = data.notes.map((n) => (
    <li key={`note-${n.id}`} className="relative py-3.5 pr-4 pl-16">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <p className="flex-1">
          <CalendarClock
            aria-hidden
            className="absolute top-4 left-4 size-[1.125rem] text-status-amber"
          />
          <span className="mr-2 inline-flex items-center rounded-full bg-status-amber-bg px-2 py-0.5 align-[1px] text-[0.75rem] font-semibold text-status-amber-fg">
            Heads-up
          </span>
          <span className="font-medium">{n.title}</span>
          <span className="text-ink-2">
            {" "}
            ·{" "}
            {[n.isExternal ? "External" : null, n.whenText, n.audience].filter(Boolean).join(" · ")}
          </span>
        </p>
        {canEditNotes && (
          <Button variant="outline" size="lg" onClick={() => setEditingNote(n)}>
            {n.startDate ? "Edit" : "Add dates"}
          </Button>
        )}
      </div>
    </li>
  ));
  const may = (e: PublicEvent) =>
    can(actor, "mark_status", { scope: e.scope, universityIds: e.universityIds });
  const where = (e: PublicEvent) =>
    `${placeLabel(e, universityName)}${e.batch ? ` · Batch ${e.batch}` : ""}`;

  return (
    <div className="flex flex-col gap-5">
      <PageTop
        banner={
          <CompactBanner
            eyebrow="Needs attention"
            title={
              a.count > 0
                ? `${a.count} ${a.count === 1 ? "thing needs" : "things need"} attention`
                : "All clear"
            }
            right={
              <>
                <BannerChip icon={STATUS_ICON.didnt_happen} iconClass="text-[#FCA5A5]">
                  <b>{a.didntHappen.length}</b> didn&apos;t happen
                </BannerChip>
                <BannerChip icon={STATUS_ICON.awaiting_confirmation} iconClass="text-[#FB923C]">
                  <b>{a.awaiting.length}</b> to confirm
                </BannerChip>
                <BannerChip icon={HEALTH_ICON.not_planned} iconClass="text-[#FCA5A5]">
                  <b>{a.notPlanned.length}</b> {a.notPlanned.length === 1 ? "batch" : "batches"} not
                  planned
                </BannerChip>
              </>
            }
          />
        }
      />
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="sr-only">
          {a.count > 0
            ? `${a.count} ${a.count === 1 ? "thing needs" : "things need"} attention`
            : "Needs attention"}
        </h2>
        {scopeSlugs && (
          <p className="text-ink-2">
            Showing your universities: {scopeSlugs.map(universityName).join(", ")}
          </p>
        )}
      </header>

      {total === 0 && <AllClear />}

      <Section id="didnt-happen" title="Didn't happen" count={a.didntHappen.length}>
        {a.didntHappen.map((e) => {
          const last = internal?.meta[e.id]?.lastRemark;
          return (
            <Row
              key={e.id}
              icon={STATUS_ICON.didnt_happen}
              iconClass="text-status-red"
              stamp={<Stamp label="Didn't happen" tone="red" />}
              actions={
                <>
                  {may(e) && (
                    <>
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={() =>
                          openEditor({ kind: "didnt", eventId: e.id, reschedule: true })
                        }
                      >
                        Reschedule
                      </Button>
                      <Button
                        variant="ghost"
                        size="lg"
                        onClick={() => askToConfirm({ kind: "close", event: e })}
                      >
                        Close
                      </Button>
                      {/* Marked by mistake? Take it back */}
                      <UndoStatusButton event={e} />
                    </>
                  )}
                  <Button variant="ghost" size="lg" onClick={() => openEvent(e.id)}>
                    Open
                  </Button>
                </>
              }
            >
              <p>
                <TypeTag category={e.category} />
                <span className="font-medium">{where(e)}</span> · {e.title} · {formatEventDates(e)}
              </p>
              {last && (
                <p className="mt-0.5 text-small text-ink-2">
                  {last.reason && <>Reason: {REASON_LABEL[last.reason] ?? last.reason} · </>}“
                  {last.text}” — {last.author}
                </p>
              )}
            </Row>
          );
        })}
      </Section>

      <Section id="to-confirm" title="Awaiting confirmation" count={a.awaiting.length}>
        {a.awaiting.map(({ event: e, overdue, daysSinceEnd }) => (
          <Row
            key={e.id}
            icon={STATUS_ICON.awaiting_confirmation}
            iconClass="text-status-amber"
            stamp={<Stamp label={overdue ? "Late" : "To confirm"} tone="amber" />}
            actions={
              may(e) ? (
                <>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => askToConfirm({ kind: "done", event: e })}
                  >
                    Yes, done
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => openEditor({ kind: "didnt", eventId: e.id })}
                  >
                    No, didn&apos;t happen
                  </Button>
                </>
              ) : (
                <Button variant="ghost" size="lg" onClick={() => openEvent(e.id)}>
                  Open
                </Button>
              )
            }
          >
            <p>
              <TypeTag category={e.category} />
              <span className="font-medium">{where(e)}</span> · {e.title} · ended{" "}
              {daysSinceEnd === 1 ? "yesterday" : `${daysSinceEnd} days ago`}
              {overdue && (
                <span className="ml-2 rounded-full bg-status-amber-bg px-2 py-0.5 text-small text-status-amber-fg sm:hidden">
                  Late
                </span>
              )}
            </p>
            <p className="text-small text-ink-2">Did it happen?</p>
          </Row>
        ))}
      </Section>

      <Section title={`Not planned for ${month}`} count={a.notPlanned.length}>
        {a.notPlanned.map((h) => (
          <Row
            key={`${h.universityId}-${h.batch}`}
            icon={HEALTH_ICON[h.health]}
            iconClass={h.health === "not_planned" ? "text-status-red" : "text-status-amber"}
            actions={
              <>
                {can(actor, "edit_event", { scope: "one", universityIds: [h.universityId] }) && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() =>
                      openEditor({ kind: "add", defaults: { universitySlug: h.universityId } })
                    }
                  >
                    Add event
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="lg"
                  nativeButton={false}
                  render={<Link href={href(`/universities/${h.universityId}`)} />}
                >
                  Open
                </Button>
              </>
            }
          >
            <p>
              <span className="font-medium">{universityName(h.universityId)}</span> · Batch{" "}
              {h.batch} ·{" "}
              {h.health === "not_planned"
                ? "nothing on the calendar"
                : h.activity
                  ? "academics missing"
                  : "activities missing"}
            </p>
            <p className="text-small text-ink-2">{healthReason(h, month)}</p>
          </Row>
        ))}
      </Section>

      <Section
        title="Heads-up and dates not fixed"
        count={data.notes.length + a.datesNotFixed.length}
      >
        {[
          ...noteRows,
          ...a.datesNotFixed.map((g) => {
            const single = g.events.length === 1 ? g.events[0] : null;
            return (
              <li key={g.title} className="relative py-3.5 pr-4 pl-16">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <p className="flex-1">
                    <CalendarClock
                      aria-hidden
                      className="absolute top-4 left-4 size-[1.125rem] text-status-amber"
                    />
                    <TypeTag category={g.events[0].category} />
                    <span className="font-medium">{g.title}</span>
                    <span className="text-ink-2">
                      {" "}
                      ·{" "}
                      {single
                        ? where(single)
                        : plural(
                            new Set(g.events.flatMap((e) => e.universityIds)).size,
                            "campus",
                            "campuses",
                          )}
                    </span>
                  </p>
                  {single ? (
                    can(actor, "edit_event", {
                      scope: single.scope,
                      universityIds: single.universityIds,
                    }) && (
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={() => openEditor({ kind: "edit", eventId: single.id })}
                      >
                        Add dates
                      </Button>
                    )
                  ) : (
                    <Button
                      variant="ghost"
                      size="lg"
                      onClick={() => setOpenGroup((o) => (o === g.title ? null : g.title))}
                      aria-expanded={openGroup === g.title}
                    >
                      {openGroup === g.title ? "Show fewer" : `Show all ${g.events.length}`}
                    </Button>
                  )}
                </div>
                {openGroup === g.title && (
                  <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                    {g.events.map((e) => (
                      <li
                        key={e.id}
                        className="flex items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-surface-2"
                      >
                        <span className="truncate text-small">{where(e)}</span>
                        {can(actor, "edit_event", {
                          scope: e.scope,
                          universityIds: e.universityIds,
                        }) ? (
                          <button
                            type="button"
                            className="shrink-0 text-small font-medium underline underline-offset-4"
                            onClick={() => openEditor({ kind: "edit", eventId: e.id })}
                          >
                            Add dates
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="shrink-0 text-small underline underline-offset-4"
                            onClick={() => openEvent(e.id)}
                          >
                            Open
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          }),
        ]}
      </Section>
      <NoteDialog note={editingNote} onClose={() => setEditingNote(null)} />
    </div>
  );
}
