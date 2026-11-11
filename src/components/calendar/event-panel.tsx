// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import {
  CalendarPlus,
  Check,
  ChevronDown,
  CircleX,
  History,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { can } from "@/domain/permissions";
import { eventStatus } from "@/domain/status";
import { useCalendar } from "@/features/calendar/context";
import { askToConfirm } from "@/features/calendar/confirm-action";
import type { PublicEvent } from "@/features/calendar/types";
import { REASON_LABEL } from "@/features/events/input";
import { addRemark, editRemark, type EventDetails, getEventDetails } from "@/server/actions/events";
import { cn } from "@/lib/utils";

import { UndoStatusButton } from "./undo-status";

const HISTORY_LABEL: Record<string, string> = {
  "event.create": "Added",
  "event.update": "Edited",
  "event.reschedule": "Rescheduled",
  "event.mark_done": "Marked as done",
  "event.didnt_happen": "Marked as didn't happen",
  "event.undo_status": "Status undone",
  "event.close": "Closed",
  "event.reopen": "Reopened",
  "event.delete": "Removed",
  "event.restore": "Restored",
};

function when(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/**
 * Signed-in part of the event drawer (§6.5): actions the role allows (§11), the remarks timeline
 * (§9.3) and the change history. Never rendered for public viewers.
 */
export function EventPanel({ event }: { event: PublicEvent }) {
  const { actor, today, openEditor, meta } = useCalendar();
  const [details, setDetails] = useState<{ eventId: string; data: EventDetails } | null>(null);
  const [reload, setReload] = useState(0);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [pending, start] = useTransition();
  const remarkCount = meta(event.id)?.remarkCount ?? 0;

  useEffect(() => {
    let live = true;
    getEventDetails(event.id).then((r) => {
      if (live && r.ok)
        setDetails({ eventId: event.id, data: { remarks: r.remarks, history: r.history } });
    });
    return () => {
      live = false;
    };
  }, [event.id, reload, remarkCount]);

  const loaded = details?.eventId === event.id ? details.data : null;
  const target = { scope: event.scope, universityIds: event.universityIds };
  const canStatus = can(actor, "mark_status", target);
  const status = eventStatus(event, { today });
  const started = !!event.startDate && event.startDate <= today;

  return (
    <div className="flex flex-col gap-5 px-5 py-4">
      {/* Dates not fixed yet (or only the week): say so, and offer to add them */}
      {event.datePrecision !== "day" && can(actor, "edit_event", target) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-overlay/15 px-3.5 py-3">
          <CalendarPlus aria-hidden className="size-4 shrink-0 text-ink-3" />
          <p className="min-w-0 flex-1 text-small text-ink-2">
            {event.datePrecision === "none"
              ? "The dates aren't fixed yet."
              : "Only the week is known so far."}{" "}
            Add them once they&apos;re known.
          </p>
          <Button
            variant="brand"
            size="lg"
            onClick={() => openEditor({ kind: "edit", eventId: event.id, addDates: true })}
          >
            Add dates
          </Button>
        </div>
      )}
      {/* Actions (§6.5): only what the role allows */}
      <div className="flex flex-wrap gap-2">
        {can(actor, "edit_event", target) && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => openEditor({ kind: "edit", eventId: event.id })}
          >
            <Pencil aria-hidden /> Edit
          </Button>
        )}
        {canStatus && !event.recordedStatus && started && event.datePrecision === "day" && (
          <Button variant="outline" size="lg" onClick={() => askToConfirm({ kind: "done", event })}>
            <Check aria-hidden /> Mark done
          </Button>
        )}
        {canStatus && (!event.recordedStatus || event.recordedStatus === "done") && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => openEditor({ kind: "didnt", eventId: event.id })}
          >
            <CircleX aria-hidden /> Didn&apos;t happen
          </Button>
        )}
        {canStatus && event.recordedStatus === "didnt_happen" && (
          <>
            <Button
              variant="outline"
              size="lg"
              onClick={() => openEditor({ kind: "didnt", eventId: event.id, reschedule: true })}
            >
              <RotateCcw aria-hidden /> Reschedule
            </Button>
            {!meta(event.id)?.resolved && (
              <Button
                variant="outline"
                size="lg"
                onClick={() => askToConfirm({ kind: "close", event })}
              >
                Close
              </Button>
            )}
          </>
        )}
        {/* Undo at any time: Done, Didn't happen or a reschedule */}
        {canStatus && <UndoStatusButton event={event} />}
        {can(actor, "delete_event") && (
          <Button
            variant="ghost"
            size="lg"
            className="text-status-red-fg"
            onClick={() => openEditor({ kind: "delete", eventId: event.id })}
          >
            <Trash2 aria-hidden /> Remove
          </Button>
        )}
      </div>
      {status === "awaiting_confirmation" && canStatus && (
        <p className="rounded-xl bg-status-amber-bg px-3.5 py-2.5 text-small text-status-amber-fg">
          This event has ended. Did it happen?
        </p>
      )}

      {/* Remarks (§9.3) */}
      <section aria-labelledby="remarks-title" className="flex flex-col gap-3">
        <h3
          id="remarks-title"
          className="text-small font-semibold tracking-wide text-ink-3 uppercase"
        >
          Remarks
        </h3>
        {can(actor, "add_remark", target) && (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await addRemark(event.id, text);
                if (!r.ok) return void toast.error(r.error);
                setText("");
                setReload((n) => n + 1);
                toast.success("Remark added");
              });
            }}
          >
            <label htmlFor="new-remark" className="sr-only">
              Add a remark
            </label>
            <textarea
              id="new-remark"
              rows={2}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Add a remark"
              className="w-full rounded-xl border bg-surface px-3.5 py-2.5 shadow-rest focus-visible:border-crimson"
            />
            <div className="flex items-center justify-between">
              <span className="text-small text-ink-3">
                {text.length
                  ? `${text.length} / 1,000`
                  : "Remarks are kept for good and never shown publicly."}
              </span>
              <Button type="submit" size="lg" disabled={!text.trim() || pending}>
                Add remark
              </Button>
            </div>
          </form>
        )}
        {!loaded ? (
          <p className="text-ink-3">Loading remarks…</p>
        ) : loaded.remarks.length === 0 ? (
          <p className="text-ink-2">No remarks yet.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {loaded.remarks.map((r) => (
              <li key={r.id} className="flex gap-3">
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-crimson font-heading text-[0.6875rem] font-bold text-white"
                >
                  {initials(r.authorName)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-small text-ink-2">
                    <span className="font-medium text-ink">{r.authorName}</span> ·{" "}
                    {when(r.createdAt)}
                    {r.editedAt && " · edited"}
                    {r.reason && (
                      <span className="ml-1 rounded-full bg-status-red-bg px-2 py-0.5 text-status-red-fg">
                        {REASON_LABEL[r.reason] ?? r.reason}
                      </span>
                    )}
                  </p>
                  {editing?.id === r.id ? (
                    <form
                      className="mt-1 flex flex-col gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        start(async () => {
                          const res = await editRemark(r.id, editing.text);
                          if (!res.ok) return void toast.error(res.error);
                          setEditing(null);
                          setReload((n) => n + 1);
                        });
                      }}
                    >
                      <textarea
                        aria-label="Edit remark"
                        rows={2}
                        maxLength={1000}
                        value={editing.text}
                        onChange={(e) => setEditing({ id: r.id, text: e.target.value })}
                        className="w-full rounded-xl border bg-surface px-3.5 py-2.5"
                      />
                      <div className="flex gap-2">
                        <Button type="submit" size="sm" disabled={pending}>
                          Save
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditing(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className="mt-1 rounded-2xl rounded-tl-sm border bg-surface px-3.5 py-2.5 break-words whitespace-pre-line">
                      {r.text}
                    </p>
                  )}
                  {r.canEdit && editing?.id !== r.id && (
                    <button
                      type="button"
                      className="mt-1 text-small text-ink-2 underline underline-offset-4"
                      onClick={() => setEditing({ id: r.id, text: r.text })}
                    >
                      Edit (for 15 minutes)
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {loaded && loaded.history.length > 0 && (
        <section>
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            aria-expanded={showHistory}
            className="flex items-center gap-1.5 text-small font-semibold tracking-wide text-ink-3 uppercase hover:text-ink"
          >
            <History aria-hidden className="size-3.5" /> History
            <ChevronDown
              aria-hidden
              className={cn("size-4 transition-transform", showHistory && "rotate-180")}
            />
          </button>
          {showHistory && (
            <ol className="mt-2 flex flex-col gap-1 text-small text-ink-2">
              {loaded.history.map((h, i) => (
                <li key={i}>
                  <span className="text-ink">{HISTORY_LABEL[h.action] ?? h.action}</span> by{" "}
                  {h.personName} · {when(h.at)}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
