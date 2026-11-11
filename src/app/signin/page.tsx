// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { BrandSplit } from "@/components/brand-split";
import { safeNextPath } from "@/server/auth/identifier";
import { getCurrentPerson } from "@/server/auth/session";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

/** §13.2 sign-in: no sign-up form and no passwords; only people the admin has added can get in. */
export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  return (
    <BrandSplit>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-heading text-greeting font-black">Sign in</h1>
          <p className="mt-1 text-ink-2">For the team: add, update and follow up on events.</p>
        </div>
        <Suspense fallback={<div className="h-40 w-full" />}>
          <SignInBody searchParams={searchParams} />
        </Suspense>
      </div>
    </BrandSplit>
  );
}

async function SignInBody({ searchParams }: Pick<PageProps<"/signin">, "searchParams">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  if (await getCurrentPerson()) redirect(next);
  return <SignInForm next={next} signedOut={params.signedOut === "1"} />;
}
