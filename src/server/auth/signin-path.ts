// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
/**
 * The team sign-in page lives at a private link, /s/<SIGNIN_PATH>, so
 * visitors never come across it; plain /signin then shows "not found". Without SIGNIN_PATH (a
 * fresh checkout) it stays at /signin. No "server-only": the proxy and the scripts use it too.
 */
export function signInSecret(): string | null {
  const s = process.env.SIGNIN_PATH;
  return s && /^[A-Za-z0-9_-]{16,}$/.test(s) ? s : null;
}

export function signInPath(): string {
  const s = signInSecret();
  return s ? `/s/${s}` : "/signin";
}
