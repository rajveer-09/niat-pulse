// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { istDate, planningHorizon } from "@/domain/horizon";
import { can } from "@/domain/permissions";
import { getCurrentPerson } from "@/server/auth/session";
import { sampleWorkbook } from "@/server/import/sample";
import { loadCalendar } from "@/server/queries/public";

/**
 * GET /app/import/sample: the sample sheet for Import from Excel (user, 11 Nov 2026), with the
 * campus names the importer knows. People who can import only.
 */
export async function GET() {
  const person = await getCurrentPerson();
  if (!person) return new Response("Please sign in again.", { status: 401 });
  const actor = { id: person.id, role: person.role, universityIds: person.universityIds };
  if (!can(actor, "import"))
    return new Response("You don't have permission to do that.", { status: 403 });

  const now = new Date();
  const today = istDate(now);
  const { universities } = await loadCalendar(planningHorizon(now));
  const batch = Math.max(...universities.flatMap((u) => u.batches), Number(today.slice(0, 4)));
  const body = await sampleWorkbook({ universities, batch, today });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="niat-calendar-import-sample.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
