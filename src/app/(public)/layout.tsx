// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata } from "next";

// The public pages may be listed by search engines; the team app and sign-in never are
export const metadata: Metadata = {
  title: {
    default: "NIAT Campuswise Calendar",
    template: "%s · NIAT Campuswise Calendar",
  },
  description:
    "Classes, exams, events and holidays at your NIAT campus: today, day by day and month by month.",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
  openGraph: {
    title: "NIAT Campuswise Calendar",
    description: "Your NIAT campus's calendar: classes, exams, events and holidays.",
    siteName: "NIAT Campuswise Calendar",
    type: "website",
  },
};

/**
 * The public calendar (client, 11 Nov 2026): the site root is the campus chooser, and each campus
 * has its own pages at /<campus>, /<campus>/day, /<campus>/month and /<campus>/events. There is
 * no all-campus view for the public. Switching the public calendar off in Admin closes these too.
 */
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return children;
}
