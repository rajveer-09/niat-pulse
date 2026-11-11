// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AnalyticsView } from "@/components/admin/analytics-view";
import { notFound } from "next/navigation";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { istDate } from "@/domain/horizon";
import { adminAnalytics } from "@/features/calendar/analytics";
import { adminActor, getAnalyticsData } from "@/server/queries/admin";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <Analytics />
    </Suspense>
  );
}

/** §12 Analytics: admins and ops managers. The numbers come from adminAnalytics (pure, tested). */
async function Analytics() {
  if (!(await adminActor("analytics"))) notFound();
  await connection();
  const today = istDate(new Date());
  const { data, meta, months, updates } = await getAnalyticsData(today);
  const stats = adminAnalytics({
    events: data.events,
    meta,
    universities: data.universities,
    months,
    today,
  });
  return <AnalyticsView stats={stats} months={months} today={today} updates={updates} />;
}
