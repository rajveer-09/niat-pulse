// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The sample sheet people download from the import screen, in the layout the campuses already
 * send their plans in (user, 27 Nov 2026): one sheet per batch for the coming month, named like
 * “Batch 2026 · Dec”, with one block per campus:
 *
 *   Aurora
 *   Day               | Tuesday    | Wednesday  | …
 *   Date              | 01-12-2026 | 02-12-2026 | …
 *   Academics         |            |            | …
 *   Activity / Event  |            |            | …
 *
 * The importer reads it as a month grid (grid.ts): the sheet name gives the batch and month, the
 * block title the campus. A “How to fill” sheet and the exact campus names come with it.
 */
import ExcelJS from "exceljs";

import { isoWeekday, makeDate } from "@/domain/dates";
import type { DateStr } from "@/domain/types";

const CRIMSON = "FFBE123C";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; // prettier-ignore
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]; // prettier-ignore
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// The colours of the campuses' own sheets
const FILL = { day: "FFF4CCCC", date: "FFFCE5CD", academics: "FFB6D7A8", activity: "FFB4A7D6", sunday: "FFE5E7EB" }; // prettier-ignore
const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } }); // prettier-ignore
const thin: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFD1D5DB" } },
  left: { style: "thin", color: { argb: "FFD1D5DB" } },
  bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
  right: { style: "thin", color: { argb: "FFD1D5DB" } },
};

/** The month the sheet is for: the one after today's (plans are sent for the coming month). */
export function sampleMonth(today: DateStr): { year: number; month: number } {
  const [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  return m === 12 ? { year: y + 1, month: 1 } : { year: y, month: m + 1 };
}

export async function sampleWorkbook(o: {
  universities: { name: string; city?: string | null; batches: number[] }[];
  today: DateStr;
  /** Defaults to the month after today's. */
  month?: { year: number; month: number };
}): Promise<Buffer> {
  const { year, month } = o.month ?? sampleMonth(o.today);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dates = Array.from({ length: days }, (_, i) => makeDate(year, month, i + 1));
  const batches = [...new Set(o.universities.flatMap((u) => u.batches))].sort((a, b) => b - a);

  const wb = new ExcelJS.Workbook();
  wb.creator = "NIAT Campuswise Calendar";

  // 1. One sheet per batch, newest first; each campus that has the batch gets a block
  for (const batch of batches.length ? batches : [year]) {
    const ws = wb.addWorksheet(`Batch ${batch} · ${MONTHS[month - 1]}`, {
      views: [{ state: "frozen", xSplit: 1 }],
    });
    ws.getColumn(1).width = 20;
    for (let c = 2; c <= days + 1; c++) ws.getColumn(c).width = 16;

    const campuses = o.universities.filter((u) => u.batches.includes(batch) || !batches.length);
    for (const u of campuses) {
      const title = ws.addRow([u.name]);
      title.font = { bold: true, size: 12, color: { argb: CRIMSON } };

      const dayRow = ws.addRow(["Day", ...dates.map((d) => WEEKDAYS[isoWeekday(d) - 1])]);
      const dateRow = ws.addRow(["Date", ...dates.map((d) => new Date(`${d}T00:00:00Z`))]);
      const academics = ws.addRow(["Academics"]);
      const activity = ws.addRow(["Activity / Event"]);

      const style = (row: ExcelJS.Row, argb: string, bold = false) => {
        for (let c = 1; c <= days + 1; c++) {
          const cell = row.getCell(c);
          cell.border = thin;
          cell.alignment = { wrapText: true, vertical: "middle", horizontal: c === 1 ? "left" : "center" }; // prettier-ignore
          if (c === 1 || row === dayRow || row === dateRow) cell.fill = fill(argb);
          if (bold || c === 1) cell.font = { bold: true };
        }
      };
      style(dayRow, FILL.day, true);
      style(dateRow, FILL.date);
      style(academics, FILL.academics);
      style(activity, FILL.activity);
      for (let c = 2; c <= days + 1; c++) dateRow.getCell(c).numFmt = "dd-mm-yyyy";
      // Sundays shaded so the weeks are easy to follow
      dates.forEach((d, i) => {
        if (isoWeekday(d) !== 7) return;
        for (const row of [academics, activity]) row.getCell(i + 2).fill = fill(FILL.sunday);
      });
      academics.height = 32;
      activity.height = 32;
      ws.addRow([]);
    }
  }

  // 2. How to fill it in
  const help = wb.addWorksheet("How to fill");
  help.getColumn(1).width = 110;
  const m = `${LONG_MONTHS[month - 1]} ${year}`;
  const lines = [
    "How to fill in this sheet",
    "",
    `• Each “Batch …” sheet is that batch's plan for ${m}. Every campus has a block: its name, then the Day and Date rows, then Academics and Activity / Event.`,
    "• Write each event under its date: exams, internals and assessments in Academics; workshops, clubs, celebrations and other activities in Activity / Event.",
    "• An event over several days: write the same words in each day's cell, e.g. “End Sem Exam” from 7 to 12 Dec becomes one event.",
    "• Two events on one day: put each on its own line in the cell (Alt+Enter in Excel, Ctrl+Enter in Google Sheets).",
    "• A time goes on the line under the event, e.g. “Innovators Workshop” then “2:00 PM to 5:00 PM”.",
    "• Not confirmed yet? Add “(Tentative)” after the name.",
    "• Holidays: write the holiday's name, e.g. “Christmas Holiday” or “Winter Holidays”. Sundays and “Weekly off” cells can stay empty.",
    "• Keep campus names as they are (the “Universities” sheet lists them) and don't rename the batch sheets. A campus with nothing planned can stay empty.",
    "",
    "Upload it at Admin › Import. You see every change before anything is saved, and any import can be undone.",
  ];
  lines.forEach((t, i) => {
    const c = help.getCell(`A${i + 1}`);
    c.value = t;
    c.alignment = { wrapText: true, vertical: "top" };
    if (i === 0) c.font = { bold: true, size: 14, color: { argb: CRIMSON } };
  });

  // 3. The campus names the importer knows
  const unis = wb.addWorksheet("Universities");
  unis.columns = [
    { header: "Campus name", key: "name", width: 34 },
    { header: "City", key: "city", width: 20 },
    { header: "Batches", key: "batches", width: 18 },
  ];
  unis.getRow(1).font = { bold: true };
  unis.addRows(
    o.universities.map((u) => ({
      name: u.name,
      city: u.city ?? "",
      batches: u.batches.join(", "),
    })),
  );

  return Buffer.from(await wb.xlsx.writeBuffer());
}
