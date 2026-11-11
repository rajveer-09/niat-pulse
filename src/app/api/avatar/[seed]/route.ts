// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { createAvatar } from "@dicebear/core";
import * as lorelei from "@dicebear/lorelei";

import { isAvatarSeed } from "@/domain/avatar";

/**
 * GET /api/avatar/<seed> → an illustrated character (DiceBear "lorelei", CC0 art) as SVG. The same
 * seed always draws the same face, so browsers and the CDN keep it for a year.
 */
export async function GET(_: Request, { params }: RouteContext<"/api/avatar/[seed]">) {
  const { seed } = await params;
  if (!isAvatarSeed(seed)) return new Response("Not found", { status: 404 });
  const svg = createAvatar(lorelei, {
    seed,
    backgroundColor: ["fde2e4", "ffe8d6", "e0f2fe", "ede9fe", "dcfce7", "fef3c7"],
    backgroundType: ["solid"],
  }).toString();
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
