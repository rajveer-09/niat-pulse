// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { redirect } from "next/navigation";

/** The import screen moved into the admin panel; old links still land there. */
export default function Page() {
  redirect("/app/admin/import");
}
