// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

import { currentTheme, DEFAULT_THEME, setTheme, subscribeTheme } from "@/features/theme";
import { cn } from "@/lib/utils";

/** The light/dark switch in the top bar: shows the theme it switches to. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => DEFAULT_THEME);
  const next = theme === "dark" ? "light" : "dark";
  const Icon = next === "light" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={cn(className)}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
