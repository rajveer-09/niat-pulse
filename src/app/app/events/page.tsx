// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { EventsView } from "@/components/calendar/events-view";

export const metadata: Metadata = { title: "Events" };

export default function Page() {
  return <EventsView />;
}
