// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The team sign-in page lives at a private link, /s/<SIGNIN_PATH>, so
 * visitors never come across it; plain /signin then shows "not found". Without SIGNIN_PATH (a
 * fresh checkout) it stays at /signin. No "server-only": the proxy and the scripts use it too.
 */
/** A word or random string: at least 6 letters, digits, "-" or "_" (e.g. "nxtadmin"). */
const RULE = /^[A-Za-z0-9_-]{6,}$/;

export function signInSecret(): string | null {
  const s = process.env.SIGNIN_PATH;
  return s && RULE.test(s) ? s : null;
}

/** SIGNIN_PATH is set but breaks the rule: sign-in is closed everywhere until it's fixed. */
export function signInMisconfigured(): boolean {
  const s = process.env.SIGNIN_PATH;
  return !!s && !RULE.test(s);
}

export function signInPath(): string {
  const s = signInSecret();
  return s ? `/s/${s}` : "/signin";
}
