// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { RequestTime } from "@/components/request-time";
import { TodayView } from "@/components/calendar/today-view";

export const metadata: Metadata = { title: "Today's snapshot" };

export default function CampusTodayPage() {
  return (
    <>
      <TodayView />
      <RequestTime />
    </>
  );
}
