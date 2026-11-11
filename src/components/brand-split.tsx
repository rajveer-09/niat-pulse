// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { ReactNode } from "react";

import { NiatLogo } from "./brand";

/**
 * Split screen for sign-in, the landing page and link problems (UI_REVAMP_PLAN.md §3):
 * the brand panel (white in light mode, the crimson tint in dark) on one side, the content on the other. On phones the panel is a band on top.
 */
export function BrandSplit({
  children,
  headline = "Every campus, every day.",
}: {
  children: ReactNode;
  headline?: string;
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-hero px-6 pt-6 pb-8 sm:px-10 lg:min-h-dvh lg:py-10 dark:bg-banner-live">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-1/3 left-[45%] h-[170%] w-0.5 rotate-[18deg] bg-gradient-to-b from-overlay/0 via-overlay/15 to-overlay/0"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -top-1/2 left-0 h-[220%] w-32 animate-sweep bg-gradient-to-r from-overlay/0 via-overlay/15 to-overlay/0"
        />
        <svg
          aria-hidden
          width="520"
          height="520"
          viewBox="0 0 520 520"
          className="pointer-events-none absolute -right-40 -bottom-56 opacity-15"
        >
          {[250, 190, 130].map((r) => (
            <circle key={r} cx="260" cy="260" r={r} fill="none" stroke="#FB7185" strokeWidth="1" />
          ))}
        </svg>
        <div className="relative">
          <NiatLogo height={46} className="text-[#BE123C] dark:text-white" />
        </div>
        <div className="relative mt-10 lg:mt-0">
          <p className="animate-rise text-small font-semibold tracking-[0.14em] text-gold-soft uppercase">
            NIAT Campuswise Calendar
          </p>
          <p
            className="mt-2 max-w-xl animate-rise text-gold-display text-[2.75rem] leading-[1.02] sm:text-[3.5rem]"
            style={{ animationDelay: "60ms" }}
          >
            {headline}
          </p>
          <ul
            className="mt-6 hidden max-w-md animate-rise flex-col gap-2.5 text-ink-2 lg:flex"
            style={{ animationDelay: "140ms" }}
          >
            <li>· What&apos;s happening today across every campus</li>
            <li>· Holidays, exams and long weekends for your batch</li>
            <li>· One place to plan, confirm and follow up</li>
          </ul>
        </div>
        <p className="relative mt-8 hidden text-small text-ink-3 lg:block">
          NIAT is an upskilling programme with partner universities across India.
        </p>
      </section>
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">{children}</div>
      </section>
    </main>
  );
}
