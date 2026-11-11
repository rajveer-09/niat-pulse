// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Writes a sample sheet to exercise the importer end to end.
 *   npx tsx scripts/make-sample-sheet.ts <output.xlsx>          a messy table (one row per event)
 *   npx tsx scripts/make-sample-sheet.ts <output.xlsx> --grid   the client's month-grid layout
 */
import { parseArgs } from "node:util";

import ExcelJS from "exceljs";

import { writeGridSample } from "./sample-grid";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { grid: { type: "boolean", default: false } },
});
const out = positionals[0];
if (!out) throw new Error("Usage: make-sample-sheet.ts <output.xlsx> [--grid]");

async function writeTableSample() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Batch 2026");
  ws.addRow(["Academic & activity plan: Batch 2026 (Nov–Jan)"]); // title row above the header
  ws.addRow([]);
  ws.addRow(["S.No", "University Name", "Activity", "Type", "From", "To", "Remarks"]);
  const rows: (string | number | Date | null)[][] = [
    [1, "Aurora", "Orientation week sessions", "Co-curricular", "16/11/2026", "18/11/2026", null],
    [2, null, "MID 2 Exams", "", new Date(Date.UTC(2026, 11, 7)), "11-12-2026", null], // merged university cell below
    [3, "geeta", "Club activity", "Extracurricular", "TBD", "", "Monthly, dates to be fixed"],
    [4, "NIU", "Hackathon prep", "", "3rd week of Dec", "", null],
    [5, "NIU", "Sankranti holidays", "Holiday", "14 Jan", "16 Jan", null],
    [6, "NIU", "SIH", "External", "", "", "Waiting for central dates"],
    [7, "Mystery Institute", "Grit", "", "20/11/2026", "", null],
    [8, "", "Unit test 3", "", "25/11/2026", "", null],
    [9, "Aurora", "Unit test 3", "", "31/11/2026", "", null], // impossible date
    [10, "Aurora", "Orientation week sessions", "Co-curricular", "16/11/2026", "18/11/2026", null], // duplicate
  ];
  for (const r of rows) ws.addRow(r);
  ws.mergeCells("B4:B5"); // "Aurora" spans rows 4–5
  ws.getColumn(2).width = 22;
  ws.getColumn(3).width = 28;
  await wb.xlsx.writeFile(out);
}

async function main() {
  if (values.grid) await writeGridSample(out);
  else await writeTableSample();
  console.log(`Wrote ${out}`);
}

void main();
