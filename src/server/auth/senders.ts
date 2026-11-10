// NIAT Pulse · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import "server-only";

import { serverEnv } from "@/env";

import type { Identifier } from "./identifier";

/**
 * Delivering sign-in codes. Email goes through Resend when RESEND_API_KEY is set. Without it, in
 * development the code is printed to the dev server console. WhatsApp arrives in Phase 5, once the
 * client gives a WhatsApp Business number and Meta approves an authentication template.
 */
export async function sendSignInCode(to: Identifier, code: string, name: string): Promise<void> {
  const env = serverEnv();
  const isDev = env.NODE_ENV !== "production";

  if (to.kind === "email" && env.RESEND_API_KEY && env.EMAIL_FROM) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [to.value],
        subject: `${code} is your NIAT Pulse code`,
        text: `Hello ${name},\n\nYour sign-in code is ${code}. It works for 10 minutes.\n\nIf you didn't ask for it, you can ignore this email.`,
      }),
    });
    if (!res.ok) throw new Error(`Email provider refused the message (${res.status})`);
    return;
  }

  if (isDev) {
    console.info(
      `\n[sign-in code] ${to.kind} ${to.value} → ${code}  (dev only: no ${to.kind} provider configured)\n`,
    );
    return;
  }
  throw new Error(`No ${to.kind} provider configured; sign-in code not sent`);
}
