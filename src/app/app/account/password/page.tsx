// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentPerson } from "@/server/auth/session";

import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Change password" };

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 pt-6">
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.75rem] font-bold tracking-[0.14em] text-[#BE123C] uppercase dark:text-[#FB7185]">
          Your account
        </span>
        <h1 className="font-display text-[2rem] leading-none font-black tracking-[-0.03em] text-ink">
          Change password
        </h1>
      </div>
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-[20px]" />}>
        <Gate />
      </Suspense>
    </div>
  );
}

/** Only accounts with a password have one to change (an admin sets the first one). */
async function Gate() {
  const person = await getCurrentPerson();
  if (!person?.hasPassword)
    return (
      <p className="border-hairline rounded-[18px] border bg-surface p-5 text-ink-2">
        Your account has no password yet. Ask an admin to set one in Admin › People.
      </p>
    );
  return (
    <div className="border-hairline rounded-[18px] border bg-surface p-5 dark:border-overlay/[.07]">
      <PasswordForm />
    </div>
  );
}
