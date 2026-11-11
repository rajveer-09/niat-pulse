// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { RequestTime } from "@/components/request-time";
import { DayView } from "@/components/calendar/day-view";

export const metadata: Metadata = { title: "Day-wise" };

export default function DayPage() {
  return (
    <>
      <DayView />
      <RequestTime />
    </>
  );
}
