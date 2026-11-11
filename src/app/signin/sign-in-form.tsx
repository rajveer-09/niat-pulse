// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { signInAction, type SignInState } from "./actions";

const field = "h-12 w-full rounded-lg border bg-surface px-3 text-body shadow-rest";

/** Email and password. Forgotten passwords are reset by an admin (Admin › People). */
export function SignInForm({ next, signedOut }: { next: string; signedOut: boolean }) {
  const [current, act, pending] = useActionState(signInAction, {} as SignInState);
  return (
    <form action={act} className="flex w-full flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      {signedOut && (
        <p className="rounded-lg bg-status-green-bg px-3 py-2 text-small text-status-green-fg">
          You&apos;ve signed out.
        </p>
      )}
      <label htmlFor="identifier" className="text-left font-medium">
        Email address
      </label>
      <input
        id="identifier"
        name="identifier"
        inputMode="email"
        required
        autoFocus
        autoComplete="username"
        defaultValue={current.identifier}
        placeholder="you@nxtwave.co.in"
        aria-invalid={!!current.error}
        aria-describedby={current.error ? "signin-error" : undefined}
        className={field}
      />
      <label htmlFor="password" className="text-left font-medium">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        aria-invalid={!!current.error}
        aria-describedby={current.error ? "signin-error" : undefined}
        className={field}
      />
      {current.error && (
        <p id="signin-error" role="alert" className="text-left text-small text-status-red-fg">
          {current.error}
        </p>
      )}
      <Button type="submit" variant="brand" size="lg" className="h-12 text-body" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-small text-ink-3">
        Forgot your password? Ask an admin to reset it.
      </p>
    </form>
  );
}
