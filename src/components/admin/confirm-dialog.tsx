// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { type ReactNode, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Asks before a change to a person (confirm before each deactivate,
 * reactivate and delete). Says exactly what will happen; the destructive kind gets a red button.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  destructive = false,
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-[1.25rem] font-black tracking-[-0.02em]">
            {title}
          </DialogTitle>
          <DialogDescription className="text-ink-2">{children}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-full border border-overlay/15 px-5 font-semibold text-ink hover:bg-overlay/[.05]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className={cn(
              "h-11 rounded-full px-5 font-bold text-white disabled:opacity-60",
              destructive ? "bg-status-red hover:opacity-90" : "bg-[#E11D48] hover:bg-[#EF2D57]",
            )}
          >
            {pending ? "Working…" : confirmLabel}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ConfirmAsk {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  run: () => void;
}

/**
 * Ask before an important change (user, 11 Nov 2026): `ask({...})` opens the dialog, and
 * `run` happens only on confirm. Render the returned element once.
 */
export function useConfirm() {
  const [asking, setAsking] = useState<ConfirmAsk | null>(null);
  const dialog = (
    <ConfirmDialog
      open={!!asking}
      title={asking?.title ?? ""}
      confirmLabel={asking?.confirmLabel ?? "Confirm"}
      destructive={asking?.destructive}
      onConfirm={() => {
        asking?.run();
        setAsking(null);
      }}
      onCancel={() => setAsking(null)}
    >
      {asking?.body}
    </ConfirmDialog>
  );
  return [dialog, setAsking] as const;
}
