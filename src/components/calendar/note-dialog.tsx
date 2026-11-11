// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useConfirm } from "@/components/admin/confirm-dialog";
import { CalendarPlus } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateRange } from "@/domain/format";
import type { PublicNote } from "@/features/calendar/types";
import { noteInputSchema } from "@/features/notes/input";
import { cn } from "@/lib/utils";
import { archiveNote, saveNote } from "@/server/actions/notes";

const inputClass =
  "h-11 w-full rounded-xl border bg-surface px-3.5 text-body transition-colors focus-visible:border-crimson";

/**
 * Edit a heads-up note, or add its dates once they're known. Opened by clicking
 * a note on Today or in the Month rail; only for people who can manage reference data (the server
 * checks again).
 */
export function NoteDialog({ note, onClose }: { note: PublicNote | null; onClose: () => void }) {
  return (
    <Dialog open={note !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {note && <NoteForm key={note.id} note={note} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function NoteForm({ note, onClose }: { note: PublicNote; onClose: () => void }) {
  const undated = note.startDate === null;
  const [f, setF] = useState({
    title: note.title,
    whenText: note.whenText,
    audience: note.audience ?? "",
    detail: note.detail ?? "",
    startDate: note.startDate ?? "",
    endDate: note.endDate ?? "",
  });
  // Until someone types their own wording, "When" follows the dates they pick
  const [whenTouched, setWhenTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [pending, start] = useTransition();

  const setDates = (startDate: string, endDate: string) =>
    setF((s) => ({
      ...s,
      startDate,
      endDate,
      whenText:
        whenTouched || !startDate ? s.whenText : formatDateRange(startDate, endDate || startDate),
    }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = { id: note.id, ...f };
    const check = noteInputSchema.safeParse(input);
    if (!check.success) return setError(check.error.issues[0]?.message ?? "Please check the form.");
    setError(null);
    start(async () => {
      const r = await saveNote(input);
      if (!r.ok) return setError(r.error);
      toast.success(undated && f.startDate ? `Dates added: ${f.title}` : `Saved: ${f.title}`);
      onClose();
    });
  };

  const [confirmUi, ask] = useConfirm();
  const remove = () =>
    ask({
      title: "Take this note off the heads-up list?",
      body: `“${note.title}” is no longer shown to the team. The history keeps a record.`,
      confirmLabel: "Remove note",
      destructive: true,
      run: removeNow,
    });
  const removeNow = () =>
    start(async () => {
      const r = await archiveNote(note.id);
      if (!r.ok) return setError(r.error);
      toast.success(`Taken off the heads-up list: ${note.title}`);
      onClose();
    });

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{undated ? "Add dates or edit" : "Edit heads-up note"}</DialogTitle>
        <DialogDescription>
          {undated
            ? "The dates aren't fixed yet. Add them once they're known, or update the wording."
            : "Only the team sees heads-up notes."}
        </DialogDescription>
      </DialogHeader>

      <fieldset className="flex flex-col gap-1.5 rounded-xl border border-dashed border-overlay/15 p-3.5">
        <legend className="px-1 font-semibold">
          <CalendarPlus aria-hidden className="mr-1.5 inline size-4 align-[-0.15em] text-ink-3" />
          Dates
        </legend>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            className={cn(inputClass, "w-auto")}
            value={f.startDate}
            onChange={(e) =>
              setDates(
                e.target.value,
                !f.endDate || f.endDate < e.target.value ? e.target.value : f.endDate,
              )
            }
          />
          <span className="text-ink-3">–</span>
          <input
            type="date"
            aria-label="End date"
            className={cn(inputClass, "w-auto")}
            value={f.endDate}
            min={f.startDate || undefined}
            disabled={!f.startDate}
            onChange={(e) => setDates(f.startDate, e.target.value)}
          />
          {f.startDate && (
            <button
              type="button"
              onClick={() => setDates("", "")}
              className="h-9 px-2 text-small font-semibold text-ink-2 hover:text-ink"
            >
              Clear dates
            </button>
          )}
        </div>
        <p className="text-small text-ink-3">
          {f.startDate ? "Shows in these weeks on the Month view." : "Not fixed yet."}
        </p>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Name</span>
        <input
          className={inputClass}
          value={f.title}
          onChange={(e) => setF((s) => ({ ...s, title: e.target.value }))}
          maxLength={200}
          required
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">When, in words</span>
        <input
          className={inputClass}
          value={f.whenText}
          onChange={(e) => {
            setWhenTouched(true);
            setF((s) => ({ ...s, whenText: e.target.value }));
          }}
          maxLength={200}
          placeholder="e.g. 2nd week of Nov"
          required
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">
          For whom <span className="font-normal text-ink-3">(optional)</span>
        </span>
        <input
          className={inputClass}
          value={f.audience}
          onChange={(e) => setF((s) => ({ ...s, audience: e.target.value }))}
          maxLength={200}
          placeholder="e.g. All campuses"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">
          Details <span className="font-normal text-ink-3">(optional)</span>
        </span>
        <textarea
          className={cn(inputClass, "h-auto min-h-20 py-2.5")}
          value={f.detail}
          onChange={(e) => setF((s) => ({ ...s, detail: e.target.value }))}
          maxLength={1000}
        />
      </label>

      {error && (
        <p role="alert" className="text-small font-medium text-status-red-fg">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="brand" size="lg" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <span className="ml-auto">
          {confirmRemove ? (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="text-status-red-fg"
              onClick={remove}
              disabled={pending}
            >
              Yes, take it off
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="text-ink-2"
              onClick={() => setConfirmRemove(true)}
              disabled={pending}
            >
              Take off the list
            </Button>
          )}
        </span>
      </div>
      {confirmUi}
    </form>
  );
}
