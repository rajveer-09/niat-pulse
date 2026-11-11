// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { Suspense } from "react";

import { CategoriesAdmin } from "@/components/admin/categories-admin";
import { notFound } from "next/navigation";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { adminActor, getKeywordsAdmin } from "@/server/queries/admin";

export const metadata: Metadata = { title: "Categories" };

export default function Page() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <Categories />
    </Suspense>
  );
}

async function Categories() {
  if (!(await adminActor("categories"))) notFound();
  return <CategoriesAdmin keywords={await getKeywordsAdmin()} />;
}
