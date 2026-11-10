// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { ArrowUpRight, MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { NiatMark } from "@/components/brand";
import { openCampusPicker } from "@/features/calendar/my-campus";

/**
 * The site footer (the "live" design): the NIAT lockup and one line about the app, link columns for the
 * views, students and the team, then the © bar over a big outlined "NIAT PULSE".
 */
export function SiteFooter({
  year,
  tabs,
  team,
}: {
  year: string;
  tabs: { label: string; href: string }[];
  /** Signed-in links (or the Sign in link for the public). */
  team: { label: string; href: string }[];
}) {
  return (
    <footer className="relative mt-6 overflow-hidden border-t border-overlay/8 pb-36 md:pb-0">
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-[4.5rem] left-1/2 -translate-x-1/2 font-display text-[3.75rem] leading-none font-black tracking-[-0.05em] whitespace-nowrap text-transparent select-none [-webkit-text-stroke:1.5px_color-mix(in_srgb,var(--overlay)_7%,transparent)] sm:text-[6rem] md:-bottom-10 md:text-[12rem]"
      >
        NIAT PULSE
      </span>

      <div className="relative mx-auto grid max-w-[1360px] grid-cols-2 gap-x-6 gap-y-8 px-4 pt-10 pb-8 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr] md:gap-10 md:pt-12 md:pb-10">
        <div className="col-span-2 flex flex-col gap-4 md:col-span-1">
          <span className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-[14px] bg-[#BE123C]">
              <NiatMark size={20} />
            </span>
            <span className="flex flex-col leading-tight">
              <b className="font-display text-[1.25rem] font-black tracking-[-0.02em] text-ink">
                NIAT Pulse
              </b>
              <span className="text-small text-ink-3">
                NxtWave of Innovation in Advanced Technologies
              </span>
            </span>
          </span>
          <p className="max-w-sm text-ink-2">
            One live calendar for every NIAT campus: what&apos;s on today, this week and the months
            ahead.
          </p>
        </div>

        <FooterColumn title="Calendar">
          {tabs.map((t) => (
            <FooterLink key={t.href} href={t.href}>
              {t.label}
            </FooterLink>
          ))}
        </FooterColumn>

        <FooterColumn title="Students">
          <li>
            <button
              type="button"
              onClick={() => openCampusPicker(true)}
              className="inline-flex items-center gap-1.5 text-ink-2 transition-colors hover:text-ink"
            >
              <MapPin aria-hidden className="size-4" /> Find your campus
            </button>
          </li>
          <li className="text-ink-3">Holidays, exams and your week in one place</li>
        </FooterColumn>

        {team.length > 0 && (
          <FooterColumn title="Team">
            {team.map((t) => (
              <FooterLink key={t.href} href={t.href}>
                {t.label}
              </FooterLink>
            ))}
          </FooterColumn>
        )}
      </div>

      <div className="relative border-t border-overlay/6">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-1.5 px-4 py-5 text-small text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>ⓒ {year} NIAT Pulse by NxtWave · Built by Rajveer Sharma</span>
          <span>
            Every campus, <span className="font-semibold shimmer-text">every day.</span>
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-[0.75rem] font-bold tracking-[0.14em] text-[#BE123C] uppercase dark:text-[#FB7185]">
        {title}
      </h2>
      <ul className="flex flex-col gap-2.5">{children}</ul>
    </nav>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="group inline-flex items-center gap-1 text-ink-2 no-underline transition-colors hover:text-ink"
      >
        {children}
        <ArrowUpRight
          aria-hidden
          className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100"
        />
      </Link>
    </li>
  );
}
