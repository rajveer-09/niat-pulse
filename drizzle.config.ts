// NIAT Pulse · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import "./scripts/load-env";

import { defineConfig } from "drizzle-kit";

// Migrations use Neon's direct (unpooled) connection; PgBouncer's transaction mode doesn't suit DDL.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema/index.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
