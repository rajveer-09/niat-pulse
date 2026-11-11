// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * What a person types to sign in: an email address or a WhatsApp number (§13.2).
 * Indian numbers may be typed without the country code; +91 is assumed for 10-digit numbers.
 */

export type Identifier = { kind: "email"; value: string } | { kind: "whatsapp"; value: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseIdentifier(input: string): Identifier | null {
  const raw = input.trim();
  if (!raw) return null;
  if (raw.includes("@")) {
    const email = raw.toLowerCase();
    return EMAIL_RE.test(email) && email.length <= 254 ? { kind: "email", value: email } : null;
  }
  const digits = raw.replace(/[\s\-().]/g, "");
  let e164: string;
  if (/^\+[1-9]\d{7,14}$/.test(digits)) e164 = digits;
  else if (/^0?[6-9]\d{9}$/.test(digits)) e164 = `+91${digits.slice(-10)}`;
  else if (/^91[6-9]\d{9}$/.test(digits)) e164 = `+${digits}`;
  else return null;
  return { kind: "whatsapp", value: e164 };
}

/** "a•••@college.edu" / "+91 ••••• ••210": shows where the code went without revealing it fully. */
export function maskIdentifier(id: Identifier): string {
  if (id.kind === "email") {
    const [user, domain] = id.value.split("@");
    return `${user[0]}•••@${domain}`;
  }
  return `${id.value.slice(0, 3)} ••••• ••${id.value.slice(-3)}`;
}

/**
 * Only same-site relative paths are allowed after sign-in (no open redirect to another site).
 * Defaults to the signed-in Today's snapshot.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return "/app";
  try {
    const u = new URL(next, "http://x");
    if (u.host !== "x") return "/app";
    return u.pathname.startsWith("/app") ? `${u.pathname}${u.search}` : "/app";
  } catch {
    return "/app";
  }
}
