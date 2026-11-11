// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { Suspense } from "react";

import { notFound } from "next/navigation";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { ImportView } from "@/components/calendar/import-view";
import { adminActor } from "@/server/queries/admin";
import { getImportHistory } from "@/server/queries/imports";

export const metadata: Metadata = { title: "Import from Excel" };

export default function Page() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <Import />
    </Suspense>
  );
}

/** §12 "Import & data": ops managers and admins (every action checks again). */
async function Import() {
  if (!(await adminActor("import"))) notFound();
  return <ImportView history={await getImportHistory()} inAdmin />;
}
