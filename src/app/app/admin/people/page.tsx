// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { Suspense } from "react";

import { notFound } from "next/navigation";
import { PeopleAdmin } from "@/components/admin/people-admin";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { adminActor, getPeopleAdmin, getUniversityOptions } from "@/server/queries/admin";

export const metadata: Metadata = { title: "People" };

export default function Page() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <People />
    </Suspense>
  );
}

async function People() {
  const me = await adminActor("people");
  if (!me) notFound();
  const [people, universities] = await Promise.all([getPeopleAdmin(), getUniversityOptions()]);
  return <PeopleAdmin people={people} universities={universities} me={me.actor} />;
}
