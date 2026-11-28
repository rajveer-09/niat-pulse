// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Month-grid sheets (the client's own layout, §15.4). Each month is a block:
 *
 *   2024 - KKH - Nov                                  ← batch · university · month
 *   Day             | Sunday | Monday | Tuesday …     ← used to work out the year
 *   Date            | 1      | 2      | 3 …
 *   Academics       |        |        | …             ← optional: everything here is Academic
 *   Activity / Event|        | Diwali event | …       ← category from the title (§15.5 keywords)
 *
 * A cell can hold several events (one per line). The same text on consecutive days is one event
 * that spans them. Nothing is guessed silently: unclear things are reported as warnings or skips.
 */
import { type CategoryKeyword, suggestCategory } from "@/domain/category";
import { addDays, isDateStr, isoWeekday, makeDate } from "@/domain/dates";
import { normaliseName } from "@/domain/text";
import type { Category, DateStr } from "@/domain/types";

import type { CellValue } from "./cellDate";
import { cellText, type ImportRow, type SkippedRow } from "./rows";

export interface GridBlock {
  /** 1-based sheet row of the block's title. */
  line: number;
  batch: number;
  university: string;
  /** "YYYY-MM" */
  month: string;
}

export interface GridRow extends ImportRow {
  batch: number;
}

export interface ImportWarning {
  line: number;
  message: string;
}

export interface GridResult {
  blocks: GridBlock[];
  rows: GridRow[];
  skipped: SkippedRow[];
  warnings: ImportWarning[];
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
}; // prettier-ignore

const WEEKDAYS: Record<string, number> = {
  mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4,
  thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6, sun: 7, sunday: 7,
}; // prettier-ignore

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; // prettier-ignore

/** "2024 - KKH - Nov" (parts in any order) → batch, university, month number. */
export function parseBlockTitle(
  text: string,
): { batch: number; university: string; month: number } | null {
  // The usual order, however the dashes are spaced: "2026-Aurora-Nov", "2025- S-vyasa- Nov"
  const usual = /^\s*(20\d{2})\s*[-–—|]\s*(.+?)\s*[-–—|]\s*([a-z]{3,9})\.?\s*$/i.exec(text);
  if (usual && MONTHS[usual[3].toLowerCase()])
    return {
      batch: Number(usual[1]),
      university: usual[2].trim(),
      month: MONTHS[usual[3].toLowerCase()],
    };
  const parts = text
    .split(/\s+[-–—|]\s+|\s*[–—|]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 3) return null;
  let batch: number | null = null;
  let month: number | null = null;
  const rest: string[] = [];
  for (const p of parts) {
    const key = p.toLowerCase().replace(/\.$/, "");
    if (batch === null && /^20\d{2}$/.test(p)) batch = Number(p);
    else if (month === null && MONTHS[key]) month = MONTHS[key];
    else rest.push(p);
  }
  if (batch === null || month === null || rest.length === 0) return null;
  return { batch, month, university: rest.join(" - ") };
}

type RowKind = Category | "suggest";

/** What a row's label says about its events' category. */
function rowKind(label: string): RowKind {
  const l = normaliseName(label);
  if (/^academics?\b/.test(l)) return "academic";
  if (/^holidays?\b/.test(l)) return "holiday";
  if (/^co ?curricular/.test(l)) return "cocurricular";
  if (/^extra ?curricular/.test(l)) return "extracurricular";
  return "suggest";
}

function firstText(row: readonly CellValue[] | undefined): string {
  for (const v of row ?? []) {
    const t = cellText(v);
    if (t) return t;
  }
  return "";
}

const label = (row: readonly CellValue[] | undefined) => cellText(row?.[0] ?? null);

/** A Date cell, a day number, or a day-first date typed as text ("01-12-2026", "1/12/2026"). */
function dayNumber(v: CellValue): number | null {
  if (v instanceof Date) return v.getUTCDate();
  const typed = /^(\d{1,2})[-/.]\d{1,2}[-/.]\d{2,4}$/.exec(cellText(v));
  const n = typeof v === "number" ? v : Number(typed ? typed[1] : cellText(v));
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
}

/**
 * A line that is only a time ("2 PM Onwards", "2:00 PM - 4:30 PM"), or a session and its time
 * ("S01- 9 am TO 12 pm", "Session 2: 1 pm"), belongs to the line above, in brackets or not.
 */
const TIME_ONLY =
  /^\(?(?:s(?:ession)?\s*\d{1,2}\s*[-–:]\s*)?\d[\d\s:.]*(?:a\.?m\.?|p\.?m\.?|hrs|onwards)\b.{0,24}$/i;
/** A line that only joins two events ("Profit Pursuit" / "&" / "Club Activity"). */
const JOINER_ONLY = /^(?:&|and|\+)$/i;
/** A line that only marks the line above as tentative ("Innovators Workshop" / "(Tentative)"). */
const TENTATIVE_ONLY = /^\(?\s*tentat?ive(\s+dates?)?\s*\)?$/i;

/** Filler that marks a day off rather than an event ("Sunday", "Weekly off", "OFF"). */
const FILLER =
  /^(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?|week(?:ly)? ?off|off|weekend|n\/?a|nil|-+)$/i;

/** Cell → the events written in it, one per line. */
export function cellItems(v: CellValue): string[] {
  if (v === null || v === undefined || v instanceof Date) return [];
  const out: string[] = [];
  for (const raw of String(v).split(/\r?\n/)) {
    const line = raw.replace(/[⁠​]/g, "").trim().replace(/\s+/g, " ");
    if (!line || JOINER_ONLY.test(line)) continue;
    if (out.length && TIME_ONLY.test(line)) out[out.length - 1] += ` · ${line}`;
    // "(Tentative)" on its own line belongs to the activity above it, not a new event
    else if (TENTATIVE_ONLY.test(line)) {
      if (out.length) out[out.length - 1] = `${out[out.length - 1]} (Tentative)`;
      else out.push("To be announced (Tentative)");
    } else out.push(line);
  }
  return out;
}

function columnLetter(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * The year a month block belongs to: the one whose weekdays match the Day row. Without day names,
 * the year that puts the month nearest the reference date.
 */
function inferYear(
  month: number,
  columns: readonly { day: number; weekday: number | null }[],
  reference: DateStr,
): { year: number; matched: boolean } {
  const refYear = Number(reference.slice(0, 4));
  const candidates = [refYear - 1, refYear, refYear + 1, refYear + 2];
  const named = columns.filter((c) => c.weekday !== null);
  const distance = (y: number) =>
    Math.abs(Date.parse(makeDate(y, month, 15)) - Date.parse(reference));
  if (named.length > 0) {
    let best = { year: refYear, score: -1 };
    for (const y of candidates) {
      const score = named.filter((c) => {
        const d = makeDate(y, month, c.day);
        return isDateStr(d) && isoWeekday(d) === c.weekday;
      }).length;
      if (score > best.score || (score === best.score && distance(y) < distance(best.year)))
        best = { year: y, score };
    }
    if (best.score === named.length) return { year: best.year, matched: true };
  }
  const nearest = candidates.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  return { year: nearest, matched: named.length === 0 };
}

const ROW_WORDS = new Set(["day", "date"]);

/** A block starts with a title row directly above its Day (or Date) row. */
function startsBlock(rows: readonly (readonly CellValue[])[], i: number): boolean {
  const title = normaliseName(firstText(rows[i]));
  if (!title || ROW_WORDS.has(title)) return false;
  return ROW_WORDS.has(normaliseName(label(rows[i + 1]))) && findDateRow(rows, i) >= 0;
}

/** True when the sheet has at least one month block. */
export function looksLikeGrid(rows: readonly (readonly CellValue[])[]): boolean {
  return rows.some((_, i) => startsBlock(rows, i));
}

/** "2025 Oct Consolidated data" → batch 2025, October (for blocks titled with a name only). */
export function sheetContext(name: string): { batch: number | null; month: number | null } {
  const batch = /(?:^|\D)(20\d{2})(?!\d)/.exec(name);
  const month = name
    .toLowerCase()
    .split(/[^a-z]+/)
    .map((w) => MONTHS[w])
    .find(Boolean);
  return { batch: batch ? Number(batch[1]) : null, month: month ?? null };
}

function findDateRow(rows: readonly (readonly CellValue[])[], titleIndex: number): number {
  for (let j = titleIndex + 1; j <= titleIndex + 4 && j < rows.length; j++) {
    if (normaliseName(label(rows[j])) === "date") return j;
  }
  return -1;
}

interface Item {
  batch: number;
  university: string;
  kind: RowKind;
  title: string;
  date: DateStr;
  line: number;
}

export function parseGrid(
  rows: readonly (readonly CellValue[])[],
  {
    reference,
    keywords,
    sheet = { batch: null, month: null },
  }: {
    reference: DateStr;
    keywords: readonly CategoryKeyword[];
    /** Batch and month from the sheet name, for blocks titled with a university name only. */
    sheet?: { batch: number | null; month: number | null };
  },
): GridResult {
  const result: GridResult = { blocks: [], rows: [], skipped: [], warnings: [] };
  const items: Item[] = [];
  let filler = 0;
  const unclear = new Map<string, { title: string; line: number; events: number }>();

  for (let i = 0; i < rows.length; i++) {
    if (!startsBlock(rows, i)) continue;
    const title = firstText(rows[i]);
    const head =
      parseBlockTitle(title) ??
      (sheet.batch && sheet.month
        ? { batch: sheet.batch, month: sheet.month, university: title }
        : null);
    if (!head) {
      result.warnings.push({
        line: i + 1,
        message: `“${title}” has no batch and month; title it like “2025 - ${title} - Nov” or put them in the sheet name`,
      });
      continue;
    }
    const dateRow = findDateRow(rows, i);
    if (dateRow < 0) {
      result.warnings.push({ line: i + 1, message: `No “Date” row under “${title}”` });
      continue;
    }
    const dayRow = rows.findIndex(
      (r, j) => j > i && j < dateRow + 2 && normaliseName(label(r)) === "day",
    );

    const columns: { index: number; day: number; weekday: number | null }[] = [];
    rows[dateRow].forEach((v, index) => {
      if (index === 0) return;
      const day = dayNumber(v);
      if (day === null) return;
      const name = dayRow >= 0 ? normaliseName(cellText(rows[dayRow][index] ?? null)) : "";
      columns.push({ index, day, weekday: WEEKDAYS[name] ?? null });
    });
    const { year, matched } = inferYear(head.month, columns, reference);
    const monthKey = `${year}-${String(head.month).padStart(2, "0")}`;
    if (!matched) {
      result.warnings.push({
        line: dayRow >= 0 ? dayRow + 1 : i + 1,
        message: `The day names under “${title}” don't match any year; read it as ${MONTH_NAMES[head.month - 1]} ${year}`,
      });
    }
    result.blocks.push({
      line: i + 1,
      batch: head.batch,
      university: head.university,
      month: monthKey,
    });

    // Event rows: every labelled row after Day/Date, until a blank label or the next block
    for (let j = Math.max(dateRow, dayRow) + 1; j < rows.length; j++) {
      const rowLabel = label(rows[j]);
      if (!rowLabel || startsBlock(rows, j)) break;
      const kind = rowKind(rowLabel);
      for (const col of columns) {
        const texts = cellItems(rows[j][col.index] ?? null);
        if (!texts.length) continue;
        const date = makeDate(year, head.month, col.day);
        if (!isDateStr(date)) {
          for (const t of texts)
            result.skipped.push({
              line: j + 1,
              reason: `“${t}” is under ${col.day} ${MONTH_NAMES[head.month - 1]}, which doesn't exist (column ${columnLetter(col.index)})`,
            });
          continue;
        }
        for (const t of texts) {
          if (FILLER.test(t)) {
            filler++;
            continue;
          }
          if (t.length > 1000) {
            result.skipped.push({ line: j + 1, reason: "Text longer than 1,000 characters" });
            continue;
          }
          items.push({ batch: head.batch, university: head.university, kind, title: t, date, line: j + 1 }); // prettier-ignore
        }
      }
    }
  }

  // The same text on consecutive days at one university is one event
  const groups = new Map<string, Item[]>();
  for (const it of items) {
    // One event per title, whichever row (Academics or Activity) it was written in
    const key = [it.batch, normaliseName(it.university), normaliseName(it.title)].join("|");
    const g = groups.get(key) ?? [];
    g.push(it);
    groups.set(key, g);
  }
  const runs: Item[][] = [];
  for (const g of groups.values()) {
    const sorted = [...new Map(g.map((it) => [it.date, it])).values()].sort((a, b) =>
      a.date < b.date ? -1 : 1,
    );
    let run: Item[] = [];
    for (const it of sorted) {
      if (run.length && addDays(run[run.length - 1].date, 1) !== it.date) {
        runs.push(run);
        run = [];
      }
      run.push(it);
    }
    if (run.length) runs.push(run);
  }
  runs.sort((a, b) => a[0].line - b[0].line || (a[0].date < b[0].date ? -1 : 1));

  for (const run of runs) {
    const first = run[0];
    const suggestion = suggestCategory(first.title, keywords);
    // The title's keywords first (row labels aren't reliable: real sheets put "Diwali holiday"
    // under Academics), then the row it was written in
    const fromRow = run.map((it) => it.kind).find((k): k is Category => k !== "suggest");
    let category: Category | null = suggestion?.category ?? fromRow ?? null;
    if (!category) {
      category = "cocurricular";
      const key = normaliseName(first.title);
      const u = unclear.get(key) ?? { title: first.title, line: first.line, events: 0 };
      u.events++;
      unclear.set(key, u);
    }
    result.rows.push({
      line: first.line,
      batch: first.batch,
      universityName: first.university,
      title: first.title,
      category,
      isExternal: suggestion?.isExternal ?? false,
      startDate: first.date,
      endDate: run[run.length - 1].date,
      datePrecision: "day",
      remarks: null,
    });
  }
  // One warning per title, not per event (real sheets repeat "Club Announcement" everywhere)
  for (const u of unclear.values())
    result.warnings.push({
      line: u.line,
      message: `Category unclear for “${u.title}”${u.events > 1 ? ` (${u.events} events)` : ""}; set to Co-curricular (change it in the app)`,
    });
  if (filler > 0)
    result.warnings.push({
      line: 0,
      message: `Ignored ${filler === 1 ? "1 cell that only says" : `${filler} cells that only say`} a weekday or “Weekly off”`,
    });
  return result;
}
