// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The sample sheet people download from the import screen (user, 11 Nov 2026): the table layout
 * the importer reads, a few example rows, how to fill it in, and the exact campus names.
 */
import ExcelJS from "exceljs";

import { addDays } from "@/domain/dates";
import type { DateStr } from "@/domain/types";

const CATEGORIES = ["Academic", "Co-curricular", "Extracurricular", "Holiday", "External"];
const CRIMSON = "FFBE123C";

const asDate = (d: DateStr) => new Date(`${d}T00:00:00Z`);

export async function sampleWorkbook(o: {
  universities: { name: string; city?: string | null; batches: number[] }[];
  batch: number;
  today: DateStr;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "NIAT Campuswise Calendar";

  // 1. The sheet to fill in. Its name carries the batch ("Batch 2026").
  const ws = wb.addWorksheet(`Batch ${o.batch}`, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "University", key: "university", width: 26 },
    { header: "Activity", key: "activity", width: 36 },
    { header: "Category", key: "category", width: 18 },
    { header: "Start date", key: "start", width: 14, style: { numFmt: "dd/mm/yyyy" } },
    { header: "End date", key: "end", width: 14, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Remarks", key: "remarks", width: 34 },
  ];
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CRIMSON } };
  head.height = 22;

  const [a, b] = [o.universities[0]?.name ?? "Aurora", o.universities[1]?.name ?? "CDU"];
  const d = (days: number) => asDate(addDays(o.today, days));
  ws.addRows([
    { university: a, activity: "Mid term exams", category: "Academic", start: d(14), end: d(18) },
    { university: a, activity: "Hackathon", category: "Co-curricular", start: d(21), end: d(22) },
    { university: b, activity: "Sports day", category: "Extracurricular", start: d(9), end: d(9) },
    { university: b, activity: "Campus holiday", category: "Holiday", start: d(30), end: d(30) },
    {
      university: a,
      activity: "Club activity",
      category: "Extracurricular",
      remarks: "Dates not fixed yet: leave the dates empty",
    },
  ]);
  // A dropdown for Category on the rows people will fill in
  for (let r = 2; r <= 500; r++)
    ws.getCell(`C${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${CATEGORIES.join(",")}"`],
    };

  // 2. How to fill it in
  const help = wb.addWorksheet("How to fill");
  help.getColumn(1).width = 110;
  const lines = [
    "How to fill in this sheet",
    "",
    `• One row per event on the “Batch ${o.batch}” sheet. Rename the sheet for another batch, e.g. “Batch 2025”.`,
    "• University: the campus name exactly as on the “Universities” sheet (short names like CDU work too).",
    "• Activity: what is happening, e.g. “Mid term exams”.",
    "• Category: Academic, Co-curricular, Extracurricular, Holiday or External. Leave it empty and the app decides from the words.",
    "• Start date and End date: day first (dd/mm/yyyy). One-day events can leave End date empty.",
    "• Dates not fixed yet? Leave both dates empty; the event shows under “Heads-up and dates not fixed”.",
    "• A week only (tentative)? Write it in Start date, e.g. “2nd week of Dec”.",
    "• Remarks: anything the team should know. Optional.",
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
