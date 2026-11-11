// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { RequestTime } from "@/components/request-time";
import { EventsView } from "@/components/calendar/events-view";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <>
      <EventsView />
      <RequestTime />
    </>
  );
}
