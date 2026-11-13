// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import {
  AlertCircle,
  Building2,
  CalendarDays,
  Check,
  Eye,
  Link2,
  List,
  LogOut,
  MonitorSmartphone,
  FileSpreadsheet,
  Image as ImageIcon,
  KeyRound,
  Plus,
  Share2,
  ShieldCheck,
  Smile,
  Sun,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";

import { signOutAction } from "@/app/signin/actions";
import { PersonAvatar } from "@/components/avatar";
import { NiatMark, Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { TeamReturn } from "@/components/calendar/team-return";
import { m, SPRING } from "@/components/motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { adminSections, can, ROLE_LABELS } from "@/domain/permissions";
import { needsAttention } from "@/features/calendar/attention";
import { studentViewHref } from "@/features/calendar/campus-link";
import {
  useCalendar,
  useFilteredEvents,
  useFilters,
  useTabHref,
} from "@/features/calendar/context";
import { shareCardModel } from "@/features/calendar/share-card";
import { cn } from "@/lib/utils";

import { CampusButton } from "./campus-picker";
// Loaded on demand: public visitors never download the team's editors or the share-card maker
const Editors = dynamic(() => import("./editors").then((m) => m.Editors));
const StatusConfirmDialog = dynamic(() =>
  import("./status-confirm").then((m) => m.StatusConfirmDialog),
);
const ShareCardDialog = dynamic(() => import("./share-card-dialog").then((m) => m.ShareCardDialog));
import { EventDrawer } from "./event-drawer";
import type { ShareCardImage } from "./share-card-dialog";
import { SiteFooter } from "./site-footer";

const PUBLIC_TABS = [
  { path: "", label: "Today's snapshot" },
  { path: "/day", label: "Day-wise" },
  { path: "/month", label: "Month view" },
  { path: "/events", label: "Events" },
];

/** §5.1: University-wise and Needs attention are for signed-in people only. */
const SIGNED_IN_TABS = [
  ...PUBLIC_TABS,
  { path: "/universities", label: "University-wise" },
  { path: "/attention", label: "Needs attention" },
];

const glassIcon =
  "glass grid size-9 place-items-center rounded-full transition-colors hover:bg-overlay/20";

/** §5.2 profile menu. My universities and notification preferences arrive in later phases. */
function ProfileMenu({
  id,
  avatar,
  name,
  role,
  adminHref,
  importHref,
  studentHref,
  hasPassword,
}: {
  id: string;
  avatar?: string | null;
  name: string;
  role: keyof typeof ROLE_LABELS;
  /** Ops managers and admins: the admin panel and its import screen (§12). */
  adminHref: string | null;
  importHref: string | null;
  /** The public calendar as students see it, in a new tab (user, 13 Nov 2026). */
  studentHref: string;
  hasPassword?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account: ${name}`}
        className="grid size-9 place-items-center rounded-full ring-2 ring-overlay/15 transition-opacity hover:opacity-90"
      >
        <PersonAvatar avatar={avatar} id={id} name="" className="size-9 text-[1rem]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-2.5 py-2">
            <PersonAvatar avatar={avatar} id={id} name="" className="size-10 text-[1.15rem]" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body font-medium text-ink">{name}</span>
              <span className="text-small font-normal text-ink-2">{ROLE_LABELS[role]}</span>
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {(adminHref || importHref) && (
          <>
            {adminHref && (
              <DropdownMenuItem render={<Link href={adminHref} />}>
                <ShieldCheck aria-hidden /> Admin panel
              </DropdownMenuItem>
            )}
            {importHref && (
              <DropdownMenuItem render={<Link href={importHref} />}>
                <FileSpreadsheet aria-hidden /> Import from Excel
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem render={<a href={studentHref} target="_blank" rel="noreferrer" />}>
          <Eye aria-hidden /> Student view
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/app/account" />}>
          <Smile aria-hidden /> Your profile picture
        </DropdownMenuItem>
        {hasPassword && (
          <DropdownMenuItem render={<Link href="/app/account/password" />}>
            <KeyRound aria-hidden /> Change password
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <form action={signOutAction}>
          <DropdownMenuItem nativeButton render={<button type="submit" className="w-full" />}>
            <LogOut aria-hidden /> Sign out
          </DropdownMenuItem>
        </form>
        <form action={signOutAction}>
          <input type="hidden" name="everywhere" value="1" />
          <DropdownMenuItem nativeButton render={<button type="submit" className="w-full" />}>
            <MonitorSmartphone aria-hidden /> Sign out on all devices
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ShareMenu() {
  const [copied, setCopied] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [card, setCard] = useState<ShareCardImage | null>(null);
  const { today, data, universityName } = useCalendar();
  const { filters } = useFilters();
  const events = useFilteredEvents();

  // Draws today's card from what is on screen (respecting the university filter)
  const makeCard = async () => {
    setCard(null);
    setCardOpen(true);
    const model = shareCardModel({
      events,
      today,
      universityName,
      campus: filters.uni ?? null,
      totalCampuses: data.universities.length,
      horizonEnd: data.horizon.end,
    });
    // The site's own address: that's where everyone opens the calendar
    const link = window.location.host;
    const { renderShareCard } = await import("./share-card");
    const canvas = await renderShareCard(model, link);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    setCard({
      url: URL.createObjectURL(blob),
      blob,
      fileName: `niat-calendar-${filters.uni ?? "today"}-${today}.png`,
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Share" title="Share" className={glassIcon}>
          <Share2 aria-hidden className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem
            closeOnClick={false}
            onClick={async () => {
              await navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
            {copied ? "Link copied" : "Copy link to this view"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void makeCard()}>
            <ImageIcon aria-hidden /> Create a share card
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {cardOpen && <ShareCardDialog open={cardOpen} onOpenChange={setCardOpen} card={card} />}
    </>
  );
}

/**
 * Page shell (UI_REVAMP_PLAN.md §3, §5): a slim maroon top bar that stays put (brand, tabs with a
 * sliding white pill, actions), then the page's own banner and content. Public viewers get the
 * calendar only: no Add event, bell or profile menu (§4 rule 8).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { today, basePath, campus, universityName, viewer, actor, data, internal, openEditor } =
    useCalendar();
  const attentionCount = useMemo(
    () =>
      internal
        ? needsAttention({
            events: data.events,
            meta: internal.meta,
            universities: data.universities,
            today,
            scopeSlugs:
              viewer.kind === "person" && viewer.role === "campus_contact"
                ? viewer.universitySlugs
                : null,
          }).count
        : 0,
    [internal, data, today, viewer],
  );
  const signedIn = viewer.kind === "person";
  // Student view: the campus being looked at, a campus contact's one campus, else the chooser
  const { filters } = useFilters();
  const ownCampus =
    viewer.kind === "person" && viewer.universitySlugs.length === 1
      ? viewer.universitySlugs[0]
      : null;
  const studentCampus = filters.uni ?? ownCampus;
  const studentHref = studentViewHref(studentCampus);
  const TABS = signedIn ? SIGNED_IN_TABS : PUBLIC_TABS;
  const href = useTabHref();
  const pathname = usePathname();
  // The Today tab is the base path itself (/<campus> or /app)
  const rest = pathname.slice(basePath.length).replace(/^\/$/, "");
  // University pages belong to the University-wise tab
  const current = rest.startsWith("/universities") ? "/universities" : rest;
  // Signing in from a public page comes back to the same page and filters (§11).
  const isActive = (path: string) => current === path;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Dark: no bar at the top of the page; a background fades in as you scroll (globals.css
          .nav-live). Light: the maroon bar, so white text stays readable on cream. */}
      <header className="nav-live sticky top-0 z-40 bg-nav text-ink">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6 xl:flex-nowrap">
          <Link
            href={href("")}
            className="flex shrink-0 items-center gap-2.5 rounded-lg text-ink no-underline"
          >
            {/* The shield on the crimson tile, as on the banners */}
            <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-[#BE123C]">
              <NiatMark size={17} />
            </span>
            <Wordmark />
          </Link>

          {/* Tabs: plain text, the current one underlined (the line slides between tabs). Gold is
              kept for the one main action (Add event). One row from 1280px; a second row below. */}
          <nav
            aria-label="Views"
            className="order-last hidden w-full md:block xl:order-none xl:flex xl:w-auto xl:flex-1 xl:justify-center"
          >
            <ul className="flex w-max max-w-full gap-3 overflow-x-auto">
              {TABS.map((t) => (
                <li key={t.path} className="relative shrink-0">
                  <Link
                    href={href(t.path)}
                    aria-current={isActive(t.path) ? "page" : undefined}
                    className={cn(
                      // Regular weight: the current tab shows by colour and underline
                      "relative inline-flex h-9 items-center gap-1.5 px-3 text-[0.875rem] font-normal whitespace-nowrap no-underline transition-colors duration-(--motion-quick)",
                      isActive(t.path) ? "text-ink" : "text-ink-2 hover:text-ink",
                    )}
                  >
                    {isActive(t.path) && (
                      <m.span
                        layoutId="tab-underline"
                        transition={SPRING}
                        aria-hidden
                        className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-[#E11D48]"
                      />
                    )}
                    <span className="relative">{t.label}</span>
                    {t.path === "/attention" && attentionCount > 0 && (
                      <span
                        className={cn(
                          "relative min-w-5 rounded-full px-1.5 text-center text-[0.6875rem] leading-[1.125rem] font-bold tabular-nums",
                          "bg-status-amber-bg text-status-amber-fg",
                        )}
                        aria-label={`${attentionCount} ${attentionCount === 1 ? "needs" : "need"} attention`}
                      >
                        {attentionCount}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {!signedIn && <CampusButton />}
            {can(actor, "add_event") && (
              <button
                type="button"
                onClick={() => openEditor({ kind: "add" })}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E11D48] px-4 text-[0.875rem] font-bold text-white transition-[transform,box-shadow] duration-(--motion-instant) hover:-translate-y-px hover:bg-[#EF2D57] active:translate-y-0 max-sm:w-9 max-sm:justify-center max-sm:px-0"
              >
                <Plus aria-hidden className="size-4" />
                <span className="max-sm:sr-only">Add event</span>
              </button>
            )}
            <ThemeToggle className={glassIcon} />
            <ShareMenu />
            {viewer.kind === "person" ? (
              <ProfileMenu
                id={viewer.id}
                avatar={viewer.avatar}
                name={viewer.name}
                role={viewer.role}
                adminHref={adminSections(actor).length > 0 ? `${basePath}/admin` : null}
                importHref={can(actor, "import") ? `${basePath}/admin/import` : null}
                studentHref={studentHref}
                hasPassword={viewer.hasPassword}
              />
            ) : (
              <TeamReturn campus={campus} />
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-4 pb-10 sm:px-6 md:pb-12">
        {children}
      </main>

      <SiteFooter
        year={today.slice(0, 4)}
        tabs={TABS.map((t) => ({ label: t.label, href: href(t.path) }))}
        campusName={campus ? universityName(campus) : null}
        team={
          signedIn
            ? [
                ...(adminSections(actor).length > 0
                  ? [{ label: "Admin panel", href: `${basePath}/admin` }]
                  : []),
                ...(can(actor, "import")
                  ? [{ label: "Import from Excel", href: `${basePath}/admin/import` }]
                  : []),
              ]
            : []
        }
      />

      {/* Phones: bottom bar (§18) with a sliding indicator */}
      <nav
        aria-label="Views"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className={cn("grid", signedIn ? "grid-cols-4" : "grid-cols-3")}>
          {[
            { path: "", label: "Today", icon: Sun, active: isActive("") },
            {
              path: "/month",
              label: "Calendar",
              icon: CalendarDays,
              active: isActive("/month") || isActive("/day"),
            },
            ...(signedIn
              ? [
                  {
                    path: "/universities",
                    label: "Universities",
                    icon: Building2,
                    active: isActive("/universities"),
                  },
                  {
                    path: "/attention",
                    label: "Attention",
                    icon: AlertCircle,
                    active: isActive("/attention"),
                  },
                ]
              : [{ path: "/events", label: "Events", icon: List, active: isActive("/events") }]),
          ].map((t) => (
            <li key={t.path} className="relative">
              <Link
                href={href(t.path)}
                aria-current={t.active ? "page" : undefined}
                className={cn(
                  "flex min-h-15 flex-col items-center justify-center gap-0.5 text-small font-semibold no-underline",
                  t.active ? "text-crimson dark:text-gold" : "text-ink-2",
                )}
              >
                {t.active && (
                  <m.span
                    layoutId="bottom-pill"
                    transition={SPRING}
                    aria-hidden
                    className="absolute top-0 h-1 w-10 rounded-b-full bg-crimson dark:bg-gold"
                  />
                )}
                <t.icon aria-hidden className="size-5" />
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <EventDrawer />
      {signedIn && <Editors />}
      {signedIn && <StatusConfirmDialog />}
    </div>
  );
}
