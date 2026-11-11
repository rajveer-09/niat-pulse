// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { MonthView } from "@/components/calendar/month-view";

export const metadata: Metadata = { title: "Month view" };

export default function Page() {
  return <MonthView />;
}
