// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { UniversityPage } from "@/components/calendar/universities-view";

export const metadata: Metadata = { title: "University" };

export default function Page() {
  return <UniversityPage />;
}
