// NIAT Campuswise Calendar · Author: Rajveer Sharma · 13 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

import { TEAM_PARAM } from "@/features/calendar/campus-link";

/**
 * "Back to team view" on the student pages (user, 13 Nov 2026). Only in a tab opened through
 * Student view: that link carries ?team=1, which this tab remembers (sessionStorage, so it ends
 * with the tab) and then drops from the address, so a copied link never carries it. Ordinary
 * visitors never see it, so nothing public points at sign-in.
 */
const KEY = "niat-pulse-team-return";
const listeners = new Set<() => void>();

function fromAddress(): boolean {
  return new URLSearchParams(window.location.search).has(TEAM_PARAM);
}
function remembered(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function TeamReturn({ campus, className }: { campus?: string | null; className?: string }) {
  const show = useSyncExternalStore(
    subscribe,
    () => fromAddress() || remembered(),
    () => false,
  );
  useEffect(() => {
    if (!fromAddress()) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // Without storage the button lasts until the next page
    }
    const url = new URL(window.location.href);
    url.searchParams.delete(TEAM_PARAM);
    window.history.replaceState(window.history.state, "", url);
    for (const fn of listeners) fn();
  }, []);
  if (!show) return null;
  return (
    // A full page load: the team app is a different part of the site
    <a
      href={campus ? `/app?uni=${encodeURIComponent(campus)}` : "/app"}
      className={
        "inline-flex h-9 items-center gap-1.5 rounded-full border border-overlay/15 px-3.5 text-[0.875rem] font-semibold text-ink no-underline transition-colors hover:bg-overlay/10 " +
        (className ?? "")
      }
    >
      <ArrowLeft aria-hidden className="size-4" />
      <span className="max-sm:hidden">Back to team view</span>
      <span className="sm:hidden">Team view</span>
    </a>
  );
}
