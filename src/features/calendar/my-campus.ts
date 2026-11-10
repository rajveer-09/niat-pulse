// NIAT Pulse · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

/**
 * "My campus" (UI_REVAMP_PLAN.md §4): a student picks their university and batch once; it's
 * remembered on that device only (localStorage), never sent anywhere, and works without sign-in.
 * Also holds whether the "Find your campus" picker is open, so any screen can open it.
 */
import { useSyncExternalStore } from "react";

export interface MyCampus {
  slug: string;
  batch: number | null;
}

const KEY = "niat-pulse.my-campus";
const listeners = new Set<() => void>();
let pickerOpen = false;
let cached: { raw: string | null; value: MyCampus | null } = { raw: null, value: null };

function emit() {
  listeners.forEach((l) => l());
}

function read(): MyCampus | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cached.raw) return cached.value;
    const parsed = raw ? (JSON.parse(raw) as MyCampus) : null;
    const value =
      parsed && typeof parsed.slug === "string"
        ? { slug: parsed.slug, batch: typeof parsed.batch === "number" ? parsed.batch : null }
        : null;
    cached = { raw, value };
    return value;
  } catch {
    return null; // storage blocked (private mode): the app works as if nothing is saved
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setMyCampus(value: MyCampus | null) {
  try {
    if (value) window.localStorage.setItem(KEY, JSON.stringify(value));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: ignore */
  }
  emit();
}

/** The saved campus, or null. Always null on the server and in the first render (no flash of wrong data). */
export function useMyCampus(): MyCampus | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function openCampusPicker(open = true) {
  pickerOpen = open;
  emit();
}

export function useCampusPickerOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => pickerOpen,
    () => false,
  );
}
