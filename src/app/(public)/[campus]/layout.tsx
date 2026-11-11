// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { AppShell } from "@/components/calendar/app-shell";
import { CalendarSkeleton, LinkProblem } from "@/components/calendar/status-pages";
import { istDate, planningHorizon } from "@/domain/horizon";
import { CalendarProvider } from "@/features/calendar/context";
import { CHOOSE_CAMPUS_HREF } from "@/features/calendar/campus-link";
import {
  getPublicCampusCalendar,
  getPublicCampusName,
  isPublicViewOn,
} from "@/server/queries/public";

export async function generateMetadata({ params }: LayoutProps<"/[campus]">): Promise<Metadata> {
  "use cache";
  const { campus } = await params;
  const name = await getPublicCampusName(campus);
  if (!name) return {};
  return {
    title: { default: `${name} · NIAT Campuswise Calendar`, template: `%s · ${name}` },
    description: `Classes, exams, events and holidays at ${name}: today, day by day and month by month.`,
  };
}

/**
 * One campus's public calendar: Today's snapshot, Day-wise, Month view and Events, for that campus
 * only. The browser receives that campus's events and nothing else (getPublicCampusCalendar). An
 * unknown campus (or an old address like /month) goes to the chooser.
 */
export default function CampusLayout({ children, params }: LayoutProps<"/[campus]">) {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <Campus params={params}>{children}</Campus>
    </Suspense>
  );
}

async function Campus({
  params,
  children,
}: {
  params: Promise<{ campus: string }>;
  children: React.ReactNode;
}) {
  await connection();
  const { campus } = await params;
  if (!(await isPublicViewOn())) return <LinkProblem kind="off" />;
  const now = new Date();
  const data = await getPublicCampusCalendar(campus, planningHorizon(now));
  if (!data) redirect(CHOOSE_CAMPUS_HREF);
  return (
    <CalendarProvider data={data} today={istDate(now)} basePath={`/${campus}`} campus={campus}>
      <AppShell>{children}</AppShell>
    </CalendarProvider>
  );
}
