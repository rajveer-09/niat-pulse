// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { toast } from "sonner";

import {
  bulkMarkDone as bulkMarkDoneAction,
  markDone as markDoneAction,
  restoreEvent,
  setResolved,
  undoStatus as undoStatusAction,
} from "@/server/actions/events";

import { useCalendar } from "./context";
import type { PublicEvent } from "./types";

/**
 * Event actions with instant feedback (§6.6): the change shows at once and rolls back with a
 * message if saving fails. Status changes are confirmed first, with a remark (askToConfirm,
 * user 11 Nov 2026); taking one back is "Undo" on the event, which asks again. Each returns
 * whether it worked.
 */
export function useEventActions() {
  const { patchEvent, dropPatch } = useCalendar();

  return {
    async markDone(e: PublicEvent, remark?: string) {
      patchEvent(e.id, { recordedStatus: "done" });
      const r = await markDoneAction(e.id, remark);
      if (!r.ok) {
        dropPatch(e.id);
        toast.error(r.error);
        return false;
      }
      toast.success(`Marked as done: ${e.title}`);
      return true;
    },

    /** Undo: "Done", "Didn't happen" or a reschedule, back to no recorded status. */
    async undoStatus(e: PublicEvent, remark: string) {
      const previous = e.recordedStatus;
      patchEvent(e.id, { recordedStatus: null });
      const r = await undoStatusAction(e.id, remark);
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

    async close(e: PublicEvent, remark?: string) {
      const r = await setResolved(e.id, true, remark);
      if (!r.ok) {
        toast.error(r.error);
        return false;
      }
      toast.success(`Closed: ${e.title}`);
      return true;
    },

    async bulkMarkDone(ids: string[], remark?: string) {
      for (const id of ids) patchEvent(id, { recordedStatus: "done" });
      const r = await bulkMarkDoneAction(ids, remark);
      if (!r.ok) {
        ids.forEach(dropPatch);
        toast.error(r.error);
        return false;
      }
      toast.success(`${r.count} ${r.count === 1 ? "event" : "events"} marked as done`);
      return true;
    },

    /** After a delete (asked first, with a reason): Undo restores it. */
    deleted(e: PublicEvent) {
      toast.success(`Removed: ${e.title}`, {
        duration: 10_000,
        action: {
          label: "Undo",
          onClick: async () => {
            const r = await restoreEvent(e.id);
            if (!r.ok) toast.error(r.error ?? "Couldn't undo");
          },
        },
      });
    },

    /** After "Didn't happen" (asked with a reason and remark). Undo is on the event, asked again. */
    didntHappen(e: PublicEvent, createdEventId: string | null) {
      toast.success(
        createdEventId ? `Rescheduled: ${e.title}` : `Marked as didn't happen: ${e.title}`,
      );
    },
  };
}
