// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { Metadata } from "next";

import { EventsView } from "@/components/calendar/events-view";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return <EventsView />;
}
