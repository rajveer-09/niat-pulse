// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useConfirm } from "./confirm-dialog";
import { Check, Copy, Eye } from "lucide-react";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { studentViewHref } from "@/features/calendar/campus-link";
import { setPublicView } from "@/server/actions/admin";

import { AdminHeading } from "./admin-frame";
import { Switch } from "./people-admin";

const noop = () => () => {};

/**
 * The public calendar: everyone opens it at the site's own address (no special link). Admins can
 * switch it off, and copy the team's private sign-in link.
 */
export function PublicLinkAdmin({
  enabled,
  signInPath,
}: {
  enabled: boolean;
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
  const url = origin ? `${origin}/` : "";

  const [confirmUi, ask] = useConfirm();
  const toggle = (on: boolean) =>
    start(async () => {
      const r = await setPublicView(on);
      if (!r.ok) return void toast.error(r.error);
      toast.success(on ? "The public calendar is open again" : "The public calendar is off");
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy. Select the address and copy it.");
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
      <AdminHeading eyebrow="Public calendar" title="The calendar anyone can open">
        Everyone sees events, dates and statuses at the site&apos;s own address. Remarks, reasons,
        contact details and heads-up notes never appear there.
      </AdminHeading>

      <div
        className={
          "flex flex-col gap-4 rounded-[20px] border bg-surface p-4 sm:p-6" +
          (pending ? " opacity-70" : "")
        }
      >
        <Switch
          label="Public calendar is on"
          checked={enabled}
          onChange={(v) =>
            ask({
              title: v ? "Open the public calendar?" : "Switch the public calendar off?",
              body: v
                ? "Anyone with the site address can choose a campus and see its calendar again."
                : "Everyone outside the team sees “This calendar isn't public right now” until it's switched on again.",
              confirmLabel: v ? "Open it" : "Switch it off",
              destructive: !v,
              run: () => toggle(v),
            })
          }
        />
        {confirmUi}

        <div className="flex flex-col gap-1.5">
          <span className="text-small font-semibold text-ink-2">The address to share</span>
          <div className="flex flex-wrap items-center gap-2">
            <output
              aria-label="Public calendar address"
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
                <Check aria-hidden className="size-4 text-status-green" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
            {enabled && (
              // Signed in, "/" would open the team app, so the chooser is asked for
              <a
                href={studentViewHref(null)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-overlay/12 px-4 font-semibold text-ink no-underline hover:bg-overlay/[.06]"
              >
                <Eye aria-hidden className="size-4" /> Student view
              </a>
            )}
          </div>
          {!enabled && (
            <p className="text-small text-ink-3">
              While it&apos;s off, the site shows a short &ldquo;not available&rdquo; page to
              everyone who isn&apos;t signed in.
            </p>
          )}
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
            To change this link, set a new SIGNIN_PATH on the server (a word of 6 or more letters,
            digits, - or _) and redeploy.
          </p>
        )}
      </section>
    </>
  );
}
