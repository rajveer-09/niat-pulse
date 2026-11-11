// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import {
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleDotDashed,
  CircleHelp,
  CircleX,
  Clock3,
  Hourglass,
  type LucideIcon,
  RotateCw,
} from "lucide-react";

import type { EventStatus } from "@/domain/status";

/**
 * One icon per state, drawn with lucide so they look the same on every device (typed symbols like
 * ● ◐ ✕ change with the font). §6.2 still applies: an icon always comes with a word.
 */
export const STATUS_ICON: Record<EventStatus | "ended", LucideIcon> = {
  upcoming: Clock3,
  ongoing: CircleDot,
  awaiting_confirmation: Hourglass,
  done: CircleCheck,
  didnt_happen: CircleX,
  rescheduled: RotateCw,
  dates_not_fixed: CalendarClock,
  tentative: CircleHelp,
  ended: CircleCheck,
};

/** A batch's planning for the month (§7.5): planned, partly planned, nothing yet. */
export const HEALTH_ICON = {
  planned: CircleCheck,
  partly: CircleDotDashed,
  not_planned: CircleDashed,
} as const satisfies Record<string, LucideIcon>;
