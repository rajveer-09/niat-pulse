// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The uptime report behind GET /api/health. Pure apart from the probe it is given, so it is
 * unit tested without a database. The report is public: it never carries error messages,
 * connection details, role names or anything about sign-in.
 */

/** A probe slower than this still works but marks the service "degraded". */
export const SLOW_MS = 1_000;
/** A probe that hasn't answered by now counts as down (the pool would otherwise wait 10 s). */
export const TIMEOUT_MS = 3_000;

export type CheckStatus = "ok" | "slow" | "down";
export type OverallStatus = "ok" | "degraded" | "down";

export type CheckResult = { status: CheckStatus; latencyMs: number };

export type HealthReport = {
  status: OverallStatus;
  checks: { database: CheckResult };
  version: string;
  region: string | null;
  uptimeSeconds: number;
  time: string;
};

/** Runs one probe with a timeout and times it. Never throws. */
export async function runCheck(
  probe: () => Promise<unknown>,
  { now = () => performance.now(), timeoutMs = TIMEOUT_MS, slowMs = SLOW_MS } = {},
): Promise<CheckResult> {
  const started = now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
  });
  try {
    await Promise.race([probe(), timeout]);
    const latencyMs = Math.round(now() - started);
    return { status: latencyMs > slowMs ? "slow" : "ok", latencyMs };
  } catch {
    return { status: "down", latencyMs: Math.round(now() - started) };
  } finally {
    clearTimeout(timer);
  }
}

/** Any check down → down; any slow → degraded; otherwise ok. */
export function overallStatus(checks: CheckResult[]): OverallStatus {
  if (checks.some((c) => c.status === "down")) return "down";
  if (checks.some((c) => c.status === "slow")) return "degraded";
  return "ok";
}

/** 503 only when the service can't serve requests, so monitors alert on "down", not "slow". */
export const httpStatus = (status: OverallStatus) => (status === "down" ? 503 : 200);

export function buildReport(input: {
  database: CheckResult;
  env: Record<string, string | undefined>;
  uptimeSeconds: number;
  time: Date;
}): HealthReport {
  const { database, env } = input;
  return {
    status: overallStatus([database]),
    checks: { database },
    version: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "local",
    region: env.VERCEL_REGION || null,
    uptimeSeconds: Math.floor(input.uptimeSeconds),
    time: input.time.toISOString(),
  };
}
