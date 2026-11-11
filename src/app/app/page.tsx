// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { TodayView } from "@/components/calendar/today-view";

export const metadata: Metadata = { title: "Today's snapshot" };

export default function Page() {
  return <TodayView />;
}
