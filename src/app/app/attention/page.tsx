// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

import { AttentionView } from "@/components/calendar/attention-view";

export const metadata: Metadata = { title: "Needs attention" };

export default function Page() {
  return <AttentionView />;
}
