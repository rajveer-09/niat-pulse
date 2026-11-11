// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { History } from "lucide-react";
import Link from "next/link";

import type { AuditRow } from "@/server/queries/admin";

import { AdminHeading } from "./admin-frame";

/** Plain words for each audit action; unknown ones show as stored. */
export const AUDIT_LABELS: Record<string, string> = {
  "event.create": "Added an event",
  "event.update": "Edited an event",
  "event.delete": "Removed an event",
  "event.restore": "Restored an event",
  "event.reschedule": "Rescheduled an event",
  "event.mark_done": "Marked an event as done",
  "event.didnt_happen": "Marked an event as didn't happen",
  "event.undo_status": "Undid a status",
  "event.close": "Closed an event",
  "event.reopen": "Reopened an event",
  "remark.add": "Added a remark",
  "remark.edit": "Edited a remark",
  "note.edit": "Edited a heads-up note",
  "note.add_dates": "Added dates to a heads-up note",
  "note.archive": "Took a heads-up note off the list",
  "import.apply": "Imported a sheet",
  "import.undo": "Undid an import",
  "universities.add_from_import": "Added universities from a sheet",
  "university.update": "Edited a university",
  "university.alias_add": "Added a spelling",
  "university.alias_remove": "Removed a spelling",
  "batch.on": "Switched a batch on",
  "batch.off": "Switched a batch off",
  "keyword.add": "Added a category word",
  "keyword.remove": "Removed a category word",
  "person.add": "Added a person",
  "person.update": "Edited a person",
  "person.deactivate": "Deactivated a person",
  "person.reactivate": "Reactivated a person",
  "person.delete": "Deleted a person",
  "person.password_change": "Changed their password",
  "person.password_set": "Set a person's password",
  "person.super_admin": "Set up the super admin",
  "setting.sundays_off_on": "Made every Sunday a holiday",
  "setting.sundays_off_off": "Made Sundays ordinary days again",
  "public_link.on": "Turned the public link on",
  "public_link.off": "Turned the public link off",
  "public_link.rotate": "Replaced the public link",
  "auth.sign_in": "Signed in",
  "auth.sign_out": "Signed out",
  "auth.sign_out_everywhere": "Signed out on all devices",
  "auth.locked": "Was locked out after wrong codes",
  "export.excel": "Downloaded an Excel export",
  "seed.reference": "Loaded the reference data",
  "seed.demo": "Loaded the demo data",
  "seed.demo_reset": "Cleared the demo data",
};

/** What the change was made to: the stored names that read well, never raw ids. */
const OBJECT_LABELS: Record<string, string> = {
  event: "Event",
  remark: "Remark",
  note: "Heads-up note",
  person: "Person",
  university: "University",
  university_alias: "Spelling",
  university_batch: "Batch",
  keyword: "Category word",
  setting: "Setting",
  import: "Import",
  session: "Session",
};
const UUID_LIKE = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;
const object = (type: string, id: string | null) => {
  const label = OBJECT_LABELS[type] ?? type.replaceAll("_", " ");
  return id && !UUID_LIKE.test(id) && type !== "setting" ? `${label} · ${id}` : label;
};

export const auditLabel = (action: string) => AUDIT_LABELS[action] ?? action;

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

const select =
  "h-11 min-w-0 flex-1 basis-48 rounded-xl border border-overlay/12 bg-surface px-3 text-ink outline-none focus:border-[#E11D48]/60";

/** §12 Audit log: every change, who made it and when. Filters are a plain GET form. */
export function AuditLog({
  rows,
  actions,
  people,
  action,
  personId,
  signIns,
  limit,
}: {
  rows: AuditRow[];
  actions: string[];
  people: { id: string; name: string }[];
  action?: string;
  personId?: string;
  signIns: boolean;
  limit: number;
}) {
  const filtered = !!(action || personId || signIns);
  return (
    <>
      <AdminHeading eyebrow="Audit log" title="Every change, on the record">
        Who changed what, and when. Entries can&apos;t be edited or removed.
      </AdminHeading>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <label className="contents">
          <span className="sr-only">Change</span>
          <select name="action" defaultValue={action ?? ""} className={select}>
            <option value="">Every kind of change</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {auditLabel(a)}
              </option>
            ))}
          </select>
        </label>
        <label className="contents">
          <span className="sr-only">Person</span>
          <select name="person" defaultValue={personId ?? ""} className={select}>
            <option value="">Everyone</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex h-11 items-center gap-2 px-1 text-ink-2">
          <input
            type="checkbox"
            name="signins"
            value="1"
            defaultChecked={signIns}
            className="size-4 accent-[#E11D48]"
          />
          Include sign-ins
        </label>
        <button
          type="submit"
          className="h-11 rounded-full border border-overlay/12 px-5 font-semibold hover:bg-overlay/[.06]"
        >
          Show
        </button>
        {filtered && (
          <Link href="/app/admin/audit" className="px-2 font-semibold text-ink-2 hover:text-ink">
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[20px] border bg-surface px-6 py-12 text-center">
          <History aria-hidden className="size-6 text-ink-3" />
          <p className="text-ink-2">{filtered ? "Nothing matches." : "No changes yet."}</p>
        </div>
      ) : (
        <ol className="flex flex-col overflow-hidden rounded-[20px] border bg-surface">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 border-b border-overlay/[.05] px-4 py-3 last:border-b-0"
            >
              <time dateTime={r.at} className="w-32 shrink-0 text-small text-ink-3 tabular-nums">
                {when(r.at)}
              </time>
              <span className="min-w-0 flex-1 basis-60">
                <b className="font-semibold text-ink">{r.person ?? "A script"}</b>{" "}
                <span className="text-ink-2">
                  {auditLabel(r.action).replace(/^./, (c) => c.toLowerCase())}
                </span>
              </span>
              <span className="truncate text-small text-ink-3">
                {object(r.objectType, r.objectId)}
              </span>
            </li>
          ))}
        </ol>
      )}
      {rows.length >= limit && (
        <p className="text-small text-ink-3">
          Showing the latest {limit}. Filter by change or person to see older ones.
        </p>
      )}
    </>
  );
}
