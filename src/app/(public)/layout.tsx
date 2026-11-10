// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AppShell } from "@/components/calendar/app-shell";
import { CalendarSkeleton, LinkProblem } from "@/components/calendar/status-pages";
import { istDate, planningHorizon } from "@/domain/horizon";
import { CalendarProvider } from "@/features/calendar/context";
import { getPublicCalendar, isPublicViewOn } from "@/server/queries/public";

// The public pages may be listed by search engines; the team app and sign-in never are
export const metadata: Metadata = {
  title: { default: "NIAT Pulse · Every campus, every day", template: "%s · NIAT Pulse" },
  description:
    "What's on today, this week and the months ahead at every NIAT campus: classes, exams, events and holidays.",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
  openGraph: {
    title: "NIAT Pulse · Every campus, every day",
    description: "One live calendar for every NIAT campus.",
    siteName: "NIAT Pulse",
    type: "website",
  },
};

/**
 * The public calendar at plain addresses: /, /day, /month, /events. Same screens and the same
 * cached public feed as the share link (/c/<token>), which keeps working. Switching the public
 * calendar off in Admin closes these too.
 */
export default function SiteRootLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <PublicSite>{children}</PublicSite>
    </Suspense>
  );
}

async function PublicSite({ children }: { children: React.ReactNode }) {
  await connection();
  if (!(await isPublicViewOn())) return <LinkProblem kind="off" />;
  const now = new Date();
  const data = await getPublicCalendar(planningHorizon(now));
  return (
    <CalendarProvider data={data} today={istDate(now)} basePath="">
      <AppShell>{children}</AppShell>
    </CalendarProvider>
  );
}
