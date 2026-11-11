// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { RequestTime } from "@/components/request-time";
import { MonthView } from "@/components/calendar/month-view";

export const metadata: Metadata = { title: "Month view" };

export default function MonthPage() {
  return (
    <>
      <MonthView />
      <RequestTime />
    </>
  );
}
