// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AppShell } from "@/components/calendar/app-shell";
import { CalendarSkeleton } from "@/components/calendar/status-pages";
import { istDate, planningHorizon } from "@/domain/horizon";
import { CalendarProvider } from "@/features/calendar/context";
import { getCurrentPerson } from "@/server/auth/session";
import { getInternalData } from "@/server/queries/internal";
import { loadCalendar } from "@/server/queries/public";

/**
 * The signed-in app (§11). The session is checked against the database here; the proxy's cookie
 * check is only a shortcut. Signed-in people also get remark counts, last updates and contacts.
 */
export default function SignedInLayout({ children }: LayoutProps<"/app">) {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <SignedInGate>{children}</SignedInGate>
    </Suspense>
  );
}

async function SignedInGate({ children }: { children: React.ReactNode }) {
  await connection();
  const person = await getCurrentPerson();
  // Not signed in (or the session ended): the team app doesn't exist for them
  if (!person) notFound();

  const now = new Date();
  const horizon = planningHorizon(now);
  const [data, internal] = await Promise.all([
    loadCalendar(horizon),
    getInternalData(horizon, {
      id: person.id,
      role: person.role,
      universityIds: person.universityIds,
    }),
  ]);
  return (
    <CalendarProvider
      data={data}
      today={istDate(now)}
      basePath="/app"
      internal={internal}
      viewer={{
        kind: "person",
        id: person.id,
        name: person.name,
        role: person.role,
        universitySlugs: person.universitySlugs,
        hasPassword: person.hasPassword,
        avatar: person.avatar,
      }}
    >
      <AppShell>{children}</AppShell>
    </CalendarProvider>
  );
}
