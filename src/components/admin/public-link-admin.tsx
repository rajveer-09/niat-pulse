// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import { Check, Copy, ExternalLink, RefreshCw } from "lucide-react";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { newPublicLink, setPublicView } from "@/server/actions/admin";

import { AdminHeading } from "./admin-frame";
import { Switch } from "./people-admin";

const noop = () => () => {};

/** §13.1 The public link: on or off, copy it, or replace it so the old one stops working. */
export function PublicLinkAdmin({
  enabled,
  token,
  signInPath,
}: {
  enabled: boolean;
  token: string | null;
  /** The team's private sign-in page (/s/<SIGNIN_PATH>), or "/signin" when none is set. */
  signInPath: string;
}) {
  const [copiedTeam, setCopiedTeam] = useState(false);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );
  const url = token ? `${origin}/c/${token}` : null;

  const toggle = (on: boolean) =>
    start(async () => {
      const r = await setPublicView(on);
      if (!r.ok) return void toast.error(r.error);
      toast.success(on ? "The public link works again" : "The public link is off");
    });

  const rotate = () => {
    if (
      !window.confirm(
        "Get a new link? The current link stops working straight away, for everyone who has it.",
      )
    )
      return;
    start(async () => {
      const r = await newPublicLink();
      if (!r.ok) return void toast.error(r.error);
      toast.success("New link ready. Share it again with the people who need it.");
    });
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.");
    }
  };

  const teamUrl = `${origin}${signInPath}`;
  const copyTeam = async () => {
    try {
      await navigator.clipboard.writeText(teamUrl);
      setCopiedTeam(true);
      setTimeout(() => setCopiedTeam(false), 1800);
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.");
    }
  };

  return (
    <>
      <AdminHeading eyebrow="Public link" title="The calendar anyone can open">
        Anyone with the link sees events, dates and statuses. Remarks, reasons and contact details
        never appear there.
      </AdminHeading>

      <div className="flex flex-col gap-4 rounded-[20px] border bg-surface p-4 sm:p-6">
        <Switch label="Public link is on" checked={enabled} onChange={(v) => toggle(v)} />

        <div className="flex flex-col gap-1.5">
          <span className="text-small font-semibold text-ink-2">The link</span>
          {url ? (
            <div className="flex flex-wrap items-center gap-2">
              <output
                aria-label="Public link"
                className={
                  "min-w-0 flex-1 basis-72 truncate rounded-xl border border-overlay/12 bg-overlay/[.04] px-3.5 py-3 font-mono text-small " +
                  (enabled ? "text-ink" : "text-ink-3 line-through")
                }
              >
                {url}
              </output>
              <button
                type="button"
                onClick={copy}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-overlay/12 px-4 font-semibold hover:bg-overlay/[.06]"
              >
                {copied ? (
                  <Check aria-hidden className="size-4 text-[#86EFAC]" />
                ) : (
                  <Copy aria-hidden className="size-4" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
              {enabled && (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-overlay/12 px-4 font-semibold text-ink no-underline hover:bg-overlay/[.06]"
                >
                  <ExternalLink aria-hidden className="size-4" /> Open
                </a>
              )}
            </div>
          ) : (
            <p className="text-ink-3">No link yet. Get one below.</p>
          )}
          {!enabled && (
            <p className="text-small text-ink-3">
              While it&apos;s off, the link shows a short &ldquo;not available&rdquo; page.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-overlay/[.06] pt-4">
          <p className="max-w-xl text-small text-ink-2">
            Shared it with the wrong person? A new link replaces this one; the old one stops working
            at once.
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={rotate}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[#F43F5E]/45 px-4 font-semibold text-[#BE123C] hover:bg-[#F43F5E]/10 disabled:opacity-60 dark:text-[#FDA4AF]"
          >
            <RefreshCw aria-hidden className="size-4" />{" "}
            {token ? "Get a new link" : "Create a link"}
          </button>
        </div>
      </div>

      {/* The team's private sign-in page: never linked from public pages */}
      <section
        aria-labelledby="team-link"
        className="border-hairline flex flex-col gap-3 rounded-[20px] border bg-surface p-4 sm:p-6 dark:border-overlay/[.07]"
      >
        <div className="flex flex-col gap-1">
          <h2 id="team-link" className="font-heading text-[1.0625rem] font-bold text-ink">
            Team sign-in link
          </h2>
          <p className="max-w-2xl text-small text-ink-2">
            The only way to reach sign-in: there&apos;s no Sign in button anywhere on the site.
            Share it with the team only. Even with the link, only people on the People list can get
            a code.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <output
            aria-label="Team sign-in link"
            className="min-w-0 flex-1 basis-72 truncate rounded-xl border border-overlay/12 bg-overlay/[.04] px-3.5 py-3 font-mono text-small text-ink"
          >
            {teamUrl}
          </output>
          <button
            type="button"
            onClick={copyTeam}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-overlay/12 px-4 font-semibold hover:bg-overlay/[.06]"
          >
            {copiedTeam ? (
              <Check aria-hidden className="size-4 text-status-green" />
            ) : (
              <Copy aria-hidden className="size-4" />
            )}
            {copiedTeam ? "Copied" : "Copy"}
          </button>
        </div>
        {signInPath === "/signin" ? (
          <p className="text-small text-status-amber-fg">
            No private link is set, so sign-in is at the plain /signin. Set SIGNIN_PATH on the
            server to hide it.
          </p>
        ) : (
          <p className="text-small text-ink-3">
            To retire this link, change SIGNIN_PATH on the server and redeploy.
          </p>
        )}
      </section>
    </>
  );
}
