// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { CountUp } from "@/components/motion";
import { cn } from "@/lib/utils";

import { LiveFeed } from "./live-feed";
import {
  BannerWash,
  bannerHover,
  LiveBadge,
  HeroPattern,
  NiatTile,
  NiatWatermark,
  trackBannerPointer,
} from "./page-banner";
import type { PublicEvent } from "@/features/calendar/types";

/**
 * Today's hero: the full banner's calm maroon box with the NIAT tile,
 * eyebrow, headline, summary, actions and stats on the left; what's on now and two tiles on the
 * right. No glow, no floating note, nothing that loops.
 */
export function TodayHero({
  eyebrow,
  title,
  subtitle,
  actions,
  stats,
  happening,
  tiles,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  actions: ReactNode;
  stats: { value: number; suffix?: string; label: string }[];
  happening: PublicEvent[];
  tiles: ReactNode;
}) {
  return (
    <section
      aria-label="Today"
      onPointerMove={trackBannerPointer}
      className={cn(
        "on-dark relative flex flex-wrap items-start gap-x-10 gap-y-8 overflow-hidden rounded-[24px] bg-hero px-5 py-6 sm:px-8 sm:py-8 dark:bg-banner-live",
        bannerHover,
      )}
    >
      <HeroPattern />
      <BannerWash />
      <NiatWatermark className="-right-4 -bottom-16 text-[9rem] sm:-bottom-24 sm:text-[15rem]" />

      <div className="relative flex min-w-0 flex-[1_1_520px] flex-col gap-5">
        <div className="flex animate-rise flex-wrap items-center gap-2.5">
          <NiatTile />
          <span className="text-small font-bold tracking-[0.14em] text-gold-soft uppercase">
            NIAT · Today&apos;s snapshot
          </span>
          <LiveBadge />
        </div>
        <p className="animate-rise text-small text-ink-2">{eyebrow}</p>
        <h1
          className="-mt-2 animate-rise font-display text-[2.75rem] leading-[0.98] font-black tracking-[-0.04em] text-ink sm:text-[4rem]"
          style={{ animationDelay: "60ms" }}
        >
          {title}
        </h1>
        <p
          className="max-w-xl animate-rise text-[1.0625rem] leading-relaxed text-ink-2 [&_b]:font-heading [&_b]:font-bold [&_b]:text-ink"
          style={{ animationDelay: "120ms" }}
        >
          {subtitle}
        </p>
        <div className="flex animate-rise flex-wrap gap-3" style={{ animationDelay: "180ms" }}>
          {actions}
        </div>
        <dl
          className="grid animate-rise grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4"
          style={{ animationDelay: "240ms" }}
        >
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-overlay/[.08] bg-overlay/[.03] px-4 py-3"
            >
              <dd className="font-display text-[1.875rem] leading-tight font-black tracking-[-0.03em] text-ink tabular-nums">
                <CountUp value={s.value} />
                {s.suffix && <span className="text-ink-3">{s.suffix}</span>}
              </dd>
              <dt className="text-small text-ink-3">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div className="relative w-full min-w-0 flex-[1_1_380px] animate-rise rounded-[20px] border border-overlay/[.08] bg-overlay/[.025] p-4 sm:p-5 lg:max-w-[480px]">
        <LiveFeed events={happening} />
        <div className="mt-3 grid grid-cols-2 gap-2.5">{tiles}</div>
      </div>
    </section>
  );
}

/** One tile under the live feed. */
export function HeroTile({
  href,
  tone,
  children,
}: {
  href: string;
  /** "attention": dark orange, for the needs-attention count. */
  tone?: "attention";
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex min-h-24 flex-col justify-center gap-0.5 rounded-2xl border px-4 py-3 text-ink no-underline transition-colors",
        tone === "attention"
          ? "border-status-amber/35 bg-status-amber-bg hover:bg-status-amber/25"
          : "border-overlay/[.07] bg-overlay/[.04] hover:bg-overlay/[.08]",
      )}
    >
      {children}
    </Link>
  );
}

/** The planning ring for a hero tile (34 of 42 fully planned). */
export function PlanRing({ value, of }: { value: number; of: number }) {
  const C = 2 * Math.PI * 52;
  const dash = of > 0 ? (value / of) * C : 0;
  return (
    <svg width="60" height="60" viewBox="0 0 132 132" aria-hidden className="shrink-0">
      <circle
        cx="66"
        cy="66"
        r="52"
        fill="none"
        stroke="currentColor"
        strokeOpacity=".1"
        strokeWidth="14"
      />
      <circle
        cx="66"
        cy="66"
        r="52"
        fill="none"
        stroke="#E11D48"
        strokeWidth="14"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${C}`}
        transform="rotate(-90 66 66)"
        className="animate-ring-draw"
      />
    </svg>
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

export { ArrowRight as HeroArrow, MapPin as HeroPin };
