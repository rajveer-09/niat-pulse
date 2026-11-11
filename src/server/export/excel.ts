// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import ExcelJS from "exceljs";

/**
 * §13.4: in Excel and CSV exports, any cell starting with =, +, -, @ (or a tab / carriage return)
 * is prefixed with an apostrophe so it can never run as a formula.
 */
export function safeCell(value: string | number | null | undefined): string | number {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export interface ExportColumn<T> {
  header: string;
  width: number;
  value: (row: T) => string | number | null;
}

export async function buildWorkbook<T>(
  sheetName: string,
  columns: ExportColumn<T>[],
  rows: T[],
  note: string,
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "NIAT Campuswise Calendar";
  wb.created = new Date();
  const ws = wb.addWorksheet(sheetName, { views: [{ state: "frozen", ySplit: 2 }] });
  ws.addRow([note]).font = { italic: true, color: { argb: "FF5B6678" } };
  const header = ws.addRow(columns.map((c) => c.header));
  header.font = { bold: true };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F4F7" } };
  columns.forEach((c, i) => (ws.getColumn(i + 1).width = c.width));
  for (const r of rows) ws.addRow(columns.map((c) => safeCell(c.value(r))));
  ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: columns.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
