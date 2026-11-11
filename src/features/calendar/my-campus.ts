// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

/**
 * "My campus": a visitor picks their university (and batch) once and the public calendar opens at
 * that campus's own pages (/<campus>, client 11 Nov 2026). The choice is kept in localStorage,
 * plus a small cookie with just the campus so the site root can forward straight to it.
 */
import { useSyncExternalStore } from "react";

import { CAMPUS_COOKIE } from "./campus-link";

export interface MyCampus {
  slug: string;
  batch: number | null;
}

const KEY = "niat-pulse.my-campus";

const listeners = new Set<() => void>();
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
  document.cookie = value
    ? `${CAMPUS_COOKIE}=${encodeURIComponent(value.slug)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`
    : `${CAMPUS_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
  emit();
}

/** The saved campus, or null. Always null on the server and in the first render (no flash of wrong data). */
export function useMyCampus(): MyCampus | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
