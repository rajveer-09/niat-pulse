// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { BookOpen, Code, type LucideIcon, Star } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import { STATUS_ICON } from "@/components/calendar/icons";
import { CATEGORY_LABELS } from "@/domain/types";
import type { AdminAnalytics, CampusStats } from "@/features/calendar/analytics";
import { monthLabel } from "@/features/calendar/selectors";
import { REASON_LABEL } from "@/features/events/input";
import { cn } from "@/lib/utils";

import { AdminHeading } from "./admin-frame";

const nf = new Intl.NumberFormat("en-IN");
const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

const CATEGORY_ICON: Record<"academic" | "cocurricular" | "extracurricular", LucideIcon> = {
  academic: BookOpen,
  cocurricular: Code,
  extracurricular: Star,
};
const CATEGORY_TEXT = {
  academic: "text-cat-academic",
  cocurricular: "text-cat-cocurricular",
  extracurricular: "text-cat-extracurricular",
} as const;

function Card({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "border-hairline flex min-w-0 flex-col gap-4 rounded-[18px] border bg-surface p-5 dark:border-overlay/[.07]",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-[1.0625rem] font-bold text-ink">{title}</h2>
        {aside && <span className="text-small text-ink-3">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** A tooltip on hover and keyboard focus, for chart marks. */
function Tip({
  text,
  children,
  className,
  style,
}: {
  text: string;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      tabIndex={0}
      aria-label={text}
      style={style}
      className={cn(
        "group/tip relative outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-[0.75rem] font-medium whitespace-nowrap text-canvas shadow-hover group-hover/tip:block group-focus-visible/tip:block"
      >
        {text}
      </span>
    </span>
  );
}

function Stat({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  children,
}: {
  label: string;
  value: string;
  detail: ReactNode;
  icon?: LucideIcon;
  tone?: "green" | "red" | "amber";
  children?: ReactNode;
}) {
  return (
    <div className="border-hairline flex min-w-0 flex-col gap-1 rounded-[18px] border bg-surface px-5 py-4 dark:border-overlay/[.07]">
      <span className="flex items-center gap-1.5 text-small font-semibold text-ink-2">
        {Icon && (
          <Icon
            aria-hidden
            className={cn(
              "size-4",
              tone === "green" && "text-status-green",
              tone === "red" && "text-status-red",
              tone === "amber" && "text-status-amber",
            )}
          />
        )}
        {label}
      </span>
      <span className="font-display text-[2rem] leading-tight font-black tracking-[-0.03em] text-ink tabular-nums">
        {value}
      </span>
      <span className="text-small text-ink-3">{detail}</span>
      {children}
    </div>
  );
}

/** Done / didn't happen / rescheduled / waiting, as one bar with a legend (statuses carry icons). */
function Outcomes({ stats }: { stats: AdminAnalytics }) {
  const parts = [
    { key: "done", label: "Done", n: stats.outcomes.done, bg: "bg-status-green", icon: STATUS_ICON.done, text: "text-status-green" },
    { key: "didnt", label: "Didn't happen", n: stats.outcomes.didntHappen, bg: "bg-status-red", icon: STATUS_ICON.didnt_happen, text: "text-status-red" },
    { key: "resched", label: "Rescheduled", n: stats.outcomes.rescheduled, bg: "bg-status-grey", icon: STATUS_ICON.rescheduled, text: "text-status-grey" },
    { key: "wait", label: "Awaiting confirmation", n: stats.outcomes.awaiting, bg: "bg-status-amber", icon: STATUS_ICON.awaiting_confirmation, text: "text-status-amber" },
  ]; // prettier-ignore
  const ended = parts.reduce((s, p) => s + p.n, 0);
  return (
    <Card
      title="Outcomes so far"
      aside={`${ended === 1 ? "1 event has" : `${nf.format(ended)} events have`} ended`}
    >
      {ended === 0 ? (
        <p className="text-ink-2">Nothing has ended yet.</p>
      ) : (
        <div className="flex h-12 gap-0.5 overflow-hidden rounded-xl">
          {parts
            .filter((p) => p.n > 0)
            .map((p) => (
              <Tip
                key={p.key}
                text={`${p.label}: ${nf.format(p.n)} (${pct(p.n / ended)})`}
                className={cn("flex h-full min-w-1 items-center px-2.5", p.bg)}
                style={{ flex: `${p.n} 1 0` }}
              >
                {/* The share is printed on blocks wide enough to hold it */}
                {p.n / ended > 0.12 && (
                  <span className="truncate text-small font-bold text-white">
                    {pct(p.n / ended)}
                  </span>
                )}
              </Tip>
            ))}
        </div>
      )}
      <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2 text-ink-2">
            <p.icon aria-hidden className={cn("size-4 shrink-0", p.text)} />
            <span className="flex-1">{p.label}</span>
            <b className="font-semibold text-ink tabular-nums">{nf.format(p.n)}</b>
          </li>
        ))}
      </ul>
      <p className="border-t border-overlay/[.06] pt-3 text-small text-ink-2">
        Still to come: <b className="text-ink">{nf.format(stats.ahead.upcoming)}</b> upcoming ·{" "}
        <b className="text-ink">{nf.format(stats.ahead.onNow)}</b> live today ·{" "}
        <b className="text-ink">{nf.format(stats.ahead.unscheduled)}</b> with dates not fixed yet
      </p>
    </Card>
  );
}

/** Vertical bars on one baseline; the emphasised bar (this month, today) is crimson, the rest grey. */
function Columns({
  data,
  label,
  tip,
  emphasise,
  showValues = true,
}: {
  data: { key: string; value: number }[];
  label: (key: string) => string;
  tip: (key: string, value: number) => string;
  emphasise: (key: string) => boolean;
  showValues?: boolean;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-52 items-end gap-1.5 border-b border-overlay/10 pb-0">
      {data.map((d) => (
        <div
          key={d.key}
          className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
        >
          {showValues && (
            <span className="text-[0.75rem] font-semibold text-ink-2 tabular-nums">
              {d.value > 0 ? nf.format(d.value) : ""}
            </span>
          )}
          <Tip text={tip(d.key, d.value)} className="flex w-full max-w-14 justify-center">
            <span
              className={cn(
                "block w-full rounded-t-[4px]",
                emphasise(d.key) ? "bg-[#E11D48]" : "bg-overlay/25",
              )}
              style={{
                height: `${d.value === 0 ? 0.125 : Math.max(0.25, (d.value / max) * 8)}rem`,
              }}
            />
          </Tip>
          <span
            className={cn(
              "w-full truncate pb-1 text-center text-[0.75rem]",
              emphasise(d.key) ? "font-semibold text-ink" : "text-ink-3",
            )}
          >
            {label(d.key)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Ranked horizontal bars, one neutral hue (labels carry identity). */
function Ranked({
  rows,
}: {
  rows: { key: string; label: ReactNode; value: number; text: string }[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between gap-3 text-ink-2">
            <span className="flex min-w-0 items-center gap-2">{r.label}</span>
            <span className="shrink-0 text-small tabular-nums">
              <b className="font-semibold text-ink">{nf.format(r.value)}</b>{" "}
              {total > 0 && <span className="text-ink-3">· {pct(r.value / total)}</span>}
            </span>
          </span>
          <Tip text={r.text} className="block">
            <span className="block h-2 overflow-hidden rounded-full bg-overlay/[.07]">
              <span
                className="block h-full rounded-full bg-overlay/40"
                style={{ width: `${(r.value / max) * 100}%` }}
              />
            </span>
          </Tip>
        </li>
      ))}
    </ul>
  );
}

const SORTS = {
  attention: { label: "Most to confirm", fn: (a: CampusStats, b: CampusStats) => b.late - a.late || b.awaiting - a.awaiting || a.name.localeCompare(b.name) },
  completion: { label: "Lowest completion", fn: (a: CampusStats, b: CampusStats) => (a.completion ?? 2) - (b.completion ?? 2) || a.name.localeCompare(b.name) },
  activities: { label: "Most events", fn: (a: CampusStats, b: CampusStats) => b.total - a.total || a.name.localeCompare(b.name) },
  name: { label: "Name", fn: (a: CampusStats, b: CampusStats) => a.name.localeCompare(b.name) },
} as const; // prettier-ignore

function CampusTable({ campuses }: { campuses: CampusStats[] }) {
  const [sort, setSort] = useState<keyof typeof SORTS>("attention");
  const rows = [...campuses].sort(SORTS[sort].fn);
  return (
    <Card
      title="Campus by campus"
      aside={
        <span role="radiogroup" aria-label="Sort campuses" className="inline-flex flex-wrap gap-1">
          {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={sort === k}
              onClick={() => setSort(k)}
              className={cn(
                "h-8 rounded-full px-3 text-small font-semibold",
                sort === k ? "bg-ink text-canvas" : "text-ink-2 hover:bg-overlay/[.06]",
              )}
            >
              {SORTS[k].label}
            </button>
          ))}
        </span>
      }
    >
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-small">
          <thead>
            <tr className="text-left text-ink-3">
              <th scope="col" className="px-5 py-2 font-semibold">
                Campus
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Activities
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Done
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Didn&apos;t happen
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                To confirm
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Still to come
              </th>
              <th scope="col" className="w-48 px-5 py-2 font-semibold">
                Completion
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.slug} className="border-t border-overlay/[.06] hover:bg-overlay/[.025]">
                <th scope="row" className="px-5 py-2.5 text-left font-semibold text-ink">
                  <Link
                    href={`/app/universities/${c.slug}`}
                    className="text-ink no-underline hover:underline"
                  >
                    {c.name}
                  </Link>
                </th>
                <td className="px-3 py-2.5 text-right text-ink tabular-nums">
                  {nf.format(c.total)}
                </td>
                <td className="px-3 py-2.5 text-right text-ink-2 tabular-nums">
                  {nf.format(c.done)}
                </td>
                <td className="px-3 py-2.5 text-right text-ink-2 tabular-nums">
                  {nf.format(c.didntHappen)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  <span className="text-ink-2">{nf.format(c.awaiting)}</span>
                  {c.late > 0 && (
                    <span className="ml-2 rounded-full bg-status-amber-bg px-2 py-0.5 text-[0.75rem] font-semibold text-status-amber-fg">
                      {c.late} late
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right text-ink-2 tabular-nums">
                  {nf.format(c.ahead)}
                </td>
                <td className="px-5 py-2.5">
                  <span className="flex items-center gap-2.5">
                    <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-overlay/[.08]">
                      <span
                        className="block h-full rounded-full bg-status-green"
                        style={{ width: `${(c.completion ?? 0) * 100}%` }}
                      />
                    </span>
                    <span className="w-10 text-right font-semibold text-ink tabular-nums">
                      {pct(c.completion)}
                    </span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** §12 Analytics: how the term is going, overall and campus by campus. */
export function AnalyticsView({
  stats,
  months,
  today,
  updates,
}: {
  stats: AdminAnalytics;
  months: string[];
  today: string;
  updates: { days: { day: string; count: number }[]; topPeople: { name: string; n: number }[] };
}) {
  const range =
    months.length > 0
      ? `${monthLabel(months[0], "short")} ${months[0].slice(0, 4)} – ${monthLabel(months[months.length - 1], "short")} ${months[months.length - 1].slice(0, 4)}`
      : "No events yet";
  const thisMonth = today.slice(0, 7);
  const updatesTotal = updates.days.reduce((s, d) => s + d.count, 0);
  const ended = stats.outcomes.done + stats.outcomes.didntHappen + stats.outcomes.awaiting;

  return (
    <>
      <AdminHeading eyebrow="Analytics" title="How the term is going">
        {range} · {nf.format(stats.total)} events across {stats.campusesWithActivities} campuses.
        Holidays ({nf.format(stats.holidays)}) are left out of the numbers.
      </AdminHeading>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat
          label="Events"
          value={nf.format(stats.total)}
          detail={`Plus ${nf.format(stats.holidays)} ${stats.holidays === 1 ? "holiday" : "holidays"}`}
        />
        <Stat
          label="Completion"
          value={pct(stats.completion)}
          detail={`Done, of ${nf.format(ended)} that ended`}
          icon={STATUS_ICON.done}
          tone="green"
        >
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-overlay/[.08]">
            <span
              className="block h-full rounded-full bg-status-green"
              style={{ width: `${(stats.completion ?? 0) * 100}%` }}
            />
          </span>
        </Stat>
        <Stat
          label="Didn't happen"
          value={nf.format(stats.outcomes.didntHappen)}
          detail="Marked by campuses"
          icon={STATUS_ICON.didnt_happen}
          tone="red"
        />
        <Stat
          label="Awaiting confirmation"
          value={nf.format(stats.outcomes.awaiting)}
          detail={`${nf.format(stats.late)} of them late`}
          icon={STATUS_ICON.awaiting_confirmation}
          tone="amber"
        />
        <Stat
          label="Still to come"
          value={nf.format(stats.ahead.upcoming + stats.ahead.onNow)}
          detail={`${nf.format(stats.ahead.onNow)} live today`}
          icon={STATUS_ICON.upcoming}
        />
      </div>
      {/* prettier-ignore */}

      <div className="grid gap-3 lg:grid-cols-2">
        <Outcomes stats={stats} />
        <Card title="Activities per month" aside="By the month they start">
          <Columns
            data={stats.byMonth.map((m) => ({ key: m.month, value: m.count }))}
            label={(m) => monthLabel(m, "short")}
            tip={(m, v) => `${monthLabel(m)}: ${nf.format(v)} events`}
            emphasise={(m) => m === thisMonth}
          />
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="By category">
          <Ranked
            rows={stats.byCategory.map((c) => {
              const Icon = CATEGORY_ICON[c.category];
              return {
                key: c.category,
                value: c.count,
                text: `${CATEGORY_LABELS[c.category]}: ${nf.format(c.count)} events`,
                label: (
                  <>
                    <Icon
                      aria-hidden
                      className={cn("size-4 shrink-0", CATEGORY_TEXT[c.category])}
                    />
                    {CATEGORY_LABELS[c.category]}
                  </>
                ),
              };
            })}
          />
        </Card>
        <Card title="Why events didn't happen">
          {stats.reasons.length === 0 ? (
            <p className="text-ink-2">
              Nothing has been marked &ldquo;Didn&apos;t happen&rdquo; yet. Reasons appear here as
              campuses report them.
            </p>
          ) : (
            <Ranked
              rows={stats.reasons.map((r) => {
                const label = r.reason ? (REASON_LABEL[r.reason] ?? r.reason) : "No reason given";
                return {
                  key: r.reason ?? "none",
                  value: r.count,
                  text: `${label}: ${r.count}`,
                  label,
                };
              })}
            />
          )}
        </Card>
      </div>

      <Card
        title="Team updates, last 14 days"
        aside={`${nf.format(updatesTotal)} ${updatesTotal === 1 ? "change" : "changes"}`}
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <Columns
            data={updates.days.map((d) => ({ key: d.day, value: d.count }))}
            label={(d) => (d === today ? "Today" : shortDay(d))}
            tip={(d, v) => `${shortDay(d)}: ${nf.format(v)} ${v === 1 ? "change" : "changes"}`}
            emphasise={(d) => d === today}
          />
          <div className="flex flex-col gap-2">
            <span className="text-small font-semibold text-ink-2">Most active</span>
            {updates.topPeople.length === 0 ? (
              <p className="text-small text-ink-3">No changes in the last 14 days.</p>
            ) : (
              <ol className="flex flex-col gap-1.5">
                {updates.topPeople.map((p) => (
                  <li key={p.name} className="flex items-center justify-between gap-3">
                    <span className="truncate text-ink">{p.name}</span>
                    <span className="text-small text-ink-3 tabular-nums">{nf.format(p.n)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </Card>

      <CampusTable campuses={stats.campuses} />
    </>
  );
}
