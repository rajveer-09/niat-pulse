// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { overlaps } from "@/domain/dates";
import { istDate, planningHorizon } from "@/domain/horizon";
import { formatDateRange, formatHeaderDate } from "@/domain/format";
import { can, exportScope } from "@/domain/permissions";
import { eventStatus, STATUS_LABEL } from "@/domain/status";
import { CATEGORY_LABELS } from "@/domain/types";
import { type ActivityFilter, matchesFilters } from "@/features/calendar/filters";
import { type Period, periodRange, placeLabel } from "@/features/calendar/selectors";
import type { PublicEvent } from "@/features/calendar/types";
import { REASON_LABEL } from "@/features/events/input";
import { getCurrentPerson } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { auditLog } from "@/server/db/schema";
import { buildWorkbook } from "@/server/export/excel";
import { getInternalData } from "@/server/queries/internal";
import { loadCalendar } from "@/server/queries/public";

/**
 * GET /app/events/export: the Events list as Excel (§7.4), matching the filters and period on
 * screen. Signed-in only; campus contacts get their own universities only (§11).
 */
export async function GET(request: Request) {
  const person = await getCurrentPerson();
  if (!person) return new Response("Please sign in again.", { status: 401 });
  const actor = { id: person.id, role: person.role, universityIds: person.universityIds };
  if (!can(actor, "export_excel"))
    return new Response("You don't have permission to do that.", { status: 403 });

  const url = new URL(request.url);
  const q = url.searchParams;
  const now = new Date();
  const today = istDate(now);
  const horizon = planningHorizon(now);
  const [data, internal] = await Promise.all([
    loadCalendar(horizon),
    getInternalData(horizon, actor),
  ]);
  const name = (slug: string) => data.universities.find((u) => u.slug === slug)?.name ?? slug;

  const period = (
    ["week", "month", "horizon"].includes(q.get("period") ?? "") ? q.get("period") : "month"
  ) as Period;
  const range = periodRange(period, today, data.horizon, data.weekStart);
  const filters = {
    uni: q.get("uni"),
    batch: q.get("batch") ? Number(q.get("batch")) : null,
    type: (q.get("type") as ActivityFilter | null) ?? null,
    q: q.get("q") ?? "",
  };
  const scope = exportScope(actor);
  const ownSlugs = scope === "all" ? null : person.universitySlugs;

  const rows = data.events
    .filter((e) => matchesFilters(e, filters, name))
    .filter((e) => !e.startDate || overlaps(e.startDate, e.endDate!, range.start, range.end))
    .filter(
      (e) => !ownSlugs || (e.scope !== "all" && e.universityIds.some((u) => ownSlugs.includes(u))),
    )
    .sort(
      (a, b) =>
        (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999") ||
        a.title.localeCompare(b.title),
    );

  const buffer = await buildWorkbook<PublicEvent>(
    "Events",
    [
      { header: "Start", width: 12, value: (e) => e.startDate },
      { header: "End", width: 12, value: (e) => e.endDate },
      { header: "University", width: 28, value: (e) => placeLabel(e, name, 50) },
      { header: "Batch", width: 8, value: (e) => e.batch ?? "All" },
      { header: "Activity", width: 36, value: (e) => e.title },
      { header: "Type", width: 16, value: (e) => CATEGORY_LABELS[e.category] },
      { header: "External", width: 9, value: (e) => (e.isExternal ? "Yes" : "") },
      {
        header: "Dates",
        width: 12,
        value: (e) =>
          e.datePrecision === "week"
            ? "Week only"
            : e.datePrecision === "none"
              ? "Not fixed"
              : "Exact",
      },
      { header: "Status", width: 22, value: (e) => STATUS_LABEL[eventStatus(e, { today })].label },
      { header: "Remarks", width: 9, value: (e) => internal.meta[e.id]?.remarkCount ?? 0 },
      { header: "Latest reason", width: 22, value: (e) => { const r = internal.meta[e.id]?.lastRemark; return r?.reason ? (REASON_LABEL[r.reason] ?? r.reason) : ""; } }, // prettier-ignore
      {
        header: "Latest remark",
        width: 40,
        value: (e) => internal.meta[e.id]?.lastRemark?.text ?? "",
      },
      {
        header: "Updated",
        width: 20,
        value: (e) => internal.meta[e.id]?.updatedAt?.slice(0, 16).replace("T", " ") ?? "",
      },
    ],
    rows,
    `NIAT Campuswise Calendar · exported ${formatHeaderDate(today)} by ${person.name} · ${rows.length === 1 ? "1 event" : `${rows.length} events`} · ${formatDateRange(range.start, range.end)}`,
  );

  await getDb()
    .insert(auditLog)
    .values({
      personId: person.id,
      action: "export.excel",
      objectType: "events",
      after: { period, filters, rows: rows.length, scope: scope === "all" ? "all" : "own" },
    });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="campus-events-${today}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
