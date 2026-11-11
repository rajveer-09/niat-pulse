// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useActionState } from "react";

import { changePasswordAction, type PasswordState } from "./actions";

const MIN_LENGTH = 10; // matches MIN_PASSWORD_LENGTH in server/auth/password-hash.ts (checked again there)
const input =
  "h-12 w-full rounded-xl border border-overlay/12 bg-overlay/[.04] px-3.5 text-ink outline-none focus:border-[#E11D48]/60";

export function PasswordForm() {
  const [state, act, pending] = useActionState(changePasswordAction, {} as PasswordState);
  return (
    <form action={act} className="flex flex-col gap-4">
      {state.ok && (
        <p role="status" className="rounded-xl bg-status-green-bg px-4 py-3 text-status-green-fg">
          Password changed. Use the new one next time you sign in.
        </p>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="text-small font-semibold text-ink-2">Current password</span>
        <input
          name="current"
          type="password"
          required
          autoComplete="current-password"
          className={input}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-small font-semibold text-ink-2">New password</span>
        <input
          name="next"
          type="password"
          required
          minLength={MIN_LENGTH}
          autoComplete="new-password"
          className={input}
        />
        <span className="text-small text-ink-3">
          At least {MIN_LENGTH} characters, mixing letters with numbers or symbols.
        </span>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-small font-semibold text-ink-2">New password again</span>
        <input
          name="confirm"
          type="password"
          required
          autoComplete="new-password"
          className={input}
        />
      </label>
      {state.error && (
        <p role="alert" className="text-small text-status-red-fg">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-full bg-[#E11D48] font-bold text-white hover:bg-[#EF2D57] disabled:opacity-60"
      >
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
