// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeading } from "@/components/admin/admin-frame";
import { auditLabel } from "@/components/admin/audit-log";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { adminSections } from "@/domain/permissions";
import { getCurrentPerson } from "@/server/auth/session";
import { getAdminOverview } from "@/server/queries/admin";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

/** §12 admin home: the numbers that matter, each a way into its section, and recent changes. */
export default function Page() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <AdminOverview />
    </Suspense>
  );
}

async function AdminOverview() {
  const person = await getCurrentPerson();
  const allowed = person
    ? (adminSections({
        id: person.id,
        role: person.role,
        universityIds: person.universityIds,
      }) as readonly string[])
    : [];
  const o = await getAdminOverview();
  const tiles = [
    { key: "people", href: "/app/admin/people", label: "People", value: `${o.people}`, detail: `${o.canSignIn} can sign in` },
    { key: "universities", href: "/app/admin/universities", label: "Universities", value: `${o.activeUniversities}`, detail: `active of ${o.universities}` },
    { key: "import", href: "/app/admin/import", label: "Imports", value: `${o.imports}`, detail: o.lastImport ? `Last ${when(o.lastImport)}` : "None yet" },
    { key: "categories", href: "/app/admin/categories", label: "Category words", value: `${o.keywords}`, detail: "Decide each event's type" },
    { key: "public_link", href: "/app/admin/public-link", label: "Public calendar", value: o.publicLink ? "On" : "Off", detail: o.publicLink ? "Anyone can view it at the site address" : "the public calendar is hidden" },
  ].filter((t) => allowed.includes(t.key)); // prettier-ignore

  return (
    <>
      <AdminHeading eyebrow="Admin panel" title="Everything at a glance">
        Manage who signs in, the universities and their batches, imports and the public link. Every
        change is recorded in the audit log.
      </AdminHeading>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className="group flex lift flex-col gap-1 rounded-[22px] border bg-surface px-5 py-4.5 no-underline"
          >
            <span className="flex items-center justify-between text-[0.75rem] font-bold tracking-[0.12em] text-ink-3 uppercase">
              {t.label}
              <ArrowRight
                aria-hidden
                className="size-4 opacity-0 transition-opacity group-hover:opacity-100"
              />
            </span>
            <b className="font-display text-[2.25rem] leading-tight font-black tracking-[-0.03em] text-ink">
              {t.value}
            </b>
            <span className="text-small text-ink-2">{t.detail}</span>
          </Link>
        ))}
      </div>
      {allowed.includes("audit") && (
        <section aria-labelledby="recent" className="rounded-[22px] border bg-surface p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="recent" className="font-heading text-section font-bold">
              Recent changes
            </h2>
            <Link href="/app/admin/audit" className="font-semibold no-underline">
              See the audit log
            </Link>
          </div>
          {o.recent.length === 0 ? (
            <p className="text-ink-2">Nothing yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-overlay/[.06]">
              {o.recent.map((r, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5">
                  <span className="w-32 shrink-0 text-small text-ink-3">{when(r.at)}</span>
                  <span className="font-semibold">{r.person ?? "System"}</span>
                  <span className="text-ink-2">
                    {auditLabel(r.action).replace(/^./, (c) => c.toLowerCase())}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
