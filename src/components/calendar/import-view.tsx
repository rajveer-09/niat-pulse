// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { useConfirm } from "@/components/admin/confirm-dialog";
import {
  CircleAlert,
  Download,
  Eye,
  FileSpreadsheet,
  History,
  RotateCcw,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CATEGORY_LABELS } from "@/domain/types";
import {
  type ImportHistoryItem,
  type ImportPreview,
  NEW_UNIVERSITY,
  type PreviewChange,
  type PreviewEvent,
} from "@/features/import/types";
import { cn } from "@/lib/utils";
import { previewImport, runImport, undoImport } from "@/server/actions/import";

import { AdminHeading } from "@/components/admin/admin-frame";
import { CompactBanner, PageTop } from "./page-banner";
import { CATEGORY_BG } from "./primitives";

const FIELD_LABEL: Record<string, string> = {
  title: "title",
  category: "category",
  isExternal: "external tag",
  startDate: "start date",
  endDate: "end date",
  datePrecision: "date detail",
};

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const card = "rounded-[20px] border bg-surface shadow-rest";

/**
 * §12 "Import & data": upload a sheet, see exactly what it would change, match names the app
 * doesn't know, then import. Every import can be undone.
 */
export function ImportView({
  history,
  inAdmin = false,
}: {
  history: ImportHistoryItem[];
  /** Inside the admin panel: its own heading instead of the page banner. */
  inAdmin?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [batch, setBatch] = useState("");
  const [map, setMap] = useState<Record<string, string>>({});
  const [includeConflicts, setIncludeConflicts] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  // The check opens as a pop-up once the sheet is read (user, 11 Nov 2026)
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, start] = useTransition();
  const [working, setWorking] = useState<"preview" | "import" | "undo" | null>(null);

  const form = (f: File, next: { map?: Record<string, string>; conflicts?: boolean } = {}) => {
    const data = new FormData();
    data.set("file", f);
    data.set("batch", batch);
    data.set("map", JSON.stringify(next.map ?? map));
    data.set("includeConflicts", (next.conflicts ?? includeConflicts) ? "1" : "0");
    return data;
  };

  const check = (f: File, next: { map?: Record<string, string>; conflicts?: boolean } = {}) =>
    start(async () => {
      setWorking("preview");
      setError(null);
      const r = await previewImport(form(f, next));
      setWorking(null);
      if (!r.ok) {
        setPreview(null);
        setError(r.error);
        return;
      }
      setPreview(r.preview);
      setPreviewOpen(true);
    });

  const choose = (f: File | null) => {
    setFile(f);
    setPreview(null);
    setError(null);
    setMap({});
    setIncludeConflicts(false);
    if (f) check(f, { map: {}, conflicts: false });
  };

  const apply = () => {
    if (!file) return;
    start(async () => {
      setWorking("import");
      const r = await runImport(form(file));
      setWorking(null);
      if (!r.ok) return void toast.error(r.error);
      toast.success(
        `Imported: ${r.added} added · ${r.updated} updated${r.batches > 1 ? ` across ${r.batches} batches` : ""}`,
      );
      choose(null);
      if (inputRef.current) inputRef.current.value = "";
    });
  };

  const [confirmUi, ask] = useConfirm();
  const undo = (force = false) =>
    start(async () => {
      setWorking("undo");
      const r = await undoImport(force);
      setWorking(null);
      if (!r.ok) return void toast.error(r.error);
      if ("blocked" in r) {
        ask({
          title: "Undo it anyway?",
          body: r.blocked,
          confirmLabel: "Undo anyway",
          destructive: true,
          run: () => undo(true),
        });
        return;
      }
      toast.success(`Undid the import of ${r.fileName}`);
    });

  const t = preview?.totals;
  const willChange = t ? t.added + t.updated : 0;
  const lastUndoable = history.find((h) => !h.undone)?.id;

  return (
    <div className="flex flex-col gap-6">
      {confirmUi}
      {inAdmin ? (
        <AdminHeading eyebrow="Import and data" title="Import from Excel">
          See every change before it happens, and undo any import.
        </AdminHeading>
      ) : (
        <PageTop
          filters={false}
          banner={
            <CompactBanner
              eyebrow="Import and data"
              title="Import from Excel"
              right={<span>See every change before it happens · undo any time</span>}
            />
          }
        />
      )}

      {/* Step 1: the file */}
      <section className={cn(card, "p-5 sm:p-6")} aria-labelledby="import-file">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="import-file" className="font-heading text-section font-black">
            1. Choose the sheet
          </h2>
          {/* A ready-to-fill sheet in the layout the importer reads (user, 11 Nov 2026) */}
          <Button
            variant="outline"
            size="lg"
            nativeButton={false}
            render={<a href="/app/import/sample" download />}
          >
            <Download aria-hidden /> Download sample sheet
          </Button>
        </div>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files[0];
            if (f) choose(f);
          }}
          className={cn(
            "mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors",
            dragging ? "border-crimson bg-crimson/5" : "hover:border-crimson/50 hover:bg-surface-2",
          )}
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-crimson/10 text-crimson dark:bg-gold/15 dark:text-gold">
            <Upload aria-hidden className="size-6" />
          </span>
          <span className="font-semibold">
            Drop an Excel file here, or{" "}
            <span className="text-crimson underline dark:text-gold">browse</span>
          </span>
          <span className="text-small text-ink-2">.xlsx or .csv, up to 5 MB</span>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv"
            className="sr-only"
            aria-label="Excel file to import"
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
          />
        </label>

        {file && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
            <FileSpreadsheet aria-hidden className="size-5 shrink-0 text-status-green-fg" />
            <span className="min-w-0 flex-1 truncate font-semibold">{file.name}</span>
            <span className="text-small text-ink-2">{formatSize(file.size)}</span>
            <button
              type="button"
              onClick={() => {
                choose(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="grid size-8 place-items-center rounded-full text-ink-2 hover:bg-surface-3 hover:text-ink"
              aria-label="Remove this file"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        )}

        <details className="mt-4 text-small text-ink-2">
          <summary className="cursor-pointer font-semibold text-ink">Which layouts work?</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border p-3">
              <p className="font-semibold text-ink">Month grid (the campus plan sheets)</p>
              <p className="mt-1">
                A block per month titled like <b>2024 - KKH - Nov</b> (batch · university · month),
                with <b>Day</b> and <b>Date</b> rows, then rows such as <b>Academics</b> and{" "}
                <b>Activity / Event</b>. A block titled with just the campus (“NIU”) takes its batch
                and month from the sheet name (“2025 Oct Consolidated data”). Every sheet laid out
                this way is read. The same text on days next to each other becomes one event; two
                lines in a cell become two events; cells that only say “Sunday” or “Weekly off” are
                ignored.
              </p>
            </div>
            <div className="rounded-xl border p-3">
              <p className="font-semibold text-ink">Table (one row per event)</p>
              <p className="mt-1">
                Columns <b>University</b>, <b>Activity</b>, and optionally Category, Start date, End
                date and Remarks. The batch comes from the sheet name, or set it here:
              </p>
              <label className="mt-2 flex items-center gap-2">
                <span>Batch</span>
                <input
                  inputMode="numeric"
                  placeholder="e.g. 2025"
                  value={batch}
                  onChange={(e) => setBatch(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  onBlur={() => file && check(file)}
                  className="h-9 w-24 rounded-lg border bg-surface px-2.5 text-body"
                />
              </label>
            </div>
          </div>
        </details>

        {preview && !previewOpen && (
          <Button
            variant="brand"
            size="lg"
            className="mt-4 h-11 rounded-full px-6"
            onClick={() => setPreviewOpen(true)}
          >
            <Eye aria-hidden /> See what will change
          </Button>
        )}

        {working === "preview" && (
          <p role="status" className="mt-4 text-ink-2">
            Reading the sheet…
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl bg-status-red-bg px-4 py-3 text-status-red-fg"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </section>

      {/* Step 2: what would change */}
      <Dialog open={!!preview && previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-4xl sm:p-6">
          {preview && t && (
            <section aria-labelledby="import-check">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pr-8">
                <DialogTitle id="import-check" className="font-heading text-section font-black">
                  2. Check what will change
                </DialogTitle>
                <DialogDescription className="text-small text-ink-2">
                  {preview.description}
                </DialogDescription>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                <Count label="To add" value={t.added} tone="green" />
                <Count label="To update" value={t.updated} />
                <Count label="Already up to date" value={t.unchanged} />
                <Count
                  label="Edited in the app"
                  value={t.conflicts}
                  tone={t.conflicts ? "amber" : undefined}
                />
                <Count label="Skipped" value={t.skipped} tone={t.skipped ? "red" : undefined} />
              </dl>

              {preview.unknown.length > 0 && (
                <div className="mt-5 rounded-2xl border border-status-amber-fg/30 bg-status-amber-bg p-4">
                  <p className="flex items-center gap-2 font-semibold text-status-amber-fg">
                    <TriangleAlert aria-hidden className="size-4" />
                    {preview.unknown.length === 1
                      ? "1 name in the sheet isn't a university the app knows"
                      : `${preview.unknown.length} names in the sheet aren't universities the app knows`}
                  </p>
                  <p className="mt-1 text-small text-ink-2">
                    Match each one once; the app remembers it for the next import. Unmatched names
                    are skipped.
                  </p>
                  <ul className="mt-3 flex flex-col gap-2">
                    {preview.unknown.map((u) => (
                      <li
                        key={u.name}
                        className="flex flex-wrap items-center gap-3 rounded-xl bg-surface px-3 py-2"
                      >
                        <span className="min-w-28 font-semibold">“{u.name}”</span>
                        <span className="text-small text-ink-2">
                          {u.events} {u.events === 1 ? "event" : "events"}
                        </span>
                        <select
                          aria-label={`University for “${u.name}”`}
                          value={map[u.name] ?? ""}
                          onChange={(e) => {
                            const next = { ...map };
                            if (e.target.value) next[u.name] = e.target.value;
                            else delete next[u.name];
                            setMap(next);
                            if (file) check(file, { map: next });
                          }}
                          className="ml-auto h-10 min-w-56 rounded-xl border bg-surface px-3 text-body"
                        >
                          <option value="">Skip these events</option>
                          <option value={NEW_UNIVERSITY}>Add “{u.name}” as a new university</option>
                          <optgroup label="It's one of these">
                            {preview.universities.map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.name}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Object.keys(map).length > 0 && (
                <p className="mt-3 text-small text-ink-2">
                  Matched:{" "}
                  {Object.entries(map)
                    .map(
                      ([n, id]) =>
                        `${n} to ${id === NEW_UNIVERSITY ? "new university" : (preview.universities.find((x) => x.id === id)?.name ?? "?")}`,
                    )
                    .join(" · ")}
                </p>
              )}

              {preview.warnings.length > 0 && (
                <Disclosure title={`Please check (${preview.warnings.length})`} open>
                  <ul className="flex flex-col gap-1.5">
                    {preview.warnings.map((w, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="w-16 shrink-0 text-ink-3 tabular-nums">Row {w.line}</span>
                        {w.message}
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              )}

              {preview.batches.map((b) => (
                <div key={b.batch} className="mt-5">
                  {preview.batches.length > 1 && (
                    <h3 className="mb-2 font-heading text-card-title font-black">
                      Batch {b.batch}
                    </h3>
                  )}
                  <EventList title="Will be added" items={b.inserts} total={b.counts.added} open />
                  <ChangeList title="Will be updated" items={b.updates} total={b.updates.length} />
                  {b.counts.conflicts > 0 && (
                    <ChangeList
                      title="Edited in the app since the last import (left alone)"
                      items={b.conflicts}
                      total={b.counts.conflicts}
                    />
                  )}
                  {b.skipped.length > 0 && (
                    <Disclosure title={`Skipped (${b.counts.skipped})`}>
                      <ul className="flex flex-col gap-1.5">
                        {b.skipped.map((s, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="w-16 shrink-0 text-ink-3 tabular-nums">
                              Row {s.line}
                            </span>
                            {s.reason}
                          </li>
                        ))}
                      </ul>
                    </Disclosure>
                  )}
                </div>
              ))}

              {t.conflicts > 0 && (
                <label className="mt-5 flex items-start gap-3 rounded-xl border px-4 py-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-crimson"
                    checked={includeConflicts}
                    onChange={(e) => {
                      setIncludeConflicts(e.target.checked);
                      if (file) check(file, { conflicts: e.target.checked });
                    }}
                  />
                  <span>
                    <b>Also overwrite the {t.conflicts} events edited in the app.</b>
                    <span className="block text-small text-ink-2">
                      Leave this off to keep the changes people made in the app.
                    </span>
                  </span>
                </label>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3 border-t pt-5">
                <Button
                  variant="brand"
                  size="lg"
                  disabled={pending || willChange === 0}
                  onClick={apply}
                  className="h-11 rounded-full px-6"
                >
                  {working === "import"
                    ? "Importing…"
                    : willChange === 0
                      ? "Nothing to import"
                      : `Import ${t.added ? `${t.added} new` : ""}${t.added && t.updated ? " and " : ""}${t.updated ? `${t.updated} updated` : ""} ${willChange === 1 ? "event" : "events"}`}
                </Button>
                <span className="text-small text-ink-2">Nothing changes until you press this.</span>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="ml-auto h-11 rounded-full border border-overlay/15 px-5 font-semibold text-ink hover:bg-overlay/[.05]"
                >
                  Close
                </button>
              </div>
            </section>
          )}
        </DialogContent>
      </Dialog>

      {/* History */}
      <section className={cn(card, "p-5 sm:p-6")} aria-labelledby="import-history">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="import-history"
            className="flex items-center gap-2 font-heading text-section font-black"
          >
            <History aria-hidden className="size-5 text-ink-3" />
            Recent imports
          </h2>
          {lastUndoable && (
            <Button
              variant="outline"
              size="lg"
              disabled={pending}
              onClick={() =>
                ask({
                  title: "Undo the last import?",
                  body: "Every event that import added is removed and every change it made is put back. The history keeps a record.",
                  confirmLabel: "Undo import",
                  destructive: true,
                  run: () => undo(),
                })
              }
            >
              <RotateCcw aria-hidden />
              {working === "undo" ? "Undoing…" : "Undo last import"}
            </Button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-ink-2">No imports yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead className="text-small text-ink-3">
                <tr className="border-b">
                  <th className="py-2 pr-3 font-semibold">When</th>
                  <th className="py-2 pr-3 font-semibold">File</th>
                  <th className="py-2 pr-3 font-semibold">Batch</th>
                  <th className="py-2 pr-3 font-semibold">Changes</th>
                  <th className="py-2 font-semibold">By</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className={cn("border-b last:border-0", h.undone && "text-ink-3")}>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {new Date(h.importedAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                        timeZone: "Asia/Kolkata",
                      })}
                    </td>
                    <td className="max-w-64 truncate py-2.5 pr-3 font-medium">{h.fileName}</td>
                    <td className="py-2.5 pr-3">{h.batch ?? "—"}</td>
                    <td className="py-2.5 pr-3">
                      {h.undone ? (
                        <span className="inline-flex items-center gap-1">
                          <RotateCcw aria-hidden className="size-3.5" /> Undone
                        </span>
                      ) : (
                        `${h.added} added · ${h.updated} updated · ${h.skipped} skipped`
                      )}
                    </td>
                    <td className="py-2.5">{h.importedBy ?? "Command line"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Count({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "green" | "amber" | "red";
}) {
  return (
    <div className="rounded-2xl bg-surface-2 px-4 py-3">
      <dt className="text-small font-semibold text-ink-2">{label}</dt>
      <dd
        className={cn(
          "font-heading text-[1.75rem] leading-tight font-black tabular-nums",
          tone === "green" && value > 0 && "text-status-green-fg",
          tone === "amber" && "text-status-amber-fg",
          tone === "red" && "text-status-red-fg",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Disclosure({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="mt-4 rounded-2xl border px-4 py-3 [&[open]>summary]:mb-3">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="text-small">{children}</div>
    </details>
  );
}

function EventList({
  title,
  items,
  total,
  open,
}: {
  title: string;
  items: PreviewEvent[];
  total: number;
  open?: boolean;
}) {
  if (!total) return null;
  return (
    <Disclosure title={`${title} (${total})`} open={open}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left">
          <tbody>
            {items.map((e, i) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-2 pr-3 whitespace-nowrap text-ink-2">{e.when}</td>
                <td className="py-2 pr-3 font-medium">{e.university}</td>
                <td className="py-2 pr-3">{e.title}</td>
                <td className="py-2 whitespace-nowrap text-ink-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className={cn("size-2 rounded-full", CATEGORY_BG[e.category])}
                    />
                    {CATEGORY_LABELS[e.category]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > items.length && <p className="mt-2 text-ink-3">…and {total - items.length} more</p>}
    </Disclosure>
  );
}

function ChangeList({
  title,
  items,
  total,
}: {
  title: string;
  items: PreviewChange[];
  total: number;
}) {
  if (!total) return null;
  return (
    <Disclosure title={`${title} (${total})`}>
      <ul className="flex flex-col gap-1.5">
        {items.map((c, i) => (
          <li key={i}>
            <b className="font-medium">{c.university}</b> · {c.title}{" "}
            <span className="text-ink-2">
              — {c.changes.map((f) => FIELD_LABEL[f] ?? f).join(", ")}
            </span>
          </li>
        ))}
      </ul>
      {total > items.length && <p className="mt-2 text-ink-3">…and {total - items.length} more</p>}
    </Disclosure>
  );
}
