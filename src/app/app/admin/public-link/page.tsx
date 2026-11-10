// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { Metadata } from "next";
import { Suspense } from "react";

import { notFound } from "next/navigation";
import { PublicLinkAdmin } from "@/components/admin/public-link-admin";
import { SectionSkeleton } from "@/components/admin/section-skeleton";
import { signInPath } from "@/server/auth/signin-path";
import { adminActor, getPublicLinkAdmin } from "@/server/queries/admin";

export const metadata: Metadata = { title: "Public link" };

export default function Page() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <PublicLink />
    </Suspense>
  );
}

async function PublicLink() {
  if (!(await adminActor("public_link"))) notFound();
  const { enabled, token } = await getPublicLinkAdmin();
  return <PublicLinkAdmin enabled={enabled} token={token} signInPath={signInPath()} />;
}
