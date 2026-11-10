// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { Metadata } from "next";

import { TodayView } from "@/components/calendar/today-view";

export const metadata: Metadata = { title: "Today's snapshot" };

export default function TodayPage() {
  return <TodayView />;
}
