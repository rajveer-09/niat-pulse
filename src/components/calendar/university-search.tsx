// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { Check } from "lucide-react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { PublicUniversity } from "@/features/calendar/types";
import { cn } from "@/lib/utils";

/**
 * The searchable university list inside the University filter. Its own file so the search library
 * loads only when someone opens the filter, not with every page.
 */
export function UniversitySearch({
  universities,
  counts,
  selected,
  onPick,
}: {
  universities: readonly PublicUniversity[];
  counts: Map<string, number>;
  selected: string | null;
  onPick: (slug: string | null) => void;
}) {
  return (
    <Command>
      <CommandInput placeholder="Search universities" />
      <CommandList className="max-h-80">
        <CommandEmpty>No university with that name.</CommandEmpty>
        <CommandGroup>
          <CommandItem value="__all" onSelect={() => onPick(null)}>
            <Check aria-hidden className={cn("size-4", selected ? "opacity-0" : "opacity-100")} />
            All universities
          </CommandItem>
          {universities.map((u) => (
            <CommandItem key={u.slug} value={u.name} onSelect={() => onPick(u.slug)}>
              <Check
                aria-hidden
                className={cn("size-4", selected === u.slug ? "opacity-100" : "opacity-0")}
              />
              <span className="flex-1 truncate">{u.name}</span>
              <span className="text-small text-ink-3 tabular-nums">{counts.get(u.slug)}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
