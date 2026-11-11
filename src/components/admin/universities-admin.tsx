// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useConfirm } from "./confirm-dialog";
import { ChevronDown, Plus, Search, X } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import {
  addAlias,
  removeAlias,
  saveUniversity,
  setBatch,
  setSundaysOff,
} from "@/server/actions/admin";
import type { AdminUniversity } from "@/server/queries/admin";

import { AdminHeading } from "./admin-frame";
import { Field, Switch } from "./people-admin";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const input =
  "h-11 w-full rounded-xl border border-overlay/12 bg-overlay/[.04] px-3.5 text-ink outline-none placeholder:text-ink-3 focus:border-[#E11D48]/60";

function Editor({ u }: { u: AdminUniversity }) {
  const [confirmUi, ask] = useConfirm();
  const [form, setForm] = useState({
    name: u.name,
    city: u.city ?? "",
    state: u.state ?? "",
    workingDays: u.workingDays,
    active: u.active,
  });
  const [alias, setAlias] = useState("");
  const [batch, setBatchYear] = useState("");
  const [pending, start] = useTransition();
  const run = (
    fn: () => Promise<{ ok: boolean; error?: string }>,
    done: string,
    after?: () => void,
  ) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error((r as { error: string }).error);
      toast.success(done);
      after?.();
    });

  return (
    <div className="grid gap-5 border-t border-overlay/[.06] p-4 sm:p-5 lg:grid-cols-2">
      {confirmUi}
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveUniversity({ id: u.id, ...form }), "Saved");
        }}
      >
        <Field label="Name">
          <input
            className={input}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="City">
            <input
              className={input}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </Field>
          <Field label="State">
            <input
              className={input}
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            />
          </Field>
        </div>
        <Field group label="Working days">
          <div role="group" aria-label="Working days" className="flex flex-wrap gap-1.5">
            {DAYS.map((d, i) => {
              const day = i + 1;
              const on = form.workingDays.includes(day);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setForm({
                      ...form,
                      workingDays: on
                        ? form.workingDays.filter((x) => x !== day)
                        : [...form.workingDays, day].sort(),
                    })
                  }
                  className={cn(
                    "h-10 w-12 rounded-xl border text-small font-semibold",
                    on
                      ? "border-[#E11D48] bg-[#E11D48]/12 text-ink"
                      : "border-overlay/12 text-ink-3",
                  )}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </Field>
        <Switch
          label="Active (shown on the calendar)"
          checked={form.active}
          onChange={(v) => setForm({ ...form, active: v })}
        />
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-full bg-[#E11D48] font-bold text-white hover:bg-[#EF2D57] disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <div className="flex flex-col gap-5">
        <Field group label="Other spellings (matched when importing sheets)">
          <div className="flex flex-wrap gap-1.5">
            {u.aliases.length === 0 && <span className="text-small text-ink-3">None yet</span>}
            {u.aliases.map((a) => (
              <span
                key={a.id}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-overlay/12 bg-overlay/[.04] pr-1 pl-3 text-small"
              >
                {a.alias}
                <button
                  type="button"
                  aria-label={`Remove ${a.alias}`}
                  onClick={() => run(() => removeAlias(a.id), "Removed")}
                  className="grid size-6 place-items-center rounded-full text-ink-3 hover:bg-overlay/10 hover:text-ink"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <form
            className="mt-1 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (alias.trim())
                run(
                  () => addAlias(u.id, alias),
                  "Spelling added",
                  () => setAlias(""),
                );
            }}
          >
            <input
              className={input}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="e.g. KKH (BITS)"
              aria-label="Add a spelling"
            />
            <button
              type="submit"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-overlay/12 hover:bg-overlay/[.06]"
              aria-label="Add spelling"
            >
              <Plus aria-hidden className="size-4.5" />
            </button>
          </form>
        </Field>
        <Field group label="Batches (switched-off batches are hidden)">
          <div className="flex flex-wrap gap-1.5">
            {u.batches.map((b) => (
              <button
                key={b.batch}
                type="button"
                aria-pressed={b.active}
                onClick={() => {
                  const go = () =>
                    run(
                      () => setBatch(u.id, b.batch, !b.active),
                      b.active ? `Batch ${b.batch} off` : `Batch ${b.batch} on`,
                    );
                  // Switching a batch off hides its events: ask first
                  if (!b.active) return go();
                  ask({
                    title: `Switch Batch ${b.batch} off at ${u.name}?`,
                    body: "Its events are hidden from every calendar until the batch is switched on again.",
                    confirmLabel: "Switch it off",
                    destructive: true,
                    run: go,
                  });
                }}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-small font-semibold",
                  b.active
                    ? "border-[#22C55E]/50 bg-[#22C55E]/12 text-[#86EFAC]"
                    : "border-overlay/12 text-ink-3 line-through",
                )}
              >
                Batch {b.batch}
              </button>
            ))}
          </div>
          <form
            className="mt-1 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const y = Number(batch);
              run(
                () => setBatch(u.id, y, true),
                `Batch ${y} added`,
                () => setBatchYear(""),
              );
            }}
          >
            <input
              className={input}
              inputMode="numeric"
              value={batch}
              onChange={(e) => setBatchYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="Add a batch, e.g. 2027"
              aria-label="Add a batch"
            />
            <button
              type="submit"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-overlay/12 hover:bg-overlay/[.06]"
              aria-label="Add batch"
            >
              <Plus aria-hidden className="size-4.5" />
            </button>
          </form>
        </Field>
      </div>
    </div>
  );
}

/**
 * "Sundays are holidays": one switch for every campus. Sundays then show as a
 * holiday on the calendar; anyone can still add an activity or a class on a Sunday.
 */
function SundaysCard({ on }: { on: boolean }) {
  const [pending, start] = useTransition();
  // Flips at once; goes back by itself if the save fails
  const [shown, setShown] = useOptimistic(on);
  const [confirmUi, ask] = useConfirm();
  const toggle = (v: boolean) =>
    start(async () => {
      setShown(v);
      const r = await setSundaysOff(v);
      if (!r.ok) return void toast.error(r.error);
      toast.success(v ? "Every Sunday is now a holiday" : "Sundays are ordinary days again");
    });
  return (
    <section
      aria-label="Sundays"
      className={cn(
        "flex flex-col gap-2 rounded-[20px] border bg-surface p-4 sm:p-5",
        pending && "opacity-70",
      )}
    >
      <Switch
        label="Mark every Sunday as a holiday"
        checked={shown}
        onChange={(v) =>
          ask({
            title: v ? "Make every Sunday a holiday?" : "Make Sundays ordinary days again?",
            body: v
              ? "Every campus's calendar shows Sundays as a holiday. Events can still be added on a Sunday."
              : "Sundays stop showing as a holiday on every campus's calendar.",
            confirmLabel: v ? "Yes, Sundays off" : "Yes, ordinary days",
            run: () => toggle(v),
          })
        }
      />
      {confirmUi}
      <p className="text-small text-ink-2">
        For all campuses. Sundays then show as a holiday on the calendar. You can still add an event
        or a class on any Sunday: click the day on Month view and choose “Add event on this day”.
      </p>
    </section>
  );
}

export function UniversitiesAdmin({
  universities,
  sundaysOff,
}: {
  universities: AdminUniversity[];
  sundaysOff: boolean;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const shown = universities.filter((u) => {
    const n = q.trim().toLowerCase();
    return (
      !n ||
      u.name.toLowerCase().includes(n) ||
      (u.city ?? "").toLowerCase().includes(n) ||
      u.aliases.some((a) => a.alias.toLowerCase().includes(n))
    );
  });
  return (
    <>
      <AdminHeading eyebrow="Universities" title="Campuses and their batches">
        Fix names, add the spellings the sheets use, and switch batches on or off. Working days
        decide when a reminder is due.
      </AdminHeading>
      <SundaysCard on={sundaysOff} />
      <label className="flex h-12 items-center gap-2.5 rounded-full border border-overlay/12 bg-overlay/[.04] px-4">
        <Search aria-hidden className="size-4.5 text-ink-3" />
        <span className="sr-only">Search universities</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, city or spelling"
          className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3"
        />
        <span className="text-small text-ink-3">{shown.length}</span>
      </label>
      <ul className="flex flex-col gap-2">
        {shown.map((u) => {
          const isOpen = open === u.id;
          return (
            <li
              key={u.id}
              className={cn(
                "overflow-hidden rounded-[18px] border bg-surface",
                !u.active && "opacity-60",
              )}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : u.id)}
                className="flex w-full flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-left hover:bg-overlay/[.02]"
              >
                <span className="flex min-w-0 flex-1 basis-56 flex-col leading-snug">
                  <b className="truncate font-semibold text-ink">
                    {u.name}
                    {u.isDemo && (
                      <span className="ml-2 rounded-full bg-overlay/8 px-2 py-0.5 text-[0.6875rem] font-semibold text-ink-3">
                        demo
                      </span>
                    )}
                  </b>
                  <span className="truncate text-small text-ink-3">
                    {[u.city, u.state].filter(Boolean).join(", ") || "City not set"}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1">
                  {u.batches.map((b) => (
                    <span
                      key={b.batch}
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[0.75rem] font-semibold",
                        b.active
                          ? "bg-[#22C55E]/12 text-[#86EFAC]"
                          : "bg-overlay/6 text-ink-3 line-through",
                      )}
                    >
                      {b.batch}
                    </span>
                  ))}
                </span>
                <span className="w-28 text-small text-ink-3">
                  {u.aliases.length} {u.aliases.length === 1 ? "spelling" : "spellings"}
                </span>
                <ChevronDown
                  aria-hidden
                  className={cn("size-4.5 text-ink-3 transition-transform", isOpen && "rotate-180")}
                />
              </button>
              {isOpen && <Editor u={u} />}
            </li>
          );
        })}
      </ul>
    </>
  );
}
