// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { Undo2 } from "lucide-react";
import { useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { PublicEvent } from "@/features/calendar/types";
import { useEventActions } from "@/features/calendar/use-event-actions";

import { UNDO_LABEL } from "./undo-labels";

export { UNDO_LABEL };

/**
 * Asks before taking back "Didn't happen" or a reschedule: they came with a reason, and a
 * reschedule may have added new dates. ("Done" goes back without asking.)
 */
export function UndoStatusDialog({
  event,
  open,
  onClose,
}: {
  event: PublicEvent;
  open: boolean;
  onClose: () => void;
}) {
  const actions = useEventActions();
  const [pending, start] = useTransition();
  const rescheduled = event.recordedStatus === "rescheduled";
  return (
    <ConfirmDialog
      open={open}
      title={rescheduled ? "Undo the reschedule?" : "Undo “Didn't happen”?"}
      confirmLabel={rescheduled ? "Undo reschedule" : "Undo"}
      pending={pending}
      onConfirm={() =>
        start(async () => {
          await actions.undoStatus(event);
          onClose();
        })
      }
      onCancel={onClose}
    >
      <>
        “{event.title}” goes back to having no status, so it can be marked done or didn&apos;t
        happen again.
        {rescheduled &&
          " The new dates added by the reschedule are removed too, unless they already have a status of their own."}{" "}
        The remark stays, and the change is kept in the history.
      </>
    </ConfirmDialog>
  );
}

/**
 * Undo a recorded status at any time, after the toast's Undo has gone. "Done"
 * goes back at once (marking it done again is one click); the others ask first. The remark always
 * stays.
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
  const actions = useEventActions();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const status = event.recordedStatus;
  if (!status) return null;

  return (
    <>
      <Button
        variant="ghost"
        size={size}
        className={className}
        disabled={pending}
        onClick={() =>
          status === "done"
            ? start(async () => void (await actions.undoStatus(event)))
            : setAsking(true)
        }
      >
        <Undo2 aria-hidden /> {UNDO_LABEL[status]}
      </Button>
      <UndoStatusDialog event={event} open={asking} onClose={() => setAsking(false)} />
    </>
  );
}
