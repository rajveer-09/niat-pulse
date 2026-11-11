// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { MotionProvider } from "@/components/motion";
import { Toaster } from "@/components/ui/toaster";
import { DEFAULT_THEME, THEME_BOOT } from "@/features/theme";

import "./globals.css";

// Two families: Satoshi (headlines, headings, numbers) and Inter (interface text).
// All self-hosted by next/font, so the CSP keeps font-src 'self'.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const satoshi = localFont({
  variable: "--font-satoshi",
  display: "swap",
  src: [
    { path: "./fonts/Satoshi-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Satoshi-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/Satoshi-900.woff2", weight: "900", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: { default: "NIAT Campuswise Calendar", template: "%s · NIAT Campuswise Calendar" },
  description: "Classes, exams, events and holidays at every NIAT campus, in one calendar.",
  publisher: "NxtWave",
  applicationName: "NIAT Campuswise Calendar",
  // Not listed by default; the public calendar's layout (app/(public)) opts in. The team app,
  // sign-in and the API also send an X-Robots-Tag header (next.config.ts).
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
  referrer: "strict-origin-when-cross-origin",
};

export const viewport: Viewport = {
  themeColor: "#0B0A0B", // dark is the default theme
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Dark by default; THEME_BOOT applies a saved light/dark choice before the first paint, so
    // the attribute can differ from the server's (hence suppressHydrationWarning on <html> only)
    <html
      lang="en-IN"
      data-theme={DEFAULT_THEME}
      suppressHydrationWarning
      className={`${inter.variable} ${satoshi.variable} h-full antialiased`}
    >
      <head>
        {/* Runs while the page is still being read, before anything is drawn, so a saved light
            theme never flashes dark (next/script ran it too late). A fixed string from
            features/theme.ts, never user text. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <MotionProvider>
          <NuqsAdapter>{children}</NuqsAdapter>
        </MotionProvider>
        <Toaster />
      </body>
    </html>
  );
}
