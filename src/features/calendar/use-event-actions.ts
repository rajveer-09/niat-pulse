// NIAT Pulse · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { toast } from "sonner";

import {
  bulkMarkDone as bulkMarkDoneAction,
  bulkUndoDone,
  markDone as markDoneAction,
  restoreEvent,
  revertStatus,
  setResolved,
  undoStatus as undoStatusAction,
} from "@/server/actions/events";

import { useCalendar } from "./context";
import type { PublicEvent } from "./types";

/**
 * Event actions with instant feedback (§6.6): the change shows at once, a toast confirms it with
 * Undo for 10 seconds, and it rolls back with a message if saving fails. After that, "Undo" in the
 * event drawer (and on Needs attention) takes a status back at any time (undoStatus).
 */
export function useEventActions() {
  const { patchEvent, dropPatch } = useCalendar();

  const undoable = (message: string, undo: () => Promise<{ ok: boolean; error?: string }>) =>
    toast.success(message, {
      duration: 10_000,
      action: {
        label: "Undo",
        onClick: async () => {
          const r = await undo();
          if (!r.ok) toast.error(r.error ?? "Couldn't undo");
        },
      },
    });

  return {
    async markDone(e: PublicEvent) {
      const previous = e.recordedStatus;
      patchEvent(e.id, { recordedStatus: "done" });
      const r = await markDoneAction(e.id);
      if (!r.ok) {
        dropPatch(e.id);
        toast.error(r.error);
        return;
      }
      undoable(`Marked as done: ${e.title}`, () => {
        patchEvent(e.id, { recordedStatus: previous });
        return revertStatus(e.id, previous);
      });
    },

    async clearStatus(e: PublicEvent) {
      const previous = e.recordedStatus;
      patchEvent(e.id, { recordedStatus: null });
      const r = await revertStatus(e.id, null);
      if (!r.ok) {
        dropPatch(e.id);
        toast.error(r.error);
        return;
      }
      undoable(`Status undone: ${e.title}`, () => revertStatus(e.id, previous));
    },

    /** Undo later: "Done", "Didn't happen" or a reschedule, back to no recorded status. */
    async undoStatus(e: PublicEvent) {
      const previous = e.recordedStatus;
      patchEvent(e.id, { recordedStatus: null });
      const r = await undoStatusAction(e.id);
      if (!r.ok) {
        patchEvent(e.id, { recordedStatus: previous });
        toast.error(r.error);
        return false;
      }
      toast.success(
        r.removedNewDates
          ? `Undone: ${e.title}. The new dates from the reschedule were removed too.`
          : `Undone: ${e.title}. You can mark it again any time.`,
      );
      return true;
    },

    async close(e: PublicEvent) {
      const r = await setResolved(e.id, true);
      if (!r.ok) return void toast.error(r.error);
      undoable(`Closed: ${e.title}`, () => setResolved(e.id, false));
    },

    async bulkMarkDone(ids: string[]) {
      for (const id of ids) patchEvent(id, { recordedStatus: "done" });
      const r = await bulkMarkDoneAction(ids);
      if (!r.ok) {
        ids.forEach(dropPatch);
        toast.error(r.error);
        return false;
      }
      const changed = r.ids;
      undoable(`${r.count} ${r.count === 1 ? "event" : "events"} marked as done`, async () => {
        for (const id of changed) patchEvent(id, { recordedStatus: null });
        return bulkUndoDone(changed);
      });
      return true;
    },

    /** After a delete: Undo restores it. */
    deleted(e: PublicEvent) {
      undoable(`Removed: ${e.title}`, () => restoreEvent(e.id));
    },

    /** After "Didn't happen": Undo puts the status back (the remark stays, §9.3). */
    didntHappen(e: PublicEvent, createdEventId: string | null) {
      const previous = e.recordedStatus;
      undoable(
        createdEventId ? `Rescheduled: ${e.title}` : `Marked as didn't happen: ${e.title}`,
        () => {
          patchEvent(e.id, { recordedStatus: previous });
          return revertStatus(e.id, previous, createdEventId);
        },
      );
    },
  };
}
