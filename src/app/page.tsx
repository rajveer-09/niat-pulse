// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { BrandSplit } from "@/components/brand-split";
import { getPublicLinkToken } from "@/server/queries/public";

/**
 * Root. The public calendar lives at its private link (/c/<token>), which is never shown here in
 * production. Signed-in people are sent to /app by the proxy.
 */
export default function Home() {
  return (
    <BrandSplit>
      <div className="flex flex-col gap-5">
        <h1 className="font-heading text-greeting font-black">Welcome to NIAT Pulse</h1>
        <p className="text-ink-2">
          One activity calendar for every NIAT campus. Open the link you were sent to see
          what&apos;s happening.
        </p>
        {process.env.NODE_ENV === "development" && (
          <Suspense>
            <DevPublicLink />
          </Suspense>
        )}
      </div>
    </BrandSplit>
  );
}

async function DevPublicLink() {
  await connection();
  const token = await getPublicLinkToken();
  if (!token) return null;
  return (
    <p className="rounded-2xl border border-dashed px-4 py-3 text-small text-ink-2">
      Development only:{" "}
      <Link href={`/c/${token}`} className="font-semibold">
        open the public calendar
      </Link>
    </p>
  );
}
