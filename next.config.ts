// NIAT Pulse · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Content-Security-Policy (spec §13.4).
 *
 * Static header, no nonces: nonce-based CSP forces every page to render dynamically and is
 * incompatible with Cache Components' prerendered shells (see Next's CSP guide). So inline
 * scripts are allowed for Next's own bootstrapping. The real XSS defence is that every remark,
 * note and title is rendered as escaped plain text (React default; never use
 * dangerouslySetInnerHTML). Revisit in Phase 8: experimental SRI or nonces.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  // Isolation: other sites can't hold a handle to our window or embed our files
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Dev only: let phones and laptops on the same Wi-Fi open the dev server by this machine's address
  allowedDevOrigins: ["10.10.53.118", "192.168.0.106"],
  experimental: {
    // The import screen uploads sheets of up to 5 MB (§13.4); actions default to 1 MB.
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      // Only the public calendar may appear in search results
      ...["/app/:path*", "/s/:path*", "/signin", "/api/:path*"].map((source) => ({
        source,
        headers: noindex,
      })),
    ];
  },
};

export default nextConfig;
