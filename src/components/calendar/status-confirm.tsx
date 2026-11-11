// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useId, useState, useTransition } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatEventDates, plural } from "@/domain/format";
import {
  closeConfirm,
  type ConfirmRequest,
  useConfirmRequest,
} from "@/features/calendar/confirm-action";
import { useCalendar } from "@/features/calendar/context";
import { placeLabel } from "@/features/calendar/selectors";
import { useEventActions } from "@/features/calendar/use-event-actions";
import { cn } from "@/lib/utils";

import { UNDO_LABEL } from "./undo-labels";

/**
 * Asks before every status change (user, 11 Nov 2026): what will happen to which event, and a
 * remark that is saved with the change. Undo needs a remark; Done and Close may have one.
 */
export function StatusConfirmDialog() {
  const current = useConfirmRequest();
  return (
    <Dialog open={!!current} onOpenChange={(o) => !o && closeConfirm()}>
      <DialogContent className="sm:max-w-lg">
        {/* A fresh form for every request */}
        {current && <ConfirmBody key={current.id} request={current.request} />}
      </DialogContent>
    </Dialog>
  );
}

function ConfirmBody({ request }: { request: ConfirmRequest }) {
  const { universityName } = useCalendar();
  const actions = useEventActions();
  const [remark, setRemark] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fieldId = useId();

  const event = request.kind === "bulk_done" ? null : request.event;
  const status = event?.recordedStatus ?? null;
  const required = request.kind === "undo";
  const copy = {
    done: {
      title: "Mark this event as done?",
      body: "It moves out of “Awaiting confirmation” and counts as completed.",
      confirm: "Yes, mark done",
      placeholder: "How did it go? (optional)",
    },
    close: {
      title: "Close this “Didn't happen” item?",
      body: "It leaves Needs attention without new dates. The status stays “Didn't happen”.",
      confirm: "Close it",
      placeholder: "Why is it closed without new dates? (optional)",
    },
    undo: {
      title: status ? `${UNDO_LABEL[status]}?` : "Undo this status?",
      body:
        status === "rescheduled"
          ? "The event goes back to having no status. The new dates added by the reschedule are removed too, unless they already have a status of their own."
          : "The event goes back to having no status, so it can be marked again.",
      confirm: status ? UNDO_LABEL[status] : "Undo",
      placeholder: "Why is it being undone?",
    },
    bulk_done: {
      title:
        request.kind === "bulk_done" ? `Mark ${plural(request.ids.length, "event")} as done?` : "",
      body: "Events that already have a status are left as they are. A remark here is added to each one.",
      confirm: "Yes, mark done",
      placeholder: "A remark for all of them (optional)",
    },
  }[request.kind];

  const confirm = () => {
    const text = remark.trim();
    if (required && !text) {
      setError("Write a remark: say why.");
      return;
    }
    start(async () => {
      let ok = false;
      if (request.kind === "done") ok = await actions.markDone(request.event, text);
      else if (request.kind === "close") ok = await actions.close(request.event, text);
      else if (request.kind === "undo") ok = await actions.undoStatus(request.event, text);
      else {
        ok = await actions.bulkMarkDone(request.ids, text);
        if (ok) request.onDone?.();
      }
      if (ok) closeConfirm();
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-heading text-[1.25rem] font-black tracking-[-0.02em]">
          {copy.title}
        </DialogTitle>
        <DialogDescription className="text-ink-2">{copy.body}</DialogDescription>
      </DialogHeader>

      {event && (
        <div className="rounded-xl border border-overlay/10 bg-overlay/[.03] px-4 py-3">
          <p className="font-semibold text-ink">{event.title}</p>
          <p className="text-small text-ink-2">
            {placeLabel(event, universityName)}
            {event.batch !== null && ` · Batch ${event.batch}`} · {formatEventDates(event)}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldId} className="text-small font-semibold text-ink">
          Remark{" "}
          <span className="font-normal text-ink-3">{required ? "(required)" : "(optional)"}</span>
        </label>
        <textarea
          id={fieldId}
          value={remark}
          onChange={(e) => {
            setRemark(e.target.value);
            if (error) setError(null);
          }}
          maxLength={1000}
          rows={3}
          placeholder={copy.placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={cn(
            "w-full resize-none rounded-xl border bg-surface px-3 py-2.5 text-body text-ink placeholder:text-ink-3 focus:border-[#E11D48]/60 focus:outline-none",
            error && "border-status-red",
          )}
        />
        {error ? (
          <p id={`${fieldId}-error`} className="text-small text-status-red-fg">
            {error}
          </p>
        ) : (
          <p className="text-small text-ink-3">Saved with the change and shown on the event.</p>
        )}
      </div>

      <DialogFooter className="gap-2">
        <button
          type="button"
          onClick={closeConfirm}
          className="h-11 rounded-full border border-overlay/15 px-5 font-semibold text-ink hover:bg-overlay/[.05]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={confirm}
          className="h-11 rounded-full bg-[#E11D48] px-5 font-bold text-white hover:bg-[#EF2D57] disabled:opacity-60"
        >
          {pending ? "Saving…" : copy.confirm}
        </button>
      </DialogFooter>
    </>
  );
}
