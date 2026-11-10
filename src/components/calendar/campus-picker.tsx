// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { ArrowRight, Check, MapPin, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { NiatMark } from "@/components/brand";
import { m } from "@/components/motion";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useCalendar } from "@/features/calendar/context";
import {
  openCampusPicker,
  setMyCampus,
  useCampusPickerOpen,
  useMyCampus,
} from "@/features/calendar/my-campus";
import { eventsOnDay } from "@/features/calendar/selectors";
import type { PublicUniversity } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

/** One colour pair per state, so campuses in the same region share a tile colour. */
const TILE = [
  "from-[#E11D48] to-[#7F1018]",
  "from-[#14B8A6] to-[#0F766E]",
  "from-[#8B5CF6] to-[#5B21B6]",
  "from-[#06B6D4] to-[#0E7490]",
  "from-[#22C55E] to-[#15803D]",
  "from-[#3B82F6] to-[#1D4ED8]",
];
function tileFor(key: string) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TILE[h % TILE.length];
}
export function campusInitials(name: string) {
  const words = name
    .replace(/[^A-Za-z ]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return (
    words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)
  ).toUpperCase();
}
const yearOf = (batch: number, today: string) => Number(today.slice(0, 4)) - batch + 1;
const YEAR = ["1st", "2nd", "3rd", "4th", "5th"];

function PickerBody({ onDone }: { onDone: () => void }) {
  const { data, today } = useCalendar();
  const saved = useMyCampus();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(saved?.slug ?? null);
  const [batch, setBatch] = useState<number | null>(saved?.batch ?? null);

  const unis = useMemo(
    () => data.universities.filter((u) => u.batches.length > 0),
    [data.universities],
  );
  // Campuses with something on today (a small live signal on each card)
  const live = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of eventsOnDay(data.events, today))
      for (const s of e.universityIds) counts.set(s, (counts.get(s) ?? 0) + 1);
    return counts;
  }, [data.events, today]);
  const regions = useMemo(
    () => [...new Set(unis.map((u) => u.state).filter((s): s is string => !!s))].sort(),
    [unis],
  );
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return unis.filter(
      (u) =>
        (!region || u.state === region) &&
        (!needle ||
          u.name.toLowerCase().includes(needle) ||
          (u.city ?? "").toLowerCase().includes(needle)),
    );
  }, [unis, q, region]);
  const chosen = unis.find((u) => u.slug === slug) ?? null;
  const ready = !!chosen && (chosen.batches.length === 0 || batch !== null);

  const pick = (u: PublicUniversity) => {
    setSlug(u.slug);
    setBatch(u.batches.length === 1 ? u.batches[0]! : null);
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-canvas">
      {/* The live stage: faint grid and a crimson glow */}

      <button
        type="button"
        onClick={onDone}
        aria-label="Close"
        className="absolute top-4 right-4 z-10 grid size-10 place-items-center rounded-full border border-overlay/15 bg-overlay/5 text-ink transition-colors hover:bg-overlay/10"
      >
        <X aria-hidden className="size-5" />
      </button>

      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-7 px-4 pt-10 pb-40 sm:px-6 sm:pt-14">
          <div className="flex animate-rise flex-col items-center gap-3.5 text-center">
            <span className="inline-flex h-8.5 items-center gap-2.5 rounded-full border border-overlay/10 bg-overlay/5 py-1 pr-3.5 pl-1.5 text-small text-ink-2">
              <span className="grid size-6 place-items-center rounded-lg bg-[#BE123C]">
                <NiatMark size={12} />
              </span>
              For students
            </span>
            <SheetTitle className="font-display text-[2.75rem] leading-[0.98] font-black tracking-[-0.045em] text-ink sm:text-[3.5rem]">
              Find <span className="shimmer-text">your campus.</span>
            </SheetTitle>
            <SheetDescription className="max-w-xl text-[1.0625rem] leading-relaxed text-ink-2">
              Pick it once to see your holidays, exams and this week, every time you open NIAT
              Pulse.
            </SheetDescription>
            <ol
              aria-label="Steps"
              className="mt-1 flex items-center gap-2.5 text-small font-semibold"
            >
              <Step on={!chosen}>1 · Campus</Step>
              <span aria-hidden className="h-0.5 w-7 rounded-full bg-overlay/15" />
              <Step on={!!chosen}>2 · Batch</Step>
            </ol>
          </div>

          <div className="flex animate-rise flex-col gap-3.5" style={{ animationDelay: "80ms" }}>
            <label className="flex h-15 items-center gap-3 rounded-full border border-overlay/15 bg-overlay/5 px-5 shadow-[0_20px_40px_-30px_#000] focus-within:border-[#E11D48]/60">
              <Search aria-hidden className="size-5 shrink-0 text-ink-3" />
              <span className="sr-only">Search your campus</span>
              <input
                type="search"
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Start typing, e.g. Aurora"
                className="h-full min-w-0 flex-1 bg-transparent text-[1.0625rem] font-medium text-ink outline-none placeholder:text-ink-3"
              />
              <span className="hidden shrink-0 text-small text-ink-3 sm:inline">
                {shown.length} {shown.length === 1 ? "campus" : "campuses"}
              </span>
            </label>
            {regions.length > 1 && (
              <div
                role="radiogroup"
                aria-label="Region"
                className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0"
              >
                {[null, ...regions].map((r) => (
                  <button
                    key={r ?? "all"}
                    type="button"
                    role="radio"
                    aria-checked={region === r}
                    onClick={() => setRegion(r)}
                    className={cn(
                      "h-9.5 shrink-0 rounded-full px-4 text-small font-semibold transition-colors",
                      region === r
                        ? "bg-ink text-canvas"
                        : "border border-overlay/12 bg-overlay/[.03] text-ink-2 hover:text-ink",
                    )}
                  >
                    {r ?? "All regions"}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Campuses"
            className="grid animate-rise grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            style={{ animationDelay: "140ms" }}
          >
            {shown.length === 0 && (
              <p className="col-span-full text-center text-ink-2">
                No campus matches that. Try a shorter word.
              </p>
            )}
            {shown.map((u) => {
              const on = u.slug === slug;
              const n = live.get(u.slug) ?? 0;
              return (
                <div
                  key={u.slug}
                  className={cn(
                    "rounded-[20px] transition-[border-color,box-shadow,transform] duration-(--motion-quick)",
                    on
                      ? "border-[1.5px] border-[#E11D48] bg-[#E11D48]/12"
                      : "border border-overlay/8 bg-overlay/[.03] hover:-translate-y-0.5 hover:border-[#E11D48]/35",
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => pick(u)}
                    className="flex min-h-19 w-full items-center gap-3.5 px-3.5 py-3 text-left"
                  >
                    <span
                      className={cn(
                        "grid size-12 shrink-0 place-items-center rounded-[15px] bg-linear-to-br font-display text-[1rem] font-black text-white",
                        tileFor(u.state ?? u.name),
                      )}
                    >
                      {campusInitials(u.name)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col leading-snug">
                      <b className="truncate font-heading text-[1rem] font-bold text-ink">
                        {u.name}
                      </b>
                      <span className="truncate text-small text-ink-3">
                        {[u.city, u.state].filter(Boolean).join(" · ") ||
                          `Batches ${u.batches.join(", ")}`}
                      </span>
                    </span>
                    {on ? (
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#E11D48] text-white">
                        <Check aria-hidden className="size-4" strokeWidth={3} />
                      </span>
                    ) : (
                      n > 0 && (
                        <span className="shrink-0 rounded-full bg-status-green-bg px-2.5 py-0.5 text-[0.75rem] font-semibold text-status-green-fg">
                          {n} live
                        </span>
                      )
                    )}
                  </button>
                  {on && u.batches.length > 1 && (
                    <m.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-col gap-2 px-3.5 pb-3.5 sm:pl-[4.75rem]">
                        <span className="text-small font-semibold text-gold-soft">Your batch</span>
                        <div role="radiogroup" aria-label="Batch" className="flex flex-wrap gap-2">
                          {u.batches.map((b) => {
                            const year = yearOf(b, today);
                            return (
                              <button
                                key={b}
                                type="button"
                                role="radio"
                                aria-checked={batch === b}
                                onClick={() => setBatch(b)}
                                className={cn(
                                  "flex h-11 items-center gap-2 rounded-full px-4 font-bold transition-colors",
                                  batch === b
                                    ? "bg-[#E11D48] text-white"
                                    : "border border-overlay/18 bg-overlay/5 text-ink hover:bg-overlay/10",
                                )}
                              >
                                Batch {b}
                                {year >= 1 && year <= 5 && (
                                  <span className="text-[0.75rem] font-semibold opacity-75">
                                    {YEAR[year - 1]} year
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </m.div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* The one main action, always in reach */}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-b from-transparent to-canvas to-35% px-4 pt-8 pb-4 sm:px-6 sm:pb-6">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 sm:rounded-full sm:border sm:border-overlay/10 sm:bg-surface sm:py-2.5 sm:pr-2.5 sm:pl-6 sm:shadow-[0_24px_50px_-24px_#000]">
          <span className="hidden flex-1 text-small text-ink-2 sm:block">
            {ready
              ? `${chosen!.name}${batch ? ` · Batch ${batch}` : ""}`
              : chosen
                ? `Now pick your batch at ${chosen.name}`
                : "Pick your campus to continue"}
          </span>
          <button
            type="button"
            onClick={() => {
              if (saved) setMyCampus(null);
              onDone();
            }}
            className="order-last h-10 font-semibold text-ink-2 hover:text-ink sm:order-none sm:px-2"
          >
            {saved ? "Forget my campus" : `Skip · all ${data.universities.length} campuses`}
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => {
              if (!chosen) return;
              setMyCampus({ slug: chosen.slug, batch });
              onDone();
            }}
            className="flex h-13 items-center justify-center gap-2.5 rounded-full bg-[#E11D48] px-6 text-[1rem] font-bold text-white transition-transform hover:-translate-y-0.5 hover:bg-[#EF2D57] disabled:translate-y-0 disabled:bg-overlay/8 disabled:bg-none disabled:text-ink-3 disabled:shadow-none"
          >
            {ready ? (
              <>
                Show {chosen!.name}
                {batch ? ` · Batch ${batch}` : ""}
                <ArrowRight aria-hidden className="size-4.5" />
              </>
            ) : chosen ? (
              "Pick your batch"
            ) : (
              "Pick your campus"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function Step({ on, children }: { on: boolean; children: string }) {
  return (
    <li
      aria-current={on ? "step" : undefined}
      className={cn(
        "inline-flex h-7 items-center rounded-full px-3",
        on ? "bg-ink text-canvas" : "bg-overlay/6 text-ink-3",
      )}
    >
      {children}
    </li>
  );
}

/** "Find your campus" (UI_REVAMP_PLAN.md §4, live design): a full-screen picker. */
export function CampusPicker() {
  const open = useCampusPickerOpen();
  return (
    <Sheet open={open} onOpenChange={(o) => openCampusPicker(o)}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 overflow-hidden border-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none"
      >
        {open && <PickerBody onDone={() => openCampusPicker(false)} />}
      </SheetContent>
    </Sheet>
  );
}

/** The top bar button: "Find your campus", or the saved campus's name. */
export function CampusButton() {
  const saved = useMyCampus();
  const { universityName } = useCalendar();
  return (
    <button
      type="button"
      onClick={() => openCampusPicker(true)}
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[0.875rem] font-semibold glass transition-colors hover:bg-overlay/20 max-sm:w-9 max-sm:justify-center max-sm:px-0"
    >
      <MapPin aria-hidden className="size-4" />
      <span className="max-sm:sr-only">
        {saved ? universityName(saved.slug) : "Find your campus"}
      </span>
    </button>
  );
}
