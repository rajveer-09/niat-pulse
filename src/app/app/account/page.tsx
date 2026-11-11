// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentPerson } from "@/server/auth/session";

import { AvatarPicker } from "./avatar-picker";

export const metadata: Metadata = { title: "Your profile" };

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 pt-6">
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.75rem] font-bold tracking-[0.14em] text-[#BE123C] uppercase dark:text-[#FB7185]">
          Your account
        </span>
        <h1 className="font-display text-[2rem] leading-none font-black tracking-[-0.03em] text-ink">
          Profile picture
        </h1>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-[20px]" />}>
        <Profile />
      </Suspense>
    </div>
  );
}

async function Profile() {
  const person = await getCurrentPerson();
  if (!person) return null;
  return (
    <>
      <div className="border-hairline rounded-[18px] border bg-surface p-5 sm:p-6 dark:border-overlay/[.07]">
        <AvatarPicker id={person.id} name={person.name} current={person.avatar} />
      </div>
      {person.hasPassword && (
        <Link
          href="/app/account/password"
          className="w-fit text-small font-semibold text-ink-2 underline underline-offset-4 hover:text-ink"
        >
          Change your password
        </Link>
      )}
    </>
  );
}
