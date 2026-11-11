// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

/**
 * Status changes are big things (user, 11 Nov 2026): every Done, Close and Undo asks first, with a
 * remark. Any screen calls askToConfirm(); one dialog (status-confirm.tsx) answers.
 */
import { useSyncExternalStore } from "react";

import type { PublicEvent } from "./types";

export type ConfirmRequest =
  | { kind: "done"; event: PublicEvent }
  | { kind: "close"; event: PublicEvent }
  | { kind: "undo"; event: PublicEvent }
  | { kind: "bulk_done"; ids: string[]; onDone?: () => void };

let current: { id: number; request: ConfirmRequest } | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function askToConfirm(request: ConfirmRequest) {
  current = { id: nextId++, request };
  emit();
}

export function closeConfirm() {
  current = null;
  emit();
}

export function useConfirmRequest() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
