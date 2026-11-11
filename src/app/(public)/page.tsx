// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { CampusChooser } from "@/components/calendar/campus-picker";
import { LinkProblem } from "@/components/calendar/status-pages";
import { istDate, planningHorizon } from "@/domain/horizon";
import { getPublicCampuses, isPublicViewOn } from "@/server/queries/public";

export const metadata: Metadata = {
  title: { absolute: "Choose your campus · NIAT Campuswise Calendar" },
};

/** The front door: choose a campus. A saved campus forwards to its page (src/proxy.ts). */
export default function ChooseCampusPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
      <Chooser />
    </Suspense>
  );
}

async function Chooser() {
  await connection();
  if (!(await isPublicViewOn())) return <LinkProblem kind="off" />;
  const now = new Date();
  const universities = await getPublicCampuses(planningHorizon(now));
  return <CampusChooser universities={universities} today={istDate(now)} />;
}
