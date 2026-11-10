// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { Metadata } from "next";

import { UniversitiesView } from "@/components/calendar/universities-view";

export const metadata: Metadata = { title: "University-wise" };

export default function Page() {
  return <UniversitiesView />;
}
