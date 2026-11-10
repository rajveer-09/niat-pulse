// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import type { ReactNode } from "react";

import type { LucideIcon } from "lucide-react";

import { NiatMark } from "@/components/brand";
import { cn } from "@/lib/utils";

import { FilterBar, FilterChips } from "./filter-bar";

/**
 * The giant outlined "NIAT" behind a banner (decoration only). Inside a banner with
 * `bannerHover`, the letters light up in soft crimson around the pointer: a second copy of the
 * outline, masked to a circle that follows it (--mx/--my, set by `trackBannerPointer`).
 */
export function NiatWatermark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      data-watermark
      // Not "leading-none": cn() drops it next to a text size, and the box must wrap the letters
      // or the glow mask clips them
      style={{ lineHeight: 1 }}
      className={cn(
        "pointer-events-none absolute font-display leading-none font-black tracking-[-0.05em] select-none",
        className,
      )}
    >
      <span className="block text-transparent transition-[-webkit-text-stroke-color] duration-500 [-webkit-text-stroke:1px_color-mix(in_srgb,var(--overlay)_8%,transparent)] group-hover/banner:[-webkit-text-stroke-color:color-mix(in_srgb,var(--overlay)_14%,transparent)]">
        NIAT
      </span>
      <span
        className="absolute inset-0 text-[rgba(225,29,72,0.06)] opacity-0 drop-shadow-[0_0_14px_rgba(225,29,72,0.55)] transition-opacity duration-500 [-webkit-text-stroke:1.5px_rgba(251,113,133,0.85)] group-hover/banner:opacity-100 motion-reduce:transition-none"
        style={{
          maskImage:
            "radial-gradient(14rem circle at var(--mx, 50%) var(--my, 50%), #000 0%, transparent 70%)",
          WebkitMaskImage:
            "radial-gradient(14rem circle at var(--mx, 50%) var(--my, 50%), #000 0%, transparent 70%)",
        }}
      >
        NIAT
      </span>
    </span>
  );
}

/** Classes for a banner that reacts to hover (the watermark glow and a soft wash). */
export const bannerHover = "group/banner";

/**
 * Pointer handler for a banner: records where the pointer is, for the soft wash (--bx/--by on
 * the banner) and for each watermark's glow (--mx/--my on the watermark). Writes CSS variables
 * only, so nothing re-renders.
 */
export function trackBannerPointer(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const host = e.currentTarget;
  const r = host.getBoundingClientRect();
  host.style.setProperty("--bx", `${e.clientX - r.left}px`);
  host.style.setProperty("--by", `${e.clientY - r.top}px`);
  // For the hero grid's tilt: where the pointer is across the banner, from -0.5 to 0.5
  host.style.setProperty("--tx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
  host.style.setProperty("--ty", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  host.querySelectorAll<HTMLElement>("[data-watermark]").forEach((w) => {
    const wr = w.getBoundingClientRect();
    w.style.setProperty("--mx", `${e.clientX - wr.left}px`);
    w.style.setProperty("--my", `${e.clientY - wr.top}px`);
  });
}

/** The soft crimson wash that follows the pointer on a hovered banner. */
export function BannerWash() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/banner:opacity-100 motion-reduce:transition-none"
      style={{
        background:
          "radial-gradient(30rem circle at var(--bx, 50%) var(--by, 50%), rgba(225, 29, 72, 0.09), transparent 65%)",
      }}
    />
  );
}

/**
 * The Today hero's background (on the left, nothing looping): a fine
 * line grid that fades out from a point behind the headline. On hover it tilts towards the pointer
 * in 3D (--tx/--ty from trackBannerPointer) and eases back flat when the pointer leaves. No tilt
 * with reduced motion. The right side keeps the live panel as it is.
 */
export function HeroPattern({ className }: { className?: string }) {
  const line = "color-mix(in srgb, var(--overlay) 6%, transparent)";
  return (
    <span
      aria-hidden
      className={cn(
        // Centre of the grid: behind the headline on wide screens, top right of it on phones.
        // From 1024px the layer fades out before the live panel on the right.
        "pointer-events-none absolute inset-0 [--px:74%] [--py:22%] [perspective:60rem] lg:[mask-image:linear-gradient(to_right,#000_42%,transparent_62%)] lg:[--px:34%] lg:[--py:48%]",
        className,
      )}
    >
      <span
        className="absolute -inset-[15%] [transform:rotateX(0deg)_rotateY(0deg)] transition-transform duration-700 ease-out motion-safe:group-hover/banner:[transform:rotateX(calc(var(--ty,0)*-14deg))_rotateY(calc(var(--tx,0)*18deg))_scale(1.04)]"
        style={{
          backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
          backgroundSize: "2.5rem 2.5rem",
          backgroundPosition: "center",
          maskImage:
            "radial-gradient(circle 28rem at var(--px) var(--py), #000 20%, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(circle 28rem at var(--px) var(--py), #000 20%, transparent 75%)",
        }}
      />
    </span>
  );
}

/** The NIAT shield on a crimson tile (flat: Quiet crimson has no glows). */
export function NiatTile({ size = "sm" }: { size?: "sm" | "lg" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center bg-[#BE123C]",
        size === "lg" ? "size-13 rounded-2xl" : "size-8 rounded-[10px]",
      )}
    >
      <NiatMark size={size === "lg" ? 26 : 16} />
    </span>
  );
}

/** "Live" for banners about right now: a still green dot and a word. */
export function LiveBadge() {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-status-green-bg px-2.5 text-[0.75rem] font-semibold tracking-normal text-status-green-fg normal-case">
      <span className="size-1.5 rounded-full bg-[#4ADE80]" />
      Live
    </span>
  );
}

/** A glass chip on the banner (signed-in planning summary, counts). Pass href to make it a link. */
export function BannerChip({
  icon: Icon,
  iconClass,
  children,
  href,
}: {
  icon: LucideIcon;
  iconClass: string;
  children: ReactNode;
  href?: string;
}) {
  const inner = (
    <>
      <Icon aria-hidden className={cn("size-4 shrink-0", iconClass)} />
      {children}
    </>
  );
  const cls =
    "glass inline-flex h-9 items-center gap-2 rounded-full px-3.5 font-medium transition-colors hover:bg-overlay/20";
  return href ? (
    <a href={href} className={cls}>
      {inner}
    </a>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

/**
 * Full banner (UI_REVAMP_PLAN.md §3): Today's snapshot and university pages.
 * Eyebrow · gold serif headline · live summary · optional chips · optional strip.
 */
export function FullBanner({
  eyebrow,
  title,
  summary,
  chips,
  aside,
  strip,
  mark,
  live = false,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  summary?: ReactNode;
  chips?: ReactNode;
  aside?: ReactNode;
  strip?: string[];
  mark?: ReactNode;
  /** Shows the LIVE badge (pages about right now). */
  live?: boolean;
}) {
  return (
    <section
      onPointerMove={trackBannerPointer}
      className={cn(
        "on-dark relative overflow-hidden rounded-[24px] bg-hero px-5 py-5 sm:px-8 sm:py-6 dark:bg-banner-live",
        bannerHover,
      )}
    >
      <BannerWash />
      <NiatWatermark className="-right-4 -bottom-16 text-[9rem] sm:-bottom-20 sm:text-[14rem]" />
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          {mark}
          <div className="max-w-4xl min-w-0">
            {!mark && (
              <div className="mb-3 flex animate-rise items-center gap-2.5">
                <NiatTile />
                <span className="font-display text-[1rem] font-black tracking-[0.16em] text-ink">
                  NIAT
                </span>
                <span className="hidden text-small text-ink-3 sm:inline">
                  NxtWave of Innovation in Advanced Technologies
                </span>
              </div>
            )}
            <p className="flex animate-rise flex-wrap items-center gap-2.5 text-small font-semibold tracking-[0.14em] text-gold-soft uppercase">
              {live && <LiveBadge />}
              {eyebrow}
            </p>
            <h1
              className="mt-2 animate-rise font-display text-[2.5rem] leading-[0.98] font-black tracking-[-0.04em] text-ink sm:text-[3.5rem]"
              style={{ animationDelay: "60ms" }}
            >
              {title}
            </h1>
            {/* Summary and chips sit under the headline, beside the aside, not below it */}
            {summary && (
              <p
                className="mt-3 max-w-3xl animate-rise text-[1rem] leading-[1.5rem] text-ink-2 [&_b]:font-heading [&_b]:font-bold [&_b]:text-ink"
                style={{ animationDelay: "120ms" }}
              >
                {summary}
              </p>
            )}
            {chips && (
              <div
                className="mt-3.5 flex animate-rise flex-wrap gap-2"
                style={{ animationDelay: "180ms" }}
              >
                {chips}
              </div>
            )}
          </div>
        </div>
        {aside && <div className="relative">{aside}</div>}
      </div>
      {strip && strip.length > 0 && (
        // Still, not a marquee (Quiet crimson): the first few, then how many more
        <ul aria-label="Live now at" className="relative mt-5 hidden flex-wrap gap-2 md:flex">
          {strip.slice(0, 8).map((s) => (
            <li
              key={s}
              className="inline-flex h-8 items-center gap-2 rounded-full border border-overlay/10 bg-overlay/[.05] px-3 text-small font-medium whitespace-nowrap text-ink-2"
            >
              <span className="size-1.5 rounded-full bg-[#4ADE80]" />
              {s}
            </li>
          ))}
          {strip.length > 8 && (
            <li className="inline-flex h-8 items-center px-2 text-small text-ink-3">
              +{strip.length - 8} more
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

/** Compact banner (about 88 px): Day-wise, Month view, Events, University-wise, Needs attention. */
export function CompactBanner({
  eyebrow,
  title,
  right,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section
      onPointerMove={trackBannerPointer}
      className={cn(
        "on-dark relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[20px] bg-hero px-5 py-5 sm:px-8 sm:py-6 dark:bg-banner-live",
        bannerHover,
      )}
    >
      <BannerWash />
      <NiatWatermark className="right-4 -bottom-16 text-[7rem] sm:right-40 sm:-bottom-24 sm:text-[12rem]" />
      <div className="relative min-w-0">
        <p className="flex items-center gap-2.5 text-small font-bold tracking-[0.14em] text-gold-soft uppercase">
          <NiatTile />
          <span>NIAT · {eyebrow}</span>
        </p>
        <h1 className="mt-2 font-display text-[2rem] leading-none font-black tracking-[-0.04em] text-ink sm:text-[2.75rem]">
          {title}
        </h1>
      </div>
      {right && (
        <div className="relative flex flex-wrap items-center gap-2 text-ink-2 [&_b]:font-heading [&_b]:text-ink">
          {right}
        </div>
      )}
    </section>
  );
}

/** Banner + the global filters, in the order every page uses. */
export function PageTop({
  banner,
  filters = true,
  className,
}: {
  banner: ReactNode;
  filters?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {banner}
      {filters && (
        <div className="flex flex-col gap-2 rounded-2xl border bg-surface p-2 shadow-rest">
          <FilterBar />
          <FilterChips />
        </div>
      )}
    </div>
  );
}
