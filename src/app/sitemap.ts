// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { planningHorizon } from "@/domain/horizon";
import { getPublicCampuses, isPublicViewOn } from "@/server/queries/public";

import { siteUrl } from "./site-url";

/** The public calendar for search engines: the campus chooser and each campus's four pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = siteUrl();
  if (!(await isPublicViewOn())) return [];
  const campuses = await getPublicCampuses(planningHorizon(new Date()));
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    ...campuses.flatMap((u) => [
      { url: `${base}/${u.slug}`, changeFrequency: "hourly" as const, priority: 0.9 },
      { url: `${base}/${u.slug}/month`, changeFrequency: "daily" as const, priority: 0.7 },
      { url: `${base}/${u.slug}/day`, changeFrequency: "daily" as const, priority: 0.6 },
      { url: `${base}/${u.slug}/events`, changeFrequency: "daily" as const, priority: 0.6 },
    ]),
  ];
}
