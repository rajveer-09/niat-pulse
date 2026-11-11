// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { askToConfirm } from "@/features/calendar/confirm-action";
import type { PublicEvent } from "@/features/calendar/types";

import { UNDO_LABEL } from "./undo-labels";

export { UNDO_LABEL };

/**
 * Undo a recorded status at any time. Always asks first, with a remark saying why (user,
 * 11 Nov 2026; status-confirm.tsx). Earlier remarks always stay.
 */
export function UndoStatusButton({
  event,
  size = "lg",
  className,
}: {
  event: PublicEvent;
  size?: "default" | "lg";
  className?: string;
}) {
  const status = event.recordedStatus;
  if (!status) return null;
  return (
    <Button
      variant="ghost"
      size={size}
      className={className}
      onClick={() => askToConfirm({ kind: "undo", event })}
    >
      <Undo2 aria-hidden /> {UNDO_LABEL[status]}
    </Button>
  );
}
