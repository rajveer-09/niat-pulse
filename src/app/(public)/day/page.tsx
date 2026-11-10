// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { Metadata } from "next";

import { DayView } from "@/components/calendar/day-view";

export const metadata: Metadata = { title: "Day-wise" };

export default function DayPage() {
  return <DayView />;
}
