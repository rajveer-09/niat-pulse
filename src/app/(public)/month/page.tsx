// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { Metadata } from "next";

import { MonthView } from "@/components/calendar/month-view";

export const metadata: Metadata = { title: "Month view" };

export default function MonthPage() {
  return <MonthView />;
}
