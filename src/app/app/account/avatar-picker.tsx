// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { Check, Shuffle } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { PersonAvatar } from "@/components/avatar";
import { AVATAR_EMOJIS } from "@/domain/avatar";
import { cn } from "@/lib/utils";

import { saveAvatarAction } from "./actions";

/** 9 random character seeds (a new set on every shuffle). */
const newSeeds = () =>
  Array.from({ length: 9 }, () =>
    Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join(""),
  );

/** Pick a character (shuffle for more) or an emoji; the choice saves at once. */
export function AvatarPicker({
  id,
  name,
  current,
}: {
  id: string;
  name: string;
  current: string | null;
}) {
  const [value, setValue] = useState(current);
  // The first set comes from their id (same on the server and in the browser); Shuffle is random
  const [seeds, setSeeds] = useState<string[]>(() => [
    id.slice(0, 64),
    ...Array.from({ length: 8 }, (_, i) => `${id.slice(0, 8)}${i + 1}`),
  ]);
  const [pending, start] = useTransition();

  const choose = (v: string) =>
    start(async () => {
      const before = value;
      setValue(v);
      const r = await saveAvatarAction(v);
      if (!r.ok) {
        setValue(before);
        toast.error(r.error);
        return;
      }
      toast.success("Profile picture saved");
    });

  const tile = (selected: boolean) =>
    cn(
      "relative grid place-items-center rounded-2xl border p-1.5 transition-colors",
      selected
        ? "border-[#E11D48] bg-[#E11D48]/10"
        : "border-overlay/10 hover:border-overlay/25 hover:bg-overlay/[.04]",
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <PersonAvatar avatar={value} id={id} name={name} className="size-20 text-[2.5rem]" />
        <div className="flex flex-col">
          <span className="font-heading text-[1.125rem] font-bold text-ink">{name}</span>
          <span className="text-small text-ink-3">
            {pending ? "Saving…" : "Shows in the top bar and on the People list"}
          </span>
        </div>
      </div>

      <section aria-labelledby="chars" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="chars" className="font-heading font-bold text-ink">
            A character
          </h2>
          <button
            type="button"
            onClick={() => setSeeds(newSeeds())}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-overlay/12 px-3.5 text-small font-semibold text-ink hover:bg-overlay/[.06]"
          >
            <Shuffle aria-hidden className="size-4" /> Shuffle
          </button>
        </div>
        <div
          role="radiogroup"
          aria-labelledby="chars"
          className="grid grid-cols-3 gap-2.5 sm:grid-cols-5"
        >
          {seeds.map((seed) => {
            const v = `char:${seed}`;
            const selected = value === v || (!value && seed === id.slice(0, 64));
            return (
              <button
                key={seed}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label="Choose this character"
                disabled={pending}
                onClick={() => choose(v)}
                className={tile(selected)}
              >
                <PersonAvatar avatar={v} id={id} name="" className="size-16" />
                {selected && (
                  <Check aria-hidden className="absolute top-1.5 right-1.5 size-4 text-[#E11D48]" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="emojis" className="flex flex-col gap-3">
        <h2 id="emojis" className="font-heading font-bold text-ink">
          Or an emoji
        </h2>
        <div
          role="radiogroup"
          aria-labelledby="emojis"
          className="grid grid-cols-6 gap-2 sm:grid-cols-8"
        >
          {AVATAR_EMOJIS.map((e) => {
            const v = `emoji:${e}`;
            return (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={value === v}
                aria-label={`Choose ${e}`}
                disabled={pending}
                onClick={() => choose(v)}
                className={cn(tile(value === v), "aspect-square text-[1.6rem] leading-none")}
              >
                {e}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
