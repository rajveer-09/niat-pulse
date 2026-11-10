// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { MetadataRoute } from "next";

import { siteUrl } from "./site-url";

/** The public calendar's pages, for search engines. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/month`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/day`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/events`, changeFrequency: "daily", priority: 0.7 },
  ];
}
