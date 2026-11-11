// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminFrame } from "@/components/admin/admin-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { adminSections } from "@/domain/permissions";
import { getCurrentPerson } from "@/server/auth/session";

export const metadata: Metadata = {
  title: { default: "Admin panel", template: "%s · Admin · NIAT Campuswise Calendar" },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-[20px]" />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

/** §12: the admin team only (ops managers, admins, the super admin). Every action checks again. */
async function AdminGate({ children }: { children: React.ReactNode }) {
  const person = await getCurrentPerson();
  const allowed = person
    ? adminSections({ id: person.id, role: person.role, universityIds: person.universityIds })
    : [];
  // Only the admin team: everyone else gets "not found", as if there were no admin panel
  if (allowed.length === 0) notFound();
  return <AdminFrame allowed={[...allowed]}>{children}</AdminFrame>;
}
