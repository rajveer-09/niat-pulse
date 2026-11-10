// NIAT Pulse · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Pulse by NxtWave
"use client";

import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Plus,
  Search,
  Shuffle,
  Trash2,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";
import { useId, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PersonAvatar } from "@/components/avatar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  type Actor,
  ASSIGNABLE_ROLES,
  canChangePerson,
  type Role,
  ROLE_LABELS,
} from "@/domain/permissions";
import { cn } from "@/lib/utils";
import {
  deletePerson,
  type PersonInput,
  savePerson,
  setPersonActive,
  setPersonPassword,
} from "@/server/actions/admin";
import type { AdminPerson } from "@/server/queries/admin";

import { AdminHeading } from "./admin-frame";
import { ConfirmDialog } from "./confirm-dialog";

const ROLES = ASSIGNABLE_ROLES;
const ROLE_TONE: Record<Role, string> = {
  super_admin: "bg-ink text-canvas",
  admin: "bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FDA4AF]",
  ops_manager: "bg-[#F43F5E]/12 text-[#BE123C] dark:text-[#FDA4AF]",
  campus_contact: "bg-[#60A5FA]/15 text-[#1D4ED8] dark:text-[#93C5FD]",
  leadership: "bg-[#C084FC]/15 text-[#7E22CE] dark:text-[#D8B4FE]",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

const CHANGE_WORD: Record<string, string> = {
  "person.update": "edited",
  "person.deactivate": "deactivated",
  "person.reactivate": "reactivated",
  "person.super_admin": "set up as super admin",
  "person.password_set": "given a new password",
};

/**
 * A strong, easy-to-read password to hand over: 3 groups of 4 (no 0/O, 1/l/I), e.g. "k7Qm-x4Rt-9bWs".
 * Made in the browser; only its hash is stored.
 */
function generatePassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const pick = () => chars[crypto.getRandomValues(new Uint32Array(1))[0] % chars.length];
  const group = () => Array.from({ length: 4 }, pick).join("");
  const out = [group(), group(), group()].join("-");
  // Always letters and a digit, so it passes the rules
  return /\d/.test(out) ? out : out.slice(0, -1) + "7";
}

/** A password box with Generate and Copy, used when adding someone and when resetting. */
function PasswordField({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Couldn't copy. Select the password and copy it.");
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          id={id}
          className={cn(input, "font-mono")}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="new-password"
          spellCheck={false}
          placeholder="At least 10 characters"
        />
        <button
          type="button"
          onClick={copy}
          disabled={!value}
          aria-label="Copy password"
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-overlay/12 hover:bg-overlay/[.06] disabled:opacity-40"
        >
          {copied ? (
            <Check aria-hidden className="size-4 text-status-green" />
          ) : (
            <Copy aria-hidden className="size-4" />
          )}
        </button>
      </div>
      <button
        type="button"
        onClick={() => onChange(generatePassword())}
        className="inline-flex h-9 w-fit items-center gap-1.5 rounded-full border border-overlay/12 px-3.5 text-small font-semibold text-ink hover:bg-overlay/[.06]"
      >
        <Shuffle aria-hidden className="size-4" /> Generate a strong one
      </button>
    </div>
  );
}

/** "Edited by Asha, 9 Nov": capitalised when it starts the line. */
const changeLine = (action: string, name: string, at: string, start: boolean) => {
  const word = CHANGE_WORD[action] ?? "changed";
  return `${start ? word[0].toUpperCase() + word.slice(1) : word} by ${name}, ${when(at)}`;
};

type Pending = { kind: "deactivate" | "reactivate" | "delete"; person: AdminPerson } | null;
const input =
  "h-11 w-full rounded-xl border border-overlay/12 bg-overlay/[.04] px-3.5 text-ink outline-none placeholder:text-ink-3 focus:border-[#E11D48]/60";

const ago = (iso: string | null) => {
  if (!iso) return "never";
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};

function blank(): PersonInput {
  return {
    name: "",
    role: "campus_contact",
    email: "",
    whatsapp: "",
    canSignIn: true,
    receivesMessages: true,
    universityIds: [],
    password: "",
  };
}

export function PeopleAdmin({
  people,
  universities,
  me,
}: {
  people: AdminPerson[];
  universities: { id: string; name: string }[];
  me: Actor;
}) {
  const meId = me.id;
  const [confirm, setConfirm] = useState<Pending>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<PersonInput | null>(null);
  // Set or reset a password: the person, and the new password being typed
  const [pwFor, setPwFor] = useState<AdminPerson | null>(null);
  const [newPw, setNewPw] = useState("");
  const [pending, start] = useTransition();
  const uniName = useMemo(() => new Map(universities.map((u) => [u.id, u.name])), [universities]);
  const shown = people.filter((p) => {
    const n = q.trim().toLowerCase();
    return (
      !n ||
      p.name.toLowerCase().includes(n) ||
      (p.email ?? "").includes(n) ||
      p.universityIds.some((u) => (uniName.get(u) ?? "").toLowerCase().includes(n))
    );
  });

  const save = () =>
    editing &&
    start(async () => {
      const r = await savePerson(editing);
      if (!r.ok) return void toast.error(r.error);
      toast.success(editing.id ? "Saved" : `${editing.name} added`);
      setEditing(null);
    });

  const savePassword = () =>
    pwFor &&
    start(async () => {
      const r = await setPersonPassword(pwFor.id, newPw);
      if (!r.ok) return void toast.error(r.error);
      toast.success(`New password set for ${pwFor.name}. Share it with them privately.`);
      setPwFor(null);
      setNewPw("");
    });

  // Every deactivate, reactivate and delete is confirmed first
  const runConfirmed = () => {
    if (!confirm) return;
    const { kind, person: p } = confirm;
    start(async () => {
      const r =
        kind === "delete"
          ? await deletePerson(p.id)
          : await setPersonActive(p.id, kind === "reactivate");
      if (!r.ok) return void toast.error(r.error);
      const done = { delete: "deleted", reactivate: "reactivated", deactivate: "deactivated" }[
        kind
      ];
      toast.success(`${p.name} ${done}`);
      setConfirm(null);
    });
  };
  const allowed = (p: AdminPerson, change: "edit" | "deactivate" | "reactivate" | "delete") =>
    canChangePerson(me, p, change);

  return (
    <>
      <AdminHeading
        eyebrow="People"
        title="Who can sign in"
        action={
          <button
            type="button"
            onClick={() => setEditing(blank())}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#E11D48] px-5 font-bold text-white hover:bg-[#EF2D57]"
          >
            <Plus aria-hidden className="size-4.5" /> Add person
          </button>
        }
      >
        Roles decide what each person can see and change. Campus contacts only act on their own
        universities.
      </AdminHeading>

      <label className="flex h-12 items-center gap-2.5 rounded-full border border-overlay/12 bg-overlay/[.04] px-4">
        <Search aria-hidden className="size-4.5 text-ink-3" />
        <span className="sr-only">Search people</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, email or university"
          className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3"
        />
        <span className="text-small text-ink-3">{shown.length}</span>
      </label>

      <ul className="flex flex-col gap-2">
        {shown.map((p) => (
          <li
            key={p.id}
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[18px] border bg-surface px-4 py-3",
              !p.active && "opacity-55",
            )}
          >
            <PersonAvatar avatar={p.avatar} id={p.id} name="" className="size-10 text-[1.15rem]" />
            <span className="flex min-w-0 flex-1 basis-56 flex-col leading-snug">
              <b className="truncate font-semibold text-ink">
                {p.name}
                {p.id === meId && <span className="font-normal text-ink-3"> (you)</span>}
              </b>
              <span className="truncate text-small text-ink-3">
                {[p.email, p.whatsapp].filter(Boolean).join(" · ") || "No contact"}
              </span>
              {/* The record of who changed them (the audit log has every change) */}
              {(p.addedBy || (p.lastChange && p.lastChange.action !== "person.add")) && (
                <span className="truncate text-[0.75rem] text-ink-3">
                  {p.addedBy && (
                    <>
                      Added by {p.addedBy.name}, {when(p.addedBy.at)}
                    </>
                  )}
                  {p.addedBy && p.lastChange && p.lastChange.action !== "person.add" && " · "}
                  {p.lastChange &&
                    p.lastChange.action !== "person.add" &&
                    changeLine(p.lastChange.action, p.lastChange.name, p.lastChange.at, !p.addedBy)}
                </span>
              )}
            </span>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-small font-semibold",
                ROLE_TONE[p.role],
              )}
            >
              {ROLE_LABELS[p.role]}
            </span>
            <span className="min-w-0 basis-40 truncate text-small text-ink-2">
              {p.role !== "campus_contact"
                ? "All universities"
                : p.universityIds
                    .map((u) => uniName.get(u))
                    .filter(Boolean)
                    .join(", ") || "—"}
            </span>
            <span className="w-28 text-small text-ink-3">
              {!p.active
                ? "Deactivated"
                : !p.canSignIn
                  ? "Can't sign in"
                  : !p.hasPassword
                    ? "No password yet"
                    : p.lastActiveAt
                      ? `Active ${ago(p.lastActiveAt)}`
                      : "Not signed in yet"}
            </span>
            <span className="ml-auto flex flex-wrap gap-1.5">
              {p.role === "super_admin" ? (
                <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-overlay/[.06] px-3.5 text-small font-semibold text-ink-2">
                  <Lock aria-hidden className="size-3.5" /> Protected
                </span>
              ) : (
                <>
                  {p.active && allowed(p, "edit") && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          id: p.id,
                          name: p.name,
                          role: p.role,
                          email: p.email ?? "",
                          whatsapp: p.whatsapp ?? "",
                          canSignIn: p.canSignIn,
                          receivesMessages: p.receivesMessages,
                          universityIds: p.universityIds,
                        })
                      }
                      className="h-9 rounded-full border border-overlay/12 px-3.5 text-small font-semibold text-ink hover:bg-overlay/[.06]"
                    >
                      Edit
                    </button>
                  )}
                  {p.active && allowed(p, "edit") && (
                    <button
                      type="button"
                      onClick={() => {
                        setPwFor(p);
                        setNewPw("");
                      }}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-small font-semibold hover:bg-overlay/[.06]",
                        p.hasPassword
                          ? "border-overlay/12 text-ink-2 hover:text-ink"
                          : "border-status-amber/50 text-status-amber-fg",
                      )}
                    >
                      <KeyRound aria-hidden className="size-4" />
                      {p.hasPassword ? "Reset password" : "Set password"}
                    </button>
                  )}
                  {allowed(p, "deactivate") && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirm({ kind: "deactivate", person: p })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-overlay/12 px-3.5 text-small font-semibold text-ink-2 hover:bg-overlay/[.06] hover:text-ink"
                    >
                      <UserRoundX aria-hidden className="size-4" /> Deactivate
                    </button>
                  )}
                  {allowed(p, "reactivate") && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirm({ kind: "reactivate", person: p })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-overlay/12 px-3.5 text-small font-semibold text-ink hover:bg-overlay/[.06]"
                    >
                      <UserRoundCheck aria-hidden className="size-4" /> Reactivate
                    </button>
                  )}
                  {allowed(p, "delete") && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirm({ kind: "delete", person: p })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-status-red/40 px-3.5 text-small font-semibold text-status-red-fg hover:bg-status-red-bg"
                    >
                      <Trash2 aria-hidden className="size-4" /> Delete
                    </button>
                  )}
                </>
              )}
            </span>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={!!confirm}
        pending={pending}
        destructive={confirm?.kind === "delete"}
        title={
          confirm
            ? `${{ delete: "Delete", reactivate: "Reactivate", deactivate: "Deactivate" }[confirm.kind]} ${confirm.person.name}?`
            : ""
        }
        confirmLabel={
          confirm?.kind === "delete"
            ? "Delete for good"
            : confirm?.kind === "reactivate"
              ? "Reactivate"
              : "Deactivate"
        }
        onConfirm={runConfirmed}
        onCancel={() => setConfirm(null)}
      >
        {confirm?.kind === "delete"
          ? "They disappear from every list and can never sign in again. This can't be undone. Their past changes stay on the audit log."
          : confirm?.kind === "reactivate"
            ? "They come back on the list. Turn on “Can sign in” in Edit if they should sign in again."
            : "They are signed out everywhere at once and can't sign in until reactivated. Once deactivated, you can delete them."}
      </ConfirmDialog>

      {/* Set or reset a password: its own dialog, since it holds a password box */}
      <Dialog open={!!pwFor} onOpenChange={(o) => !o && setPwFor(null)}>
        <DialogContent className="sm:max-w-md">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              savePassword();
            }}
          >
            <DialogHeader>
              <DialogTitle className="font-heading text-[1.25rem] font-black tracking-[-0.02em]">
                {pwFor
                  ? `${pwFor.hasPassword ? "Reset" : "Set"} the password for ${pwFor.name}`
                  : ""}
              </DialogTitle>
              <DialogDescription className="text-ink-2">
                Share it with them privately; they can change it later from their account menu.
                {pwFor?.hasPassword && " Their old password stops working and they're signed out."}
              </DialogDescription>
            </DialogHeader>
            <label htmlFor="new-password" className="sr-only">
              New password
            </label>
            <PasswordField id="new-password" value={newPw} onChange={setNewPw} />
            <DialogFooter className="gap-2">
              <button
                type="button"
                onClick={() => setPwFor(null)}
                className="h-11 rounded-full border border-overlay/15 px-5 font-semibold text-ink hover:bg-overlay/[.05]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending || !newPw}
                className="h-11 rounded-full bg-[#E11D48] px-5 font-bold text-white hover:bg-[#EF2D57] disabled:opacity-60"
              >
                {pending ? "Saving…" : "Save password"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent
          side="right"
          className="w-full gap-0 overflow-y-auto bg-surface p-0 data-[side=right]:sm:max-w-[460px]"
        >
          {editing && (
            <form
              className="flex flex-col gap-4 p-6"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <SheetTitle className="font-display text-[1.5rem] font-black tracking-[-0.02em]">
                {editing.id ? `Edit ${editing.name}` : "Add a person"}
              </SheetTitle>
              <SheetDescription className="-mt-2 text-ink-2">
                They sign in with their email and the password you set here.
              </SheetDescription>
              <Field label="Name">
                <input
                  className={input}
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  required
                />
              </Field>
              <Field group label="Role">
                <div role="radiogroup" aria-label="Role" className="grid grid-cols-2 gap-2">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={editing.role === r}
                      onClick={() => setEditing({ ...editing, role: r })}
                      className={cn(
                        "h-11 rounded-xl border text-small font-semibold",
                        editing.role === r
                          ? "border-[#E11D48] bg-[#E11D48]/12 text-ink"
                          : "border-overlay/12 text-ink-2",
                      )}
                    >
                      {ROLE_LABELS[r]}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Email">
                <input
                  className={input}
                  type="email"
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  placeholder="name@nxtwave.co.in"
                />
              </Field>
              <Field label="WhatsApp number">
                <input
                  className={input}
                  inputMode="tel"
                  value={editing.whatsapp}
                  onChange={(e) => setEditing({ ...editing, whatsapp: e.target.value })}
                  placeholder="98765 43210"
                />
              </Field>
              {!editing.id && editing.canSignIn && (
                <Field label="Password">
                  <PasswordField
                    value={editing.password ?? ""}
                    onChange={(v) => setEditing({ ...editing, password: v })}
                  />
                </Field>
              )}
              {editing.role === "campus_contact" && (
                <Field group label="Universities they cover">
                  <div className="flex max-h-52 flex-col gap-1 overflow-y-auto rounded-xl border border-overlay/12 p-2">
                    {universities.map((u) => {
                      const on = editing.universityIds.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-overlay/[.04]"
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() =>
                              setEditing({
                                ...editing,
                                universityIds: on
                                  ? editing.universityIds.filter((x) => x !== u.id)
                                  : [...editing.universityIds, u.id],
                              })
                            }
                            className="size-4 accent-[#E11D48]"
                          />
                          {u.name}
                        </label>
                      );
                    })}
                  </div>
                </Field>
              )}
              <Switch
                label="Can sign in"
                checked={editing.canSignIn}
                onChange={(v) => setEditing({ ...editing, canSignIn: v })}
              />
              <Switch
                label="Receives messages"
                checked={editing.receivesMessages}
                onChange={(v) => setEditing({ ...editing, receivesMessages: v })}
              />
              <div className="mt-2 flex gap-2">
                <button
                  type="submit"
                  disabled={pending}
                  className="h-12 flex-1 rounded-full bg-[#E11D48] font-bold text-white hover:bg-[#EF2D57] disabled:opacity-60"
                >
                  {pending ? "Saving…" : editing.id ? "Save changes" : "Add person"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-12 rounded-full border border-overlay/15 px-5 font-semibold text-ink"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

/**
 * A labelled form field. One input: a real <label> around it. Several controls (`group`): a
 * group named by the label, so screen readers announce it once for the set.
 */
export function Field({
  label,
  group = false,
  children,
}: {
  label: string;
  group?: boolean;
  children: React.ReactNode;
}) {
  const id = useId();
  const text = (
    <span id={id} className="text-small font-semibold text-ink-2">
      {label}
    </span>
  );
  return group ? (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      {text}
      {children}
    </div>
  ) : (
    <label className="flex flex-col gap-1.5">
      {text}
      {children}
    </label>
  );
}

export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-3 rounded-xl border border-overlay/12 px-4 py-3 text-left"
    >
      <span className="font-semibold text-ink">{label}</span>
      <span
        className={cn(
          "relative h-6 w-11 rounded-full transition-colors",
          checked ? "bg-[#22C55E]" : "bg-overlay/15",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-5 rounded-full bg-white transition-transform",
            checked ? "translate-x-5.5" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}
