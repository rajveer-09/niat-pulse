// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import {
  ArrowLeft,
  ChartColumn,
  FileSpreadsheet,
  Globe,
  History,
  LayoutDashboard,
  type LucideIcon,
  Tags,
  University,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { NiatMark } from "@/components/brand";
import { cn } from "@/lib/utils";

export const ADMIN_SECTIONS: {
  key: string;
  href: string;
  label: string;
  hint: string;
  icon: LucideIcon;
}[] = [
  { key: "overview", href: "/app/admin", label: "Overview", hint: "Everything at a glance", icon: LayoutDashboard },
  { key: "analytics", href: "/app/admin/analytics", label: "Analytics", hint: "How the term is going, campus by campus", icon: ChartColumn },
  { key: "people", href: "/app/admin/people", label: "People", hint: "Who can sign in, and their roles", icon: Users },
  { key: "universities", href: "/app/admin/universities", label: "Universities", hint: "Names, spellings, batches, working days", icon: University },
  { key: "import", href: "/app/admin/import", label: "Import from Excel", hint: "Bring in the campus plan sheets", icon: FileSpreadsheet },
  { key: "categories", href: "/app/admin/categories", label: "Categories", hint: "Words that decide an event's type", icon: Tags },
  { key: "public_link", href: "/app/admin/public-link", label: "Public calendar", hint: "On or off, and the team sign-in link", icon: Globe },
  { key: "audit", href: "/app/admin/audit", label: "Audit log", hint: "Every change, who made it and when", icon: History },
]; // prettier-ignore

/** The admin panel's frame (§12): a section list beside the page; on phones the list is the home. */
export function AdminFrame({ allowed, children }: { allowed: string[]; children: ReactNode }) {
  const pathname = usePathname();
  const sections = ADMIN_SECTIONS.filter((s) => s.key === "overview" || allowed.includes(s.key));
  // A section the person can't open (typed address) highlights nothing
  const onOverview = pathname === "/app/admin";
  const current = onOverview
    ? sections[0]
    : sections.find((s) => s.key !== "overview" && pathname.startsWith(s.href));

  return (
    <div className="grid gap-6 pt-2 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className={cn("flex flex-col gap-3", !onOverview && "max-lg:hidden")}>
        <div className="flex items-center gap-3 px-1">
          <span className="grid size-10 place-items-center rounded-xl bg-[#BE123C]">
            <NiatMark size={18} />
          </span>
          <span className="flex flex-col leading-tight">
            <b className="font-display text-[1.125rem] font-black text-ink">Admin panel</b>
            <span className="text-small text-ink-3">NIAT Campuswise Calendar</span>
          </span>
        </div>
        <nav
          aria-label="Admin sections"
          className="flex flex-col gap-1 lg:sticky lg:top-[calc(var(--header-h)+1rem)]"
        >
          {sections.map((s) => {
            const on = s.key === current?.key;
            return (
              <Link
                key={s.key}
                href={s.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-2xl px-3 py-2.5 no-underline transition-colors",
                  on
                    ? "bg-[#E11D48]/12 text-ink ring-1 ring-[#E11D48]/35"
                    : "text-ink-2 hover:bg-overlay/[.04] hover:text-ink",
                )}
              >
                <s.icon
                  aria-hidden
                  className={cn(
                    "size-4.5 shrink-0",
                    on ? "text-[#BE123C] dark:text-[#FB7185]" : "text-ink-3 group-hover:text-ink-2",
                  )}
                />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="font-semibold">{s.label}</span>
                  <span className="truncate text-small text-ink-3 lg:hidden">{s.hint}</span>
                </span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-col gap-5">
        {!onOverview && (
          <Link
            href="/app/admin"
            className="inline-flex w-fit items-center gap-1.5 font-semibold text-ink-2 no-underline hover:text-ink lg:hidden"
          >
            <ArrowLeft aria-hidden className="size-4" /> Admin panel
          </Link>
        )}
        {children}
      </div>
    </div>
  );
}

/** The heading at the top of each admin page. */
export function AdminHeading({
  eyebrow,
  title,
  children,
  action,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-2xl flex-col gap-1.5">
        <span className="text-[0.75rem] font-bold tracking-[0.14em] text-[#BE123C] uppercase dark:text-[#FB7185]">
          {eyebrow}
        </span>
        <h1 className="font-display text-[2rem] leading-none font-black tracking-[-0.03em] text-ink sm:text-[2.5rem]">
          {title}
        </h1>
        {children && <p className="text-ink-2">{children}</p>}
      </div>
      {action}
    </div>
  );
}
