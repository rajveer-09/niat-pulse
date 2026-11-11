// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { MetadataRoute } from "next";

import { siteUrl } from "./site-url";

// The public calendar may be listed; the team app, sign-in and the API never are
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/s/", "/signin", "/api/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
