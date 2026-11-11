// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { coversUniversity } from "@/domain/types";
import { useCalendar, useFilters } from "@/features/calendar/context";
import { ACTIVITY_OPTIONS, batchOptions } from "@/features/calendar/filters";
import { cn } from "@/lib/utils";

// The search list (and its library) loads when the filter is first opened
const UniversitySearch = dynamic(() =>
  import("./university-search").then((m) => m.UniversitySearch),
);

const triggerClass =
  "inline-flex h-10 items-center gap-1.5 rounded-lg border bg-surface px-3 text-body shadow-rest hover:bg-surface-2 data-popup-open:bg-surface-2";

/** University: searchable, A–Z, with an event count next to each name (§5.3). */
function UniversityFilter({ onPicked }: { onPicked?: () => void }) {
  const { data, universityName } = useCalendar();
  const { filters, setFilters } = useFilters();
  const [open, setOpen] = useState(false);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const u of data.universities)
      m.set(
        u.slug,
        data.events.filter((e) => e.scope !== "all" && coversUniversity(e, u.slug)).length,
      );
    return m;
  }, [data]);
  const pick = (slug: string | null) => {
    setFilters({ uni: slug });
    setOpen(false);
    onPicked?.();
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={triggerClass} aria-label="University">
        <span className="text-ink-3">University:</span>
        <span className="max-w-40 truncate font-medium">
          {filters.uni ? universityName(filters.uni) : "All"}
        </span>
        <ChevronDown aria-hidden className="size-4 text-ink-3" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        {open && (
          <UniversitySearch
            universities={data.universities}
            counts={counts}
            selected={filters.uni}
            onPick={pick}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

function BatchFilter() {
  const { data } = useCalendar();
  const { filters, setFilters } = useFilters();
  const options = useMemo(() => batchOptions(data.universities, data.events), [data]);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerClass} aria-label="Batch">
        <span className="text-ink-3">Batch:</span>
        <span className="font-medium">{filters.batch ?? "All"}</span>
        <ChevronDown aria-hidden className="size-4 text-ink-3" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={String(filters.batch ?? "all")}
          onValueChange={(v) => setFilters({ batch: v === "all" ? null : Number(v) })}
        >
          <DropdownMenuRadioItem value="all">All batches</DropdownMenuRadioItem>
          {options.map((b) => (
            <DropdownMenuRadioItem key={b} value={String(b)}>
              Batch {b}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ActivityFilter() {
  const { filters, setFilters } = useFilters();
  const current = ACTIVITY_OPTIONS.find((o) => o.value === filters.type);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerClass} aria-label="Activity">
        <span className="text-ink-3">Type:</span>
        <span className="font-medium">{current?.label ?? "All"}</span>
        <ChevronDown aria-hidden className="size-4 text-ink-3" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={filters.type ?? "all"}
          onValueChange={(v) =>
            setFilters({ type: v === "all" ? null : (v as typeof filters.type) })
          }
        >
          <DropdownMenuRadioItem value="all">All types</DropdownMenuRadioItem>
          {ACTIVITY_OPTIONS.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Search: matches as you type, 150 ms debounce (§5.3). */
function SearchBox({ className }: { className?: string }) {
  const { filters, setFilters, campusLocked } = useFilters();
  const [text, setText] = useState(filters.q);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // When the URL's search changes elsewhere (chip removed, Clear all), show it here too.
  const [seenQ, setSeenQ] = useState(filters.q);
  if (filters.q !== seenQ) {
    setSeenQ(filters.q);
    setText(filters.q);
  }
  return (
    <label className={cn("relative flex h-10 items-center", className)}>
      <span className="sr-only">Search university or activity</span>
      <Search aria-hidden className="pointer-events-none absolute left-3 size-4 text-ink-3" />
      <input
        type="search"
        value={text}
        onChange={(e) => {
          const v = e.target.value;
          setText(v);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setFilters({ q: v }), 150);
        }}
        placeholder={campusLocked ? "Search events" : "Search university or event"}
        className="h-10 w-full rounded-lg border bg-surface pr-3 pl-9 text-body shadow-rest placeholder:text-ink-3"
      />
    </label>
  );
}

/** Active filters as removable chips, with Clear all (§5.3). */
export function FilterChips() {
  const { universityName } = useCalendar();
  const { filters, setFilters, clearFilters, active, campusLocked } = useFilters();
  if (!active) return null;
  const chips: { label: string; clear: () => void }[] = [];
  if (filters.uni && !campusLocked)
    chips.push({
      label: `Viewing: ${universityName(filters.uni)}`,
      clear: () => setFilters({ uni: null }),
    });
  if (filters.batch)
    chips.push({ label: `Batch ${filters.batch}`, clear: () => setFilters({ batch: null }) });
  if (filters.type)
    chips.push({
      label: ACTIVITY_OPTIONS.find((o) => o.value === filters.type)!.label,
      clear: () => setFilters({ type: null }),
    });
  if (filters.q) chips.push({ label: `“${filters.q}”`, clear: () => setFilters({ q: "" }) });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <span
          key={c.label}
          className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-1 pr-1 pl-3 text-small font-medium"
        >
          {c.label}
          <button
            type="button"
            onClick={c.clear}
            aria-label={`Remove ${c.label}`}
            className="rounded-full p-1 hover:bg-border"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={clearFilters}
        className="ml-auto text-small font-medium text-ink-2 underline-offset-4 hover:underline"
      >
        Clear filters
      </button>
    </div>
  );
}

export function FilterBar() {
  const { filters, campusLocked } = useFilters();
  const [sheetOpen, setSheetOpen] = useState(false);
  const active = [campusLocked ? null : filters.uni, filters.batch, filters.type].filter(
    Boolean,
  ).length;
  return (
    <>
      <div className="hidden flex-wrap items-center gap-2 md:flex">
        {!campusLocked && <UniversityFilter />}
        <BatchFilter />
        <ActivityFilter />
        <SearchBox className="min-w-56 flex-1" />
      </div>
      {/* Phones: search stays visible, the rest opens in a bottom sheet (§18) */}
      <div className="flex items-center gap-2 md:hidden">
        <SearchBox className="flex-1" />
        <Button variant="outline" className="h-10 gap-1.5" onClick={() => setSheetOpen(true)}>
          <SlidersHorizontal aria-hidden className="size-4" /> Filters{active > 0 && ` (${active})`}
        </Button>
      </div>
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-8">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col items-stretch gap-3 px-4 [&>*]:w-full [&>*]:justify-between">
            {!campusLocked && <UniversityFilter onPicked={() => setSheetOpen(false)} />}
            <BatchFilter />
            <ActivityFilter />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
