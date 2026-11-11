// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import {
  BannerWash,
  bannerHover,
  HeroPattern,
  NiatTile,
  NiatWatermark,
  trackBannerPointer,
} from "./page-banner";

/**
 * Today's hero: the banner box with the NIAT tile, headline and actions. Nothing loops.
 */
export function TodayHero({ title, actions }: { title: ReactNode; actions: ReactNode }) {
  return (
    <section
      aria-label="Today"
      onPointerMove={trackBannerPointer}
      className={cn(
        "on-dark relative flex flex-col gap-6 overflow-hidden rounded-[24px] bg-hero px-5 py-6 sm:gap-7 sm:px-8 sm:py-8 dark:bg-banner-live",
        bannerHover,
      )}
    >
      <HeroPattern />
      <BannerWash />
      <NiatWatermark className="-right-4 -bottom-16 text-[9rem] sm:-bottom-24 sm:text-[15rem]" />

      <div className="relative flex animate-rise flex-wrap items-center gap-2.5">
        <NiatTile />
        <span className="text-small font-bold tracking-[0.14em] text-gold-soft uppercase">
          NIAT · Today&apos;s snapshot
        </span>
      </div>

      <h1
        className="relative -mt-1 animate-rise font-display text-[2.25rem] leading-[1.02] font-black tracking-[-0.04em] text-balance text-ink sm:text-[3.25rem] lg:text-[3.75rem]"
        style={{ animationDelay: "60ms" }}
      >
        {title}
      </h1>

      <div
        className="relative flex animate-rise flex-wrap gap-3"
        style={{ animationDelay: "120ms" }}
      >
        {actions}
      </div>
    </section>
  );
}

/** Hero action buttons. */
export function HeroAction({
  href,
  onClick,
  primary,
  label,
  children,
}: {
  href?: string;
  onClick?: () => void;
  primary?: boolean;
  label?: string;
  children: ReactNode;
}) {
  const cls = cn(
    "inline-flex h-13 items-center gap-2.5 rounded-full px-6 text-[1rem] font-bold no-underline transition-[transform,box-shadow] duration-(--motion-instant) hover:-translate-y-0.5",
    primary
      ? "bg-[#E11D48] text-white hover:bg-[#EF2D57]"
      : "border border-overlay/20 text-ink hover:bg-overlay/10",
  );
  return href ? (
    <Link href={href} className={cls} aria-label={label}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} aria-label={label}>
      {children}
    </button>
  );
}
