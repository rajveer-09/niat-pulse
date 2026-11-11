// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { Suspense } from "react";

import { notFound } from "next/navigation";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { UniversitiesAdmin } from "@/components/admin/universities-admin";
import { adminActor, getSundaysOff, getUniversitiesAdmin } from "@/server/queries/admin";

export const metadata: Metadata = { title: "Universities" };

export default function Page() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <Universities />
    </Suspense>
  );
}

async function Universities() {
  if (!(await adminActor("universities"))) notFound();
  const [universities, sundaysOff] = await Promise.all([getUniversitiesAdmin(), getSundaysOff()]);
  return <UniversitiesAdmin universities={universities} sundaysOff={sundaysOff} />;
}
