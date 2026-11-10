// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { startTransition, useActionState, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

import { signInAction, type SignInState } from "./actions";

const RESEND_AFTER = 45;

function Countdown({ sentAt, onDone }: { sentAt: number; onDone: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, RESEND_AFTER - Math.floor((now - sentAt) / 1000));
  useEffect(() => {
    if (left === 0) onDone();
  }, [left, onDone]);
  return <>Resend in 0:{String(left).padStart(2, "0")}</>;
}

export function SignInForm({ next, signedOut }: { next: string; signedOut: boolean }) {
  const [current, act, pending] = useActionState(signInAction, { step: "identify" } as SignInState);
  const [canResend, setCanResend] = useState(false);
  // "Use a password instead" (accounts that have one); an error from that path keeps it open
  const [usePassword, setUsePassword] = useState(false);
  const passwordMode = usePassword || (current.step === "identify" && !!current.password);

  if (current.step === "identify") {
    return (
      <form action={act} className="flex w-full flex-col gap-3">
        <input type="hidden" name="intent" value={passwordMode ? "password" : "request"} />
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
          // Email keyboard on phones; the server explains a wrong entry (a browser popup would not)
          inputMode="email"
          required
          autoFocus
          autoComplete="username"
          defaultValue={current.identifier}
          placeholder="you@nxtwave.co.in"
          aria-invalid={!!current.error}
          aria-describedby={current.error ? "identify-error" : undefined}
          className="h-12 w-full rounded-lg border bg-surface px-3 text-body shadow-rest"
        />
        {passwordMode && (
          <>
            <label htmlFor="password" className="text-left font-medium">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="h-12 w-full rounded-lg border bg-surface px-3 text-body shadow-rest"
            />
          </>
        )}
        {current.error && (
          <p id="identify-error" role="alert" className="text-left text-small text-status-red-fg">
            {current.error}
          </p>
        )}
        <Button
          type="submit"
          variant="brand"
          size="lg"
          className="h-12 text-body"
          disabled={pending}
        >
          {passwordMode
            ? pending
              ? "Signing in…"
              : "Sign in"
            : pending
              ? "Sending…"
              : "Send me a code"}
        </Button>
        <button
          type="button"
          onClick={() => setUsePassword(!passwordMode)}
          className="text-small font-medium text-ink-2 underline underline-offset-4 hover:text-ink"
        >
          {passwordMode ? "Send me a code instead" : "Use a password instead"}
        </button>
      </form>
    );
  }

  return (
    <form action={act} className="flex w-full flex-col gap-3">
      <input type="hidden" name="intent" value="verify" />
      <input type="hidden" name="next" value={next} />
      <p role="status" className="rounded-lg bg-surface-2 px-3 py-2 text-ink-2">
        If you&apos;re on the list, a code is on its way to{" "}
        <span className="font-medium text-ink">{current.masked}</span>.
      </p>
      <label htmlFor="code" className="text-left font-medium">
        Enter the 6-digit code
      </label>
      <input
        id="code"
        name="code"
        required
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        placeholder="••••••"
        aria-invalid={!!current.error}
        aria-describedby={current.error ? "code-error" : undefined}
        className="h-14 w-full rounded-lg border bg-surface px-3 text-center font-mono text-[1.5rem] tracking-[0.6em] shadow-rest"
      />
      {current.error && (
        <p id="code-error" role="alert" className="text-left text-small text-status-red-fg">
          {current.error}
        </p>
      )}
      <Button type="submit" variant="brand" size="lg" className="h-12 text-body" disabled={pending}>
        {pending ? "Checking…" : "Sign in"}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-small text-ink-2">
        <span>
          Didn&apos;t get it?{" "}
          {canResend ? (
            <button
              type="button"
              className="font-medium text-ink underline underline-offset-4"
              onClick={() => {
                const fd = new FormData();
                fd.set("intent", "request");
                fd.set("identifier", current.identifier);
                setCanResend(false);
                startTransition(() => act(fd));
              }}
            >
              Send a new code
            </button>
          ) : (
            <Countdown
              key={current.sentAt}
              sentAt={current.sentAt}
              onDone={() => setCanResend(true)}
            />
          )}
        </span>
        <a
          href={`/signin?next=${encodeURIComponent(next)}`}
          className="underline underline-offset-4"
        >
          Use a different email
        </a>
      </div>
    </form>
  );
}
