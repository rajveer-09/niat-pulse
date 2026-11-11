// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { connection } from "next/server";
import { Suspense } from "react";

async function Connection() {
  await connection();
  return null;
}

/**
 * Renders nothing; tells Next.js this page is meant to render at request time, so its
 * generateMetadata (the campus's name in the title) can read the address.
 */
export function RequestTime() {
  return (
    <Suspense>
      <Connection />
    </Suspense>
  );
}
