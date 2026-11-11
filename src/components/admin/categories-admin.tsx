// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useConfirm } from "./confirm-dialog";
import { BookOpen, Code, type LucideIcon, Plus, Star, Sun, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { type Category, CATEGORIES, CATEGORY_LABELS } from "@/domain/types";
import { cn } from "@/lib/utils";
import { addKeyword, removeKeyword } from "@/server/actions/admin";
import type { AdminKeyword } from "@/server/queries/admin";

import { AdminHeading } from "./admin-frame";
import { Field } from "./people-admin";

const ICON: Record<Category, LucideIcon> = {
  academic: BookOpen,
  cocurricular: Code,
  extracurricular: Star,
  holiday: Sun,
};
const ICON_TEXT: Record<Category, string> = {
  academic: "text-cat-academic",
  cocurricular: "text-cat-cocurricular",
  extracurricular: "text-cat-extracurricular",
  holiday: "text-cat-holiday",
};
const input =
  "h-11 w-full rounded-xl border border-overlay/12 bg-overlay/[.04] px-3.5 text-ink outline-none placeholder:text-ink-3 focus:border-[#E11D48]/60";

/** §12 Categories: the words that decide an imported or typed activity's category. */
export function CategoriesAdmin({ keywords }: { keywords: AdminKeyword[] }) {
  const [word, setWord] = useState("");
  const [category, setCategory] = useState<Category>("academic");
  const [external, setExternal] = useState(false);
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const r = await addKeyword({ keyword: word, category, isExternal: external });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`“${word.trim()}” now means ${CATEGORY_LABELS[category]}`);
      setWord("");
      setExternal(false);
    });

  const [confirmUi, ask] = useConfirm();
  const remove = (k: AdminKeyword) =>
    ask({
      title: `Remove “${k.keyword}”?`,
      body: "New events and imports stop using this word to decide their type. Events already on the calendar keep their type.",
      confirmLabel: "Remove word",
      destructive: true,
      run: () => removeNow(k),
    });
  const removeNow = (k: AdminKeyword) =>
    start(async () => {
      const r = await removeKeyword(k.id);
      if (!r.ok) return void toast.error(r.error);
      toast.success(`Removed “${k.keyword}”`);
    });

  return (
    <>
      {confirmUi}
      <AdminHeading eyebrow="Categories" title="Words that decide the type">
        When a sheet or a new event mentions one of these words, NIAT Campuswise Calendar files it
        under that category. Holiday words win over the others.
      </AdminHeading>

      <form
        className="flex flex-col gap-3.5 rounded-[20px] border bg-surface p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (word.trim()) add();
        }}
      >
        <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_auto]">
          <Field label="Word or phrase">
            <input
              className={input}
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="e.g. Brave 2.0"
              maxLength={80}
            />
          </Field>
          <Field group label="Means">
            <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => {
                const Icon = ICON[c];
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={category === c}
                    onClick={() => setCategory(c)}
                    className={cn(
                      "inline-flex h-11 items-center gap-2 rounded-xl border px-3.5 text-small font-semibold",
                      category === c
                        ? "border-[#E11D48] bg-[#E11D48]/12 text-ink"
                        : "border-overlay/12 text-ink-2",
                    )}
                  >
                    <Icon aria-hidden className={cn("size-4", ICON_TEXT[c])} />
                    {CATEGORY_LABELS[c]}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 text-ink-2">
            <input
              type="checkbox"
              checked={external}
              onChange={(e) => setExternal(e.target.checked)}
              className="size-4 accent-[#E11D48]"
            />
            Also mark these events as external (run by an outside group)
          </label>
          <button
            type="submit"
            disabled={pending || !word.trim()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#E11D48] px-5 font-bold text-white hover:bg-[#EF2D57] disabled:opacity-50"
          >
            <Plus aria-hidden className="size-4.5" /> Add word
          </button>
        </div>
      </form>

      <div className="grid gap-3 md:grid-cols-2">
        {CATEGORIES.map((c) => {
          const Icon = ICON[c];
          const list = keywords.filter((k) => k.category === c);
          return (
            <section
              key={c}
              aria-labelledby={`cat-${c}`}
              className="flex flex-col gap-3 rounded-[20px] border bg-surface p-4 sm:p-5"
            >
              <h2 id={`cat-${c}`} className="flex items-center gap-2.5 font-heading font-bold">
                <span className="grid size-9 place-items-center rounded-xl bg-overlay/[.05]">
                  <Icon aria-hidden className={cn("size-4.5", ICON_TEXT[c])} />
                </span>
                {CATEGORY_LABELS[c]}
                <span className="ml-auto text-small font-normal text-ink-3">
                  {list.length} {list.length === 1 ? "word" : "words"}
                </span>
              </h2>
              <ul className="flex flex-wrap gap-1.5">
                {list.length === 0 && <li className="text-small text-ink-3">No words yet</li>}
                {list.map((k) => (
                  <li
                    key={k.id}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-full border bg-overlay/[.04] pr-1 pl-3 text-small",
                      k.source === "correction" ? "border-[#E11D48]/35" : "border-overlay/12",
                    )}
                    title={k.source === "correction" ? "Added by the team" : "Built in"}
                  >
                    {k.keyword}
                    {k.isExternal && <span className="text-ink-3">· external</span>}
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={`Remove ${k.keyword}`}
                      onClick={() => remove(k)}
                      className="grid size-6 place-items-center rounded-full text-ink-3 hover:bg-overlay/10 hover:text-ink"
                    >
                      <X aria-hidden className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="text-small text-ink-3">
        Words with a crimson outline were added by the team. Changes apply to new imports and new
        events; existing events keep their category.
      </p>
    </>
  );
}
