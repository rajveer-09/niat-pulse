// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { AlertTriangle } from "lucide-react";
import { type ReactNode, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DEFAULT_CATEGORY_KEYWORDS, suggestCategory } from "@/domain/category";
import { findClashes } from "@/domain/clash";
import { formatEventDates } from "@/domain/format";
import { can } from "@/domain/permissions";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/domain/types";
import { useCalendar } from "@/features/calendar/context";
import { monthLabel, placeLabel } from "@/features/calendar/selectors";
import type { PublicEvent } from "@/features/calendar/types";
import { useEventActions } from "@/features/calendar/use-event-actions";
import {
  DIDNT_HAPPEN_REASONS,
  type DidntHappenReason,
  type EventInput,
  resolveWhen,
  scopeFor,
} from "@/features/events/input";
import { deleteEvent, markDidntHappen, saveEvent } from "@/server/actions/events";
import { cn } from "@/lib/utils";

// ---------- small form pieces ----------

const inputClass =
  "h-11 w-full rounded-xl border bg-surface px-3.5 text-body shadow-rest transition-colors focus-visible:border-crimson disabled:bg-surface-2 disabled:text-ink-2";

function Field({
  label,
  required,
  children,
  hint,
  htmlFor,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-[7.5rem_1fr] sm:items-start sm:gap-3">
      <label htmlFor={htmlFor} className="pt-2.5 font-semibold">
        {label}
        {required && (
          <span aria-hidden className="text-status-red">
            {" "}
            *
          </span>
        )}
      </label>
      <div className="flex min-w-0 flex-col gap-1.5">
        {children}
        {hint && <p className="text-small text-ink-3">{hint}</p>}
      </div>
    </div>
  );
}

function Choice<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" className="flex flex-wrap gap-2 pt-1">
      {options.map((o) => (
        <label
          key={o.value}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border bg-surface px-4 font-medium text-ink-2 transition-colors hover:bg-surface-2 has-checked:border-crimson has-checked:bg-surface-2 has-checked:text-crimson has-focus-visible:ring-2 has-focus-visible:ring-ring dark:has-checked:border-gold-soft dark:has-checked:text-gold-soft"
        >
          <input
            type="radio"
            name={name}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            className="sr-only"
          />
          <span
            aria-hidden
            className="grid size-4 place-items-center rounded-full border-2 border-current"
          >
            {value === o.value && <span className="size-1.5 rounded-full bg-current" />}
          </span>
          {o.label}
        </label>
      ))}
    </div>
  );
}

// ---------- Add / edit (§8) ----------

type UniMode = "one" | "several" | "all";

interface FormState {
  uniMode: UniMode;
  universitySlugs: string[];
  batches: number[];
  title: string;
  category: Category;
  categoryTouched: boolean;
  isExternal: boolean;
  whenKind: "exact" | "week" | "none";
  start: string;
  end: string;
  month: string;
  week: number;
  mode: "campus" | "online";
  audience: "all" | "selected";
  audienceNote: string;
  notes: string;
  isReschedule: boolean | null;
}

function initialState(
  event: PublicEvent | undefined,
  defaults: { universitySlug?: string; date?: string; title?: string } | undefined,
  ownSlugs: string[],
  horizonMonth: string,
): FormState {
  if (event) {
    return {
      uniMode: event.scope === "all" ? "all" : event.universityIds.length > 1 ? "several" : "one",
      universitySlugs: [...event.universityIds],
      batches: event.batch === null ? [] : [event.batch],
      title: event.title,
      category: event.category,
      categoryTouched: true,
      isExternal: event.isExternal,
      whenKind: event.datePrecision === "day" ? "exact" : event.datePrecision,
      start: event.startDate ?? "",
      end: event.endDate ?? "",
      month: event.startDate?.slice(0, 7) ?? horizonMonth,
      week: event.startDate
        ? Math.min(5, Math.floor((Number(event.startDate.slice(8)) - 1) / 7) + 1)
        : 1,
      mode: event.mode,
      audience: event.audience,
      audienceNote: event.audienceNote ?? "",
      notes: "",
      isReschedule: null,
    };
  }
  const uni = defaults?.universitySlug ?? (ownSlugs.length === 1 ? ownSlugs[0] : "");
  return {
    uniMode: "one",
    universitySlugs: uni ? [uni] : [],
    batches: [],
    title: defaults?.title ?? "",
    category: "academic",
    categoryTouched: false,
    isExternal: false,
    whenKind: "exact",
    start: defaults?.date ?? "",
    end: defaults?.date ?? "",
    month: defaults?.date?.slice(0, 7) ?? horizonMonth,
    week: 1,
    mode: "campus",
    audience: "all",
    audienceNote: "",
    notes: "",
    isReschedule: null,
  };
}

function EventForm({
  event,
  defaults,
  addDates,
  onDone,
}: {
  event?: PublicEvent;
  defaults?: { universitySlug?: string; date?: string; title?: string };
  /** Opened from "Add dates": start on Exact dates, with the start date focused. */
  addDates?: boolean;
  onDone: () => void;
}) {
  const { data, actor, today, universityName, universityBySlug } = useCalendar();
  const ownSlugs = actor?.role === "campus_contact" ? [...actor.universityIds] : [];
  const canAllCampus = can(actor, "add_all_campus_event");
  const [f, setF] = useState(() => {
    const s = initialState(event, defaults, ownSlugs, today.slice(0, 7));
    return addDates ? { ...s, whenKind: "exact" as const } : s;
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const uniChoices = ownSlugs.length
    ? data.universities.filter((u) => ownSlugs.includes(u.slug))
    : data.universities;
  const batchChoices =
    f.uniMode === "one" && f.universitySlugs[0]
      ? (universityBySlug.get(f.universitySlugs[0])?.batches ?? [])
      : [...new Set(data.universities.flatMap((u) => u.batches))].sort();
  const titles = useMemo(
    () => [...new Set(data.events.map((e) => e.title))].sort().slice(0, 300),
    [data.events],
  );

  const onTitle = (title: string) => {
    setF((s) => {
      if (s.categoryTouched) return { ...s, title };
      const sug = suggestCategory(title, DEFAULT_CATEGORY_KEYWORDS);
      return sug
        ? { ...s, title, category: sug.category, isExternal: sug.isExternal }
        : { ...s, title };
    });
  };

  const input: EventInput = {
    id: event?.id,
    allCampuses: f.uniMode === "all",
    universitySlugs: f.uniMode === "all" ? [] : f.universitySlugs,
    batches: f.batches,
    title: f.title,
    category: f.category,
    isExternal: f.isExternal,
    when:
      f.whenKind === "exact"
        ? { kind: "exact", start: f.start, end: f.end || f.start }
        : f.whenKind === "week"
          ? { kind: "week", month: f.month, week: f.week }
          : { kind: "none" },
    mode: f.mode,
    audience: f.audience,
    audienceNote: f.audienceNote,
    notes: f.notes,
    isReschedule: f.isReschedule === true,
  };

  // §8 clash check: warns, never blocks
  const clashes = useMemo(() => {
    let dates;
    try {
      dates = resolveWhen(input.when as never);
    } catch {
      return [];
    }
    if (!dates.startDate || (f.whenKind === "exact" && !f.start)) return [];
    const scope = scopeFor({
      allCampuses: f.uniMode === "all",
      universitySlugs: f.universitySlugs,
    });
    const candidates = (f.batches.length ? f.batches : [null]).map((batch) => ({
      id: event?.id ?? "new",
      scope,
      universityIds: scope === "all" ? [] : f.universitySlugs,
      batch,
      title: f.title,
      category: f.category,
      isExternal: f.isExternal,
      recordedStatus: null,
      ...dates,
    }));
    const seen = new Set<string>();
    return candidates
      .flatMap((c) => findClashes(c, data.events))
      .filter((c) => !seen.has(c.event.id) && seen.add(c.event.id))
      .slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    f.whenKind,
    f.start,
    f.end,
    f.month,
    f.week,
    f.uniMode,
    f.universitySlugs,
    f.batches,
    f.title,
    f.category,
    f.isExternal,
    data.events,
  ]);

  const started =
    !!event && event.datePrecision === "day" && !!event.startDate && event.startDate <= today;
  const datesChanged =
    !!event &&
    f.whenKind === "exact" &&
    (f.start !== event.startDate || (f.end || f.start) !== event.endDate);
  const askReschedule = started && datesChanged;

  const submit = (another: boolean) => {
    setError(null);
    if (askReschedule && f.isReschedule === null) {
      setError("Is this a reschedule? Choose an answer below the dates.");
      return;
    }
    start(async () => {
      const r = await saveEvent(input);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(
        event
          ? "Changes saved"
          : r.ids.length > 1
            ? `${r.ids.length} events added (one per batch)`
            : "Event added",
      );
      if (another) {
        setF((s) => ({ ...s, title: "", categoryTouched: false, notes: "", isReschedule: null }));
      } else onDone();
    });
  };

  const horizonMonths = data.horizon.months;

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
    >
      <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
        {/* University */}
        {canAllCampus && !event && (
          <Field label="Where">
            <Choice<UniMode>
              name="unimode"
              value={f.uniMode}
              onChange={(v) =>
                setF((s) => ({
                  ...s,
                  uniMode: v,
                  universitySlugs:
                    v === "all" ? [] : s.universitySlugs.slice(0, v === "one" ? 1 : undefined),
                  batches: [],
                }))
              }
              options={[
                { value: "one", label: "One university" },
                { value: "several", label: "Choose several" },
                { value: "all", label: "All universities" },
              ]}
            />
          </Field>
        )}
        {f.uniMode === "one" && (
          <Field
            label="University"
            required
            htmlFor="ev-uni"
            hint={ownSlugs.length ? "You can add events for your own university." : undefined}
          >
            <select
              id="ev-uni"
              className={inputClass}
              value={f.universitySlugs[0] ?? ""}
              onChange={(e) =>
                setF((s) => ({
                  ...s,
                  universitySlugs: e.target.value ? [e.target.value] : [],
                  batches: [],
                }))
              }
              disabled={uniChoices.length === 1 && !!f.universitySlugs[0]}
              required
            >
              <option value="">Choose a university</option>
              {uniChoices.map((u) => (
                <option key={u.slug} value={u.slug}>
                  {u.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {f.uniMode === "several" && (
          <Field label="Universities" required hint={`${f.universitySlugs.length} chosen`}>
            <div className="grid max-h-52 grid-cols-1 gap-1 overflow-y-auto rounded-xl border bg-surface p-2 shadow-rest sm:grid-cols-2">
              {data.universities.map((u) => (
                <label
                  key={u.slug}
                  className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 transition-colors hover:bg-surface-2 has-checked:bg-surface-2 has-checked:font-semibold"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--brand)]"
                    checked={f.universitySlugs.includes(u.slug)}
                    onChange={(e) =>
                      set(
                        "universitySlugs",
                        e.target.checked
                          ? [...f.universitySlugs, u.slug]
                          : f.universitySlugs.filter((s) => s !== u.slug),
                      )
                    }
                  />
                  {u.name}
                </label>
              ))}
            </div>
          </Field>
        )}

        {/* Batch */}
        <Field
          label="Batch"
          hint={
            event
              ? "Editing changes this batch's event only."
              : "One event per ticked batch, each with its own status. Tick none for every batch (e.g. holidays)."
          }
        >
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2">
            {batchChoices.length === 0 && (
              <span className="text-ink-2">
                {f.universitySlugs.length
                  ? "This university has no batches switched on."
                  : "Choose a university first."}
              </span>
            )}
            {batchChoices.map((b) => (
              <label
                key={b}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border bg-surface px-4 font-semibold text-ink-2 transition-colors hover:bg-surface-2 has-checked:border-batch-chip-foreground has-checked:bg-batch-chip has-checked:text-batch-chip-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <input
                  type={event ? "radio" : "checkbox"}
                  name="batch"
                  className="size-4 accent-[var(--brand)]"
                  checked={f.batches.includes(b)}
                  onChange={(e) =>
                    set(
                      "batches",
                      event
                        ? [b]
                        : e.target.checked
                          ? [...f.batches, b].sort()
                          : f.batches.filter((x) => x !== b),
                    )
                  }
                />
                Batch {b}
              </label>
            ))}
          </div>
        </Field>

        {/* Activity & type */}
        <Field label="Activity" required htmlFor="ev-title" hint="Suggestions appear as you type.">
          <input
            id="ev-title"
            className={inputClass}
            value={f.title}
            onChange={(e) => onTitle(e.target.value)}
            list="ev-titles"
            maxLength={1000}
            required
            placeholder="e.g. MID 1 Exams"
          />
          <datalist id="ev-titles">
            {titles.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>
        <Field
          label="Type"
          required
          htmlFor="ev-type"
          hint={
            !f.categoryTouched && f.title
              ? "Suggested from the name; you can change it."
              : undefined
          }
        >
          <div className="flex flex-wrap items-center gap-4">
            <select
              id="ev-type"
              className={cn(inputClass, "w-auto min-w-44")}
              value={f.category}
              onChange={(e) =>
                setF((s) => ({ ...s, category: e.target.value as Category, categoryTouched: true }))
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                className="size-4 accent-[var(--brand)]"
                checked={f.isExternal}
                onChange={(e) => set("isExternal", e.target.checked)}
              />
              External event
            </label>
          </div>
        </Field>

        {/* When */}
        <Field label="When" required>
          <Choice
            name="when"
            value={f.whenKind}
            onChange={(v) => set("whenKind", v)}
            options={[
              { value: "exact", label: "Exact dates" },
              { value: "week", label: "Week only" },
              { value: "none", label: "Not fixed yet" },
            ]}
          />
          {f.whenKind === "exact" && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Start date"
                autoFocus={addDates}
                className={cn(inputClass, "w-auto")}
                value={f.start}
                onChange={(e) =>
                  setF((s) => ({
                    ...s,
                    start: e.target.value,
                    end: !s.end || s.end < e.target.value ? e.target.value : s.end,
                  }))
                }
                required
              />
              <span className="text-ink-3">–</span>
              <input
                type="date"
                aria-label="End date"
                className={cn(inputClass, "w-auto")}
                value={f.end}
                min={f.start}
                onChange={(e) => set("end", e.target.value)}
              />
            </div>
          )}
          {f.whenKind === "week" && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Week"
                className={cn(inputClass, "w-auto")}
                value={f.week}
                onChange={(e) => set("week", Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5].map((w) => (
                  <option key={w} value={w}>
                    {["1st", "2nd", "3rd", "4th", "5th"][w - 1]} week
                  </option>
                ))}
              </select>
              <span className="text-ink-3">of</span>
              <select
                aria-label="Month"
                className={cn(inputClass, "w-auto")}
                value={f.month}
                onChange={(e) => set("month", e.target.value)}
              >
                {horizonMonths.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)}
                  </option>
                ))}
              </select>
              <span className="text-small text-ink-3">Shows as “Tentative”.</span>
            </div>
          )}
          {f.whenKind === "none" && (
            <p className="text-small text-ink-3">
              Shows as “Dates not fixed yet” and appears on Needs attention.
            </p>
          )}
          {askReschedule && (
            <div
              role="group"
              aria-label="Is this a reschedule?"
              className="rounded-lg border border-status-amber/40 bg-status-amber-bg px-3 py-2 text-status-amber-fg"
            >
              <p className="font-medium">This event has already started. Is this a reschedule?</p>
              <Choice<"yes" | "no">
                name="resched"
                value={f.isReschedule === null ? ("" as "yes") : f.isReschedule ? "yes" : "no"}
                onChange={(v) => set("isReschedule", v === "yes")}
                options={[
                  { value: "yes", label: "Yes, record it as “Rescheduled”" },
                  { value: "no", label: "No, just correct the dates" },
                ]}
              />
            </div>
          )}
        </Field>

        <Field label="Where">
          <Choice
            name="mode"
            value={f.mode}
            onChange={(v) => set("mode", v)}
            options={[
              { value: "campus", label: "On campus" },
              { value: "online", label: "Online" },
            ]}
          />
        </Field>
        <Field label="For">
          <Choice
            name="aud"
            value={f.audience}
            onChange={(v) => set("audience", v)}
            options={[
              { value: "all", label: "All students" },
              { value: "selected", label: "Selected students" },
            ]}
          />
          {f.audience === "selected" && (
            <input
              aria-label="Who?"
              className={inputClass}
              value={f.audienceNote}
              maxLength={1000}
              onChange={(e) => set("audienceNote", e.target.value)}
              placeholder="Who? e.g. “~10 per class”"
            />
          )}
        </Field>
        <Field label="Notes" htmlFor="ev-notes">
          <textarea
            id="ev-notes"
            rows={2}
            maxLength={1000}
            className={cn(inputClass, "h-auto py-2")}
            value={f.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </Field>

        {clashes.length > 0 && (
          <div
            role="status"
            className="flex gap-2 rounded-lg border border-status-amber/40 bg-status-amber-bg px-3 py-2 text-status-amber-fg"
          >
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            <div className="text-small">
              {clashes.map((c) => (
                <p key={c.event.id}>
                  Overlaps “{c.event.title}”{c.event.batch ? ` for Batch ${c.event.batch}` : ""} (
                  {placeLabel(c.event as PublicEvent, universityName)}, {formatEventDates(c.event)})
                  {c.reason === "exam"
                    ? ", an exam"
                    : c.reason === "external"
                      ? ", an external event"
                      : ""}
                  .
                </p>
              ))}
              <p className="font-medium">You can still save.</p>
            </div>
          </div>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-status-red-bg px-3 py-2 text-small text-status-red-fg"
          >
            {error}
          </p>
        )}
      </div>
      <div className="mt-auto flex flex-wrap justify-end gap-2 border-t bg-surface/95 px-5 py-3 shadow-[0_-10px_24px_-18px_rgba(69,10,10,.45)] backdrop-blur">
        <Button type="button" variant="ghost" size="lg" onClick={onDone}>
          Cancel
        </Button>
        {!event && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={pending}
            onClick={() => submit(true)}
          >
            Save &amp; add another
          </Button>
        )}
        <Button type="submit" variant="brand" size="lg" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

// ---------- Didn't happen (§9.2) ----------

function DidntHappenForm({
  event,
  startRescheduled,
  onDone,
}: {
  event: PublicEvent;
  startRescheduled?: boolean;
  onDone: () => void;
}) {
  const { universityName, patchEvent, dropPatch } = useCalendar();
  const actions = useEventActions();
  const [reason, setReason] = useState<DidntHappenReason | "">(
    startRescheduled ? "rescheduled" : "",
  );
  const [remark, setRemark] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ready =
    reason !== "" &&
    remark.trim() !== "" &&
    (reason !== "rescheduled" || (newStart && (newEnd || newStart)));

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        start(async () => {
          // §6.6: show the new status at once; roll back if saving fails
          patchEvent(event.id, {
            recordedStatus: reason === "rescheduled" ? "rescheduled" : "didnt_happen",
          });
          const r = await markDidntHappen({
            eventId: event.id,
            reason,
            remark,
            ...(reason === "rescheduled" ? { newStart, newEnd: newEnd || newStart } : {}),
          });
          if (!r.ok) {
            dropPatch(event.id);
            return setError(r.error);
          }
          actions.didntHappen(event, r.createdEventId);
          onDone();
        });
      }}
    >
      <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
        <p className="rounded-lg bg-surface-2 px-3 py-2">
          <span className="font-medium">{placeLabel(event, universityName)}</span>
          {event.batch ? ` · Batch ${event.batch}` : ""} · {event.title} · {formatEventDates(event)}
        </p>
        <Field label="Why?" required htmlFor="dh-reason">
          <select
            id="dh-reason"
            className={inputClass}
            value={reason}
            onChange={(e) => setReason(e.target.value as DidntHappenReason)}
            required
          >
            <option value="">Choose a reason</option>
            {DIDNT_HAPPEN_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Remarks" required htmlFor="dh-remark" hint={`${remark.length} / 1,000`}>
          <textarea
            id="dh-remark"
            rows={3}
            maxLength={1000}
            className={cn(inputClass, "h-auto py-2")}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder="What happened? e.g. Lab under maintenance; moving to next week"
            required
          />
        </Field>
        {reason === "rescheduled" && (
          <Field label="New dates" required>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="New start date"
                className={cn(inputClass, "w-auto")}
                value={newStart}
                onChange={(e) => {
                  setNewStart(e.target.value);
                  if (!newEnd || newEnd < e.target.value) setNewEnd(e.target.value);
                }}
                required
              />
              <span className="text-ink-3">–</span>
              <input
                type="date"
                aria-label="New end date"
                className={cn(inputClass, "w-auto")}
                value={newEnd}
                min={newStart}
                onChange={(e) => setNewEnd(e.target.value)}
              />
            </div>
          </Field>
        )}
        <p className="text-small text-ink-3">
          Messages to the campus contact and programme manager arrive with notifications in the next
          update. The remark is saved now.
        </p>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-status-red-bg px-3 py-2 text-small text-status-red-fg"
          >
            {error}
          </p>
        )}
      </div>
      <div className="mt-auto flex justify-end gap-2 border-t bg-surface/95 px-5 py-3 shadow-[0_-10px_24px_-18px_rgba(69,10,10,.45)] backdrop-blur">
        <Button type="button" variant="ghost" size="lg" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="brand" size="lg" disabled={!ready || pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

// ---------- Remove (§8) ----------

function DeleteForm({ event, onDone }: { event: PublicEvent; onDone: () => void }) {
  const actions = useEventActions();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await deleteEvent(event.id, reason);
          if (!r.ok) return setError(r.error);
          actions.deleted(event);
          onDone();
        });
      }}
    >
      <label htmlFor="del-reason" className="font-medium">
        Why is it being removed? <span className="text-status-red">*</span>
      </label>
      <input
        id="del-reason"
        className={inputClass}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={1000}
        required
        placeholder="e.g. Entered twice"
      />
      <p className="text-small text-ink-3">
        It disappears from the calendar but stays in the audit log, and an admin can restore it for
        a year.
      </p>
      {error && (
        <p role="alert" className="text-small text-status-red-fg">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="lg" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" size="lg" disabled={!reason.trim() || pending}>
          Remove event
        </Button>
      </div>
    </form>
  );
}

/** Renders whichever editor is open (one at a time). */
export function Editors() {
  const { editor, openEditor, eventById } = useCalendar();
  const close = () => openEditor(null);
  const event = editor && editor.kind !== "add" ? eventById.get(editor.eventId) : undefined;
  const key = editor ? `${editor.kind}-${"eventId" in editor ? editor.eventId : "new"}` : "none";

  const sheetOpen = editor?.kind === "add" || editor?.kind === "edit" || editor?.kind === "didnt";
  return (
    <>
      <Sheet open={sheetOpen} onOpenChange={(o) => !o && close()}>
        <SheetContent
          side="right"
          className="w-full gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-[560px] [&>[data-slot=sheet-close]]:text-ink-2 [&>[data-slot=sheet-close]]:hover:bg-overlay/15"
        >
          <SheetHeader className="on-dark relative overflow-hidden bg-hero p-5 pr-12 dark:bg-banner-live">
            <span
              aria-hidden
              className="pointer-events-none absolute -top-1/2 left-[62%] h-[200%] w-0.5 rotate-[18deg] bg-gradient-to-b from-overlay/0 via-overlay/30 to-overlay/0"
            />
            <SheetTitle className="relative text-gold-display font-display text-[2rem] leading-none font-black tracking-tight">
              {editor?.kind === "add"
                ? "Add event"
                : editor?.kind === "edit"
                  ? editor.addDates
                    ? "Add dates"
                    : "Edit event"
                  : "Mark as “Didn't happen”"}
            </SheetTitle>
            <SheetDescription className="relative text-ink-2">
              {editor?.kind === "didnt"
                ? "The reason and remarks are both required."
                : editor?.kind === "edit" && editor.addDates
                  ? `Choose the dates for “${event?.title}”, then save.`
                  : "Fields marked * are required."}
            </SheetDescription>
          </SheetHeader>
          {editor?.kind === "add" && (
            <EventForm key={key} defaults={editor.defaults} onDone={close} />
          )}
          {editor?.kind === "edit" && event && (
            <EventForm key={key} event={event} addDates={editor.addDates} onDone={close} />
          )}
          {editor?.kind === "didnt" && event && (
            <DidntHappenForm
              key={key}
              event={event}
              startRescheduled={editor.reschedule}
              onDone={close}
            />
          )}
        </SheetContent>
      </Sheet>
      <Dialog open={editor?.kind === "delete"} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove “{event?.title}”?</DialogTitle>
            <DialogDescription>Only ops managers and admins can remove events.</DialogDescription>
          </DialogHeader>
          {editor?.kind === "delete" && event && (
            <DeleteForm key={key} event={event} onDone={close} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
