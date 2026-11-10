// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import { connection } from "next/server";
import { Suspense } from "react";

import { AppShell } from "@/components/calendar/app-shell";
import { CalendarSkeleton, LinkProblem } from "@/components/calendar/status-pages";
import { istDate, planningHorizon } from "@/domain/horizon";
import { CalendarProvider } from "@/features/calendar/context";
import { checkPublicAccess, getPublicCalendar } from "@/server/queries/public";

/**
 * The public link (§13.1): anyone with /c/<token> can view. The data comes from the
 * trimmed public feed only, loaded once here and shared by every tab.
 */
export default function PublicLayout({ children, params }: LayoutProps<"/c/[token]">) {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <PublicGate params={params}>{children}</PublicGate>
    </Suspense>
  );
}

async function PublicGate({
  children,
  params,
}: Pick<LayoutProps<"/c/[token]">, "children" | "params">) {
  const { token } = await params;
  await connection();
  const access = await checkPublicAccess(token);
  if (access !== "ok") return <LinkProblem kind={access} />;

  const now = new Date();
  const data = await getPublicCalendar(planningHorizon(now));
  return (
    <CalendarProvider data={data} today={istDate(now)} basePath={`/c/${token}`}>
      <AppShell>{children}</AppShell>
    </CalendarProvider>
  );
}
