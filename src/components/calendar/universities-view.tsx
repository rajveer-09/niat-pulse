// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Mail,
  MessageCircle,
  Plus,
  RotateCw,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState } from "react";

import { EASE_OUT, m, SPRING } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { monthRange } from "@/domain/dates";
import { formatEventDates } from "@/domain/format";
import type { BatchHealth, Health } from "@/domain/health";
import { can, ROLE_LABELS } from "@/domain/permissions";
import { eventStatus } from "@/domain/status";
import { coversUniversity, hasDates } from "@/domain/types";
import { useCalendar, useFilters, useOpenEvent, useTabHref } from "@/features/calendar/context";
import { monthLabel } from "@/features/calendar/selectors";
import type { Contact, PublicEvent } from "@/features/calendar/types";
import {
  filterRows,
  groupRows,
  nextEvents,
  type PlanCounts,
  relativeDay,
  rowCounts,
  summarise,
  type UniversityRow,
  universityRows,
} from "@/features/calendar/universities";
import { cn } from "@/lib/utils";

import { HEALTH_ICON } from "./icons";
import { BannerChip, CompactBanner, FullBanner, PageTop } from "./page-banner";
import { EmptyState, EventCard, KpiTile, SectionHeading } from "./cards";

const RING_STROKE: Record<Health, string> = {
  planned: "stroke-status-green",
  partly: "stroke-status-amber",
  not_planned: "stroke-status-red",
};

/**
 * Planning ring (UI_REVAMP_PLAN.md §5): one segment per batch, coloured by its health, with the
 * count of fully planned batches in the middle. Decorative: the chips beside it carry the words.
 */
export function HealthRing({ batches, size = 40 }: { batches: BatchHealth[]; size?: number }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  const n = batches.length;
  const gap = n > 1 ? 3 : 0;
  const seg = n ? c / n : c;
  const planned = batches.filter((b) => b.health === "planned").length;
  return (
    <span
      aria-hidden
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 36 36" width={size} height={size} className="-rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="4" className="stroke-overlay/10" />
        {batches.map((b, i) => (
          <m.circle
            key={b.batch}
            cx="18"
            cy="18"
            r={r}
            fill="none"
            strokeWidth="4"
            strokeLinecap="butt"
            className={RING_STROKE[b.health]}
            strokeDashoffset={-i * seg}
            initial={{ strokeDasharray: `0 ${c}` }}
            animate={{ strokeDasharray: `${Math.max(seg - gap, 1)} ${c}` }}
            transition={{ duration: 0.5, delay: 0.1 + i * 0.08, ease: EASE_OUT }}
          />
        ))}
      </svg>
      <span className="absolute font-heading text-[0.75rem] font-black tabular-nums">
        {planned}/{n}
      </span>
    </span>
  );
}

/**
 * Colour is kept to one signal per batch: this word and the ring. Ticks, borders and counts stay
 * grey.
 */
const HEALTH_WORD: Record<Health, { label: string; className: string }> = {
  planned: { label: "Planned", className: "text-status-green-fg" },
  partly: { label: "Partly planned", className: "text-status-amber-fg" },
  not_planned: { label: "Not planned", className: "text-status-red-fg" },
};

function HealthWord({ health }: { health: Health }) {
  const Icon = HEALTH_ICON[health];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-small font-semibold",
        HEALTH_WORD[health].className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {HEALTH_WORD[health].label}
    </span>
  );
}

function Updated({ row, now }: { row: UniversityRow; now: Date }) {
  return (
    <span className="inline-flex items-center gap-1 text-ink-3">
      {row.stale ? (
        <AlertTriangle aria-hidden className="size-3.5" />
      ) : (
        <RotateCw aria-hidden className="size-3.5" />
      )}
      {row.lastUpdated ? `Updated ${relativeDay(row.lastUpdated, now)}` : "Never updated"}
    </span>
  );
}

/** "12 academic · 36 activities · 2 holidays": the period's counts in one quiet line. */
function CountLine({ c }: { c: PlanCounts }) {
  return (
    <span className="tabular-nums">
      <b className="font-semibold text-ink">{c.academic}</b> academic ·{" "}
      <b className="font-semibold text-ink">{c.activities}</b>{" "}
      {c.activities === 1 ? "activity" : "activities"} ·{" "}
      <b className="font-semibold text-ink">{c.holidays}</b>{" "}
      {c.holidays === 1 ? "holiday" : "holidays"}
    </span>
  );
}

/**
 * A university that needs planning: one small
 * table, a row per batch with how many academic items and activities it has in the period (added
 * up over "3 months"), and its status. A 0 is what's missing. Then the two things to do about it.
 */
function NeedsCard({
  row,
  periodName,
  now,
  index,
}: {
  row: UniversityRow;
  periodName: string;
  now: Date;
  index: number;
}) {
  const { actor, openEditor } = useCalendar();
  const href = useTabHref();
  return (
    <li
      className="border-hairline flex animate-rise flex-col rounded-[16px] border bg-surface dark:border-overlay/[.07]"
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
    >
      <div className="flex items-start gap-3 p-4 pb-3">
        <HealthRing batches={row.batches} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="font-heading text-card-title font-bold">
            <Link
              href={href(`/universities/${row.slug}`)}
              className="text-ink no-underline hover:text-crimson dark:hover:text-gold-soft"
            >
              {row.name}
            </Link>
          </h3>
          <p className="text-small text-ink-3">
            <Updated row={row} now={now} />
          </p>
        </div>
      </div>
      <table className="w-full border-t border-overlay/[.07] text-left">
        <caption className="sr-only">
          {row.name}: academic items, activities and holidays per batch in {periodName}
        </caption>
        <thead>
          <tr className="text-[0.6875rem] font-semibold tracking-[0.1em] text-ink-3 uppercase max-sm:tracking-[0.04em]">
            <th scope="col" className="px-4 pt-2.5 pb-1 font-semibold">
              Batch
            </th>
            <th scope="col" className="px-2 pt-2.5 pb-1 text-right font-semibold max-sm:px-1.5">
              Academic
            </th>
            <th scope="col" className="px-2 pt-2.5 pb-1 text-right font-semibold max-sm:px-1.5">
              Activities
            </th>
            <th
              scope="col"
              className="px-2 pt-2.5 pb-1 text-right font-semibold max-sm:px-1.5 max-sm:pr-4"
            >
              Holidays
            </th>
            {/* Phones: the status sits under the batch year instead (user, 11 Nov 2026) */}
            <th scope="col" className="px-4 pt-2.5 pb-1 text-right font-semibold max-sm:hidden">
              <span className="sr-only">Status</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {row.batches.map((b) => {
            const c = row.batchCounts[b.batch] ?? { academic: 0, activities: 0, holidays: 0 };
            return (
              <tr key={b.batch} className="border-t border-overlay/[.05]">
                <th scope="row" className="px-4 py-2.5 font-semibold">
                  {b.batch}
                  <span className="mt-0.5 block text-[0.75rem] font-normal sm:hidden">
                    <HealthWord health={b.health} />
                  </span>
                </th>
                <td className="px-2 py-2.5 text-right font-heading text-[1.125rem] font-black tabular-nums">
                  {c.academic}
                </td>
                <td className="px-2 py-2.5 text-right font-heading text-[1.125rem] font-black tabular-nums">
                  {c.activities}
                </td>
                {/* Holidays don't count towards planned; quieter so they don't read as a gap */}
                <td className="px-2 py-2.5 text-right font-heading text-[1.125rem] font-bold text-ink-3 tabular-nums max-sm:pr-4">
                  {c.holidays}
                </td>
                <td className="px-4 py-2.5 text-right max-sm:hidden">
                  <HealthWord health={b.health} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-auto flex flex-wrap gap-2 border-t border-overlay/[.07] px-4 py-3">
        {can(actor, "edit_event", { scope: "one", universityIds: [row.slug] }) && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => openEditor({ kind: "add", defaults: { universitySlug: row.slug } })}
          >
            <Plus aria-hidden />
            Add event
          </Button>
        )}
        <Button
          variant="ghost"
          size="lg"
          nativeButton={false}
          render={<Link href={href(`/universities/${row.slug}`)} />}
        >
          Open {row.name}
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </li>
  );
}

/** A fully planned university: a compact tile with its counts for the period; opens its page. */
function PlannedTile({ row, now, index }: { row: UniversityRow; now: Date; index: number }) {
  const { data, today } = useCalendar();
  const href = useTabHref();
  const next = nextEvents(data.events, row.slug, today, undefined, 1)[0];
  return (
    <li className="animate-rise" style={{ animationDelay: `${Math.min(index, 12) * 20}ms` }}>
      <Link
        href={href(`/universities/${row.slug}`)}
        className="group border-hairline flex h-full flex-col gap-2 rounded-[16px] border bg-surface p-4 text-ink no-underline transition-colors hover:border-overlay/20 dark:border-overlay/[.07]"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-heading font-bold">{row.name}</span>
            <span className="text-small text-ink-3">
              {row.batches.length === 1 ? "Batch " : "Batches "}
              {row.batches.map((b) => b.batch).join(", ")}
            </span>
          </span>
          <HEALTH_ICON.planned
            aria-label="Fully planned"
            className="mt-0.5 size-4 shrink-0 text-status-green"
          />
        </span>
        <span className="text-small text-ink-2">
          <CountLine c={rowCounts(row)} />
        </span>
        <span className="mt-auto flex min-w-0 items-center gap-1 border-t border-overlay/[.06] pt-2 text-small text-ink-2">
          {next ? (
            <>
              <span className="shrink-0 text-ink-3">Next</span>
              <span className="truncate">{next.title}</span>
              <span className="shrink-0 text-ink-3">· {formatEventDates(next)}</span>
            </>
          ) : (
            <span className="text-ink-3">Nothing coming up</span>
          )}
        </span>
        {row.stale && (
          <span className="text-small">
            <Updated row={row} now={now} />
          </span>
        )}
      </Link>
    </li>
  );
}

const PERIOD_KEYS = ["month", "m0", "m1", "m2", "horizon"] as const;
type PeriodKey = (typeof PERIOD_KEYS)[number];
const SORTS = ["az", "most", "fewest"] as const;

/**
 * §7.5 University-wise, grouped by what to do: universities that need planning first (each batch
 * says what's missing), then the fully planned ones as compact tiles. Follows the global filters.
 */
export function UniversitiesView() {
  const { data, internal, today } = useCalendar();
  const { filters, clearFilters } = useFilters();
  const [periodKey, setPeriodKey] = useQueryState(
    "period",
    parseAsStringLiteral(PERIOD_KEYS).withDefault("month"),
  );
  const [sort, setSort] = useQueryState("sort", parseAsStringLiteral(SORTS).withDefault("az"));
  const months = data.horizon.months;
  const thisMonth = today.slice(0, 7);
  const period =
    periodKey === "horizon"
      ? { start: data.horizon.start, end: data.horizon.end }
      : periodKey === "month"
        ? monthRange(thisMonth)
        : monthRange(months[Number(periodKey[1])] ?? months[0]);
  const periodName =
    periodKey === "horizon"
      ? "the next 3 months"
      : monthLabel(period.start.slice(0, 7)).split(" ")[0];
  // Short labels on phones so all four fit in one row
  const periodOptions: { key: PeriodKey; label: string; short: string }[] = [
    { key: "month", label: "This month", short: "This month" },
    ...months.flatMap((mo, i) =>
      mo === thisMonth
        ? []
        : [
            {
              key: `m${i}` as PeriodKey,
              label: monthLabel(mo).split(" ")[0],
              short: monthLabel(mo, "short").split(" ")[0],
            },
          ],
    ),
    { key: "horizon", label: "Next 3 months", short: "3 months" },
  ];
  const now = useMemo(() => new Date(`${today}T12:00:00+05:30`), [today]);
  const all = useMemo(
    () =>
      universityRows({
        universities: data.universities,
        events: data.events,
        meta: internal?.meta ?? {},
        period,
        now,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, internal, period.start, period.end, now],
  );
  const rows = filterRows(all, filters);
  const groups = groupRows(rows, sort);
  const s = summarise(rows);
  const filtered = rows.length !== all.length;

  return (
    <div className="flex flex-col gap-6">
      <PageTop
        banner={
          <CompactBanner
            eyebrow={`University-wise · ${periodName}`}
            title={`${s.planned} of ${rows.length} fully planned`}
            right={
              <>
                <BannerChip icon={HEALTH_ICON.planned} iconClass="text-status-green">
                  <b>{s.planned}</b> planned
                </BannerChip>
                <BannerChip icon={HEALTH_ICON.partly} iconClass="text-status-amber">
                  <b>{s.partly}</b> partly
                </BannerChip>
                <BannerChip icon={HEALTH_ICON.not_planned} iconClass="text-status-red">
                  <b>{s.not_planned}</b> not planned
                </BannerChip>
              </>
            }
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label="Period"
          className="grid w-full auto-cols-fr grid-flow-col gap-1 rounded-xl border bg-surface-2 p-1 sm:flex sm:w-auto"
        >
          {periodOptions.map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={periodKey === o.key}
              onClick={() => setPeriodKey(o.key === "month" ? null : o.key)}
              className={cn(
                "relative h-9 shrink-0 rounded-lg px-2 font-semibold whitespace-nowrap transition-colors sm:px-3.5",
                periodKey === o.key ? "text-ink" : "text-ink-2 hover:text-ink",
              )}
            >
              {periodKey === o.key && (
                <m.span
                  layoutId="uni-period-pill"
                  transition={SPRING}
                  className="absolute inset-0 rounded-lg bg-surface shadow-rest"
                />
              )}
              <span className="relative sm:hidden">{o.short}</span>
              <span className="relative hidden sm:inline">{o.label}</span>
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-small text-ink-2">
          Order
          <select
            value={sort}
            onChange={(e) =>
              setSort(e.target.value === "az" ? null : (e.target.value as (typeof SORTS)[number]))
            }
            className="h-10 rounded-xl border bg-surface px-3 font-medium text-ink"
          >
            <option value="az">A–Z</option>
            <option value="most">Most events</option>
            <option value="fewest">Fewest events</option>
          </select>
        </label>
      </div>

      {rows.length === 0 && (
        <EmptyState title="No university matches these filters.">
          <Button variant="outline" size="lg" className="mt-2" onClick={clearFilters}>
            Clear filters
          </Button>
        </EmptyState>
      )}

      {groups.needs.length > 0 && (
        <section aria-labelledby="uni-needs">
          <SectionHeading
            id="uni-needs"
            action={
              <span className="hidden text-small text-ink-3 sm:inline">
                Counts for {periodName}. Each batch needs at least one academic event and one
                activity.
              </span>
            }
          >
            Needs planning <span className="text-ink-3">· {groups.needs.length}</span>
          </SectionHeading>
          <ul className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {groups.needs.map((r, i) => (
              <NeedsCard key={r.slug} row={r} periodName={periodName} now={now} index={i} />
            ))}
          </ul>
        </section>
      )}

      {groups.needs.length === 0 && rows.length > 0 && (
        <p className="border-hairline flex items-center gap-2 rounded-[16px] border bg-surface px-4 py-3 font-medium dark:border-overlay/[.07]">
          <HEALTH_ICON.planned aria-hidden className="size-4 text-status-green" />
          {filtered ? "Everything shown" : "Every campus"} is fully planned for {periodName}.
        </p>
      )}

      {groups.planned.length > 0 && (
        <section aria-labelledby="uni-planned">
          <SectionHeading id="uni-planned">
            Fully planned <span className="text-ink-3">· {groups.planned.length}</span>
          </SectionHeading>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {groups.planned.map((r, i) => (
              <PlannedTile key={r.slug} row={r} now={now} index={i} />
            ))}
          </ul>
        </section>
      )}

      {groups.unset.length > 0 && (
        <section aria-labelledby="uni-unset">
          <SectionHeading id="uni-unset">
            No batch switched on <span className="text-ink-3">· {groups.unset.length}</span>
          </SectionHeading>
          <p className="text-ink-2">
            {groups.unset.map((r) => r.name).join(", ")}. Switch batches on in Admin › Universities.
          </p>
        </section>
      )}
    </div>
  );
}

/** §7.5 University page: opened from a row. */
export function UniversityPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, internal, today, universityBySlug, actor, openEditor } = useCalendar();
  const href = useTabHref();
  const [batch, setBatch] = useState<number | null>(null);
  const uni = universityBySlug.get(slug);
  if (!uni)
    return (
      <EmptyState title="That university isn't on the list.">
        Pick one from University-wise.
      </EmptyState>
    );

  const month = monthRange(today.slice(0, 7));
  const mine = data.events.filter(
    (e) => coversUniversity(e, slug) && (batch === null || e.batch === null || e.batch === batch),
  );
  const thisMonth = mine.filter(
    (e) =>
      hasDates(e) &&
      e.startDate! <= month.end &&
      e.endDate! >= month.start &&
      e.category !== "holiday",
  );
  const statuses = thisMonth.map((e) => eventStatus(e, { today }));
  const contacts = (internal?.contacts ?? []).filter((c) => c.universitySlugs.includes(slug));
  const upcoming = nextEvents(mine, slug, today, undefined, 8);
  const remarked = mine.filter((e) => internal?.meta[e.id]?.lastRemark).slice(0, 6);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={href("/universities")}
        className="-mb-3 inline-flex w-fit items-center gap-1 text-small font-semibold text-ink-2 no-underline hover:text-crimson"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All universities
      </Link>
      <FullBanner
        mark={
          <span
            aria-hidden
            className="grid size-16 shrink-0 place-items-center rounded-2xl font-display text-[2rem] font-black tracking-tight glass text-[#BE123C] sm:size-18 dark:text-[#FB7185]"
          >
            {uni.name.slice(0, 2)}
          </span>
        }
        eyebrow={
          uni.batches.length === 0
            ? "No batches switched on"
            : `${uni.batches.length === 1 ? "Batch" : "Batches"} ${uni.batches.join(", ")}`
        }
        title={uni.name}
        summary={
          <>
            <b>{thisMonth.length}</b> {thisMonth.length === 1 ? "event" : "events"} this month ·{" "}
            <b>{statuses.filter((x) => x === "done").length}</b> done ·{" "}
            <b>{statuses.filter((x) => x === "didnt_happen").length}</b> didn&apos;t happen
          </>
        }
      />
      <h2 className="sr-only">{uni.name} details</h2>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <KpiTile
          index={0}
          label="This month"
          value={thisMonth.length}
          context="events"
          href={href("/month", { uni: slug })}
        />
        <KpiTile
          index={1}
          label="Done"
          value={statuses.filter((s) => s === "done").length}
          context="this month"
          href={href("/events", { uni: slug })}
        />
        <KpiTile
          index={2}
          label="Didn't happen"
          value={statuses.filter((s) => s === "didnt_happen").length}
          context="this month"
          href={href("/attention")}
          tone={statuses.some((s) => s === "didnt_happen") ? "red" : undefined}
        />
        <KpiTile
          index={3}
          label="To confirm"
          value={statuses.filter((s) => s === "awaiting_confirmation").length}
          context="confirmation"
          href={href("/attention")}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="radiogroup"
          aria-label="Batch"
          className="flex gap-1 rounded-xl border bg-surface-2 p-1"
        >
          {[null, ...uni.batches].map((b) => (
            <button
              key={b ?? "all"}
              type="button"
              role="radio"
              aria-checked={batch === b}
              onClick={() => setBatch(b)}
              className={cn(
                "relative h-9 rounded-lg px-3.5 font-semibold transition-colors",
                batch === b ? "text-ink" : "text-ink-2 hover:text-ink",
              )}
            >
              {batch === b && (
                <m.span
                  layoutId="uni-batch-pill"
                  transition={SPRING}
                  className="absolute inset-0 rounded-lg bg-surface shadow-rest"
                />
              )}
              <span className="relative">{b === null ? "All batches" : `Batch ${b}`}</span>
            </button>
          ))}
        </div>
        {can(actor, "edit_event", { scope: "one", universityIds: [slug] }) && (
          <Button
            variant="brand"
            size="lg"
            onClick={() => openEditor({ kind: "add", defaults: { universitySlug: slug } })}
          >
            <Plus aria-hidden /> Add event
          </Button>
        )}
        <Button
          variant="outline"
          size="lg"
          nativeButton={false}
          render={<Link href={href("/month", { uni: slug })} />}
        >
          Open Month view
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="uni-coming">
          <SectionHeading id="uni-coming">Coming up</SectionHeading>
          {upcoming.length === 0 ? (
            <EmptyState title="Nothing coming up for this university." />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {upcoming.map((e, i) => (
                <EventCard key={e.id} event={e} hidePlace index={i} />
              ))}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-5">
          <ContactCard contacts={contacts} />
          {remarked.length > 0 && <RemarksCard events={remarked} />}
        </aside>
      </div>
    </div>
  );
}

/** The people to call for this campus. Shows three, the rest behind "Show all". */
function ContactCard({ contacts }: { contacts: Contact[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? contacts : contacts.slice(0, 3);
  return (
    <section
      aria-labelledby="uni-team"
      className="rounded-[20px] border bg-surface p-4 shadow-rest"
    >
      <h3
        id="uni-team"
        className="mb-3 text-small font-semibold tracking-[0.1em] text-ink-3 uppercase"
      >
        Campus team
      </h3>
      {contacts.length === 0 ? (
        <p className="text-ink-2">No campus contact on the list yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((c) => (
            <li key={c.id} className="flex items-start gap-3">
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 font-heading text-small font-bold text-crimson dark:text-gold-soft"
              >
                {c.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{c.name}</span>
                <span className="text-small text-ink-3">{ROLE_LABELS[c.role]}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-small">
                  {c.email && (
                    <a
                      href={`mailto:${c.email}`}
                      className="inline-flex min-w-0 items-center gap-1 text-ink-2 hover:text-crimson"
                    >
                      <Mail aria-hidden className="size-3.5 shrink-0" />
                      <span className="truncate">{c.email}</span>
                    </a>
                  )}
                  {c.whatsapp && (
                    <span className="inline-flex items-center gap-1 text-ink-2">
                      <MessageCircle aria-hidden className="size-3.5" /> {c.whatsapp}
                    </span>
                  )}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {contacts.length > 3 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-3 h-9 font-semibold text-crimson dark:text-gold-soft"
        >
          {all ? "Show fewer" : `Show all ${contacts.length}`}
        </button>
      )}
    </section>
  );
}

function RemarksCard({ events }: { events: PublicEvent[] }) {
  const { internal } = useCalendar();
  const [, openEvent] = useOpenEvent();
  return (
    <section aria-labelledby="uni-remarks">
      <h3
        id="uni-remarks"
        className="mb-2 text-small font-semibold tracking-[0.1em] text-ink-3 uppercase"
      >
        Recent remarks
      </h3>
      {
        <ul className="divide-y overflow-hidden rounded-[20px] border bg-surface shadow-rest">
          {events.map((e) => {
            const r = internal?.meta[e.id]?.lastRemark;
            if (!r) return null;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => openEvent(e.id)}
                  className="w-full px-4 py-3 text-left transition-colors hover:bg-surface-2"
                >
                  <p className="font-semibold">
                    {e.title} · {formatEventDates(e)}
                  </p>
                  <p className="text-small text-ink-2">
                    “{r.text}” — {r.author}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      }
    </section>
  );
}
