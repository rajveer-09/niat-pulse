// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { Suspense } from "react";

import { AuditLog } from "@/components/admin/audit-log";
import { notFound } from "next/navigation";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { adminActor, getAuditAdmin } from "@/server/queries/admin";

export const metadata: Metadata = { title: "Audit log" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f-]{36}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <Audit searchParams={searchParams} />
    </Suspense>
  );
}

async function Audit({ searchParams }: { searchParams: Search }) {
  if (!(await adminActor("audit"))) notFound();
  const sp = await searchParams;
  const action = one(sp.action)?.slice(0, 60);
  const person = one(sp.person);
  const personId = person && UUID.test(person) ? person : undefined;
  const signIns = one(sp.signins) === "1";
  const limit = 100;
  const { rows, actions, people } = await getAuditAdmin({ action, personId, signIns, limit });
  return (
    <AuditLog
      rows={rows}
      actions={actions}
      people={people}
      action={action}
      personId={personId}
      signIns={signIns}
      limit={limit}
    />
  );
}
