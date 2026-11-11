// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import Link from "next/link";

import { BrandSplit } from "@/components/brand-split";

/**
 * Also what anyone sees at team-only addresses (/app, the admin panel, /signin) without access:
 * nothing there hints that a sign-in exists.
 */
export default function NotFound() {
  return (
    <BrandSplit>
      <div className="flex flex-col gap-4">
        <h1 className="font-heading text-greeting font-black">Page not found</h1>
        <p className="text-ink-2">
          There&apos;s nothing at this address. If someone shared a calendar link with you, open
          that link instead.
        </p>
        <Link href="/" className="font-semibold">
          Go to NIAT Campuswise Calendar
        </Link>
      </div>
    </BrandSplit>
  );
}
