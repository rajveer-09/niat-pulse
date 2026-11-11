// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * The client's month-grid layout (one block per university and month), as in their sample sheet.
 * Shared by scripts/make-sample-sheet.ts and the end-to-end import test.
 */
import ExcelJS from "exceljs";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface Block {
  title: string;
  year: number;
  month: number; // 1–12
  rows: [label: string, cells: Record<number, string>][];
}

export function gridBlocks(university = "KKH", batch = 2024): Block[] {
  return [
    {
      title: `${batch} - ${university} - Nov`,
      year: 2026,
      month: 11,
      rows: [
        ["Academics", {}],
        ["Activity / Event", { 6: "Diwali event", 7: "Trilight Test (Tentative)" }],
      ],
    },
    {
      title: `${batch} - ${university} - Dec`,
      year: 2026,
      month: 12,
      rows: [
        [
          "Activity / Event",
          {
            4: "Sports event (Tentative)",
            5: "Sports event (Tentative)",
            7: "GRIT Exam (Tentative)",
            8: "GRIT Exam (Tentative)",
          },
        ],
      ],
    },
    {
      title: `${batch} - ${university} - Jan`,
      year: 2027,
      month: 1,
      rows: [
        [
          "Activity / Event",
          {
            1: "New Year Holiday\nBrave 2.0 Start",
            4: "GRIT Exam (Tentative)",
            5: "GRIT Exam (Tentative)",
            6: "GRIT Exam (Tentative)",
            7: "GRIT Exam (Tentative)",
          },
        ],
      ],
    },
  ];
}

export function buildGridWorkbook(blocks: Block[] = gridBlocks()): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");
  ws.getColumn(1).width = 20;
  const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } }); // prettier-ignore
  for (const b of blocks) {
    const days = new Date(Date.UTC(b.year, b.month, 0)).getUTCDate();
    const first = new Date(Date.UTC(b.year, b.month - 1, 1)).getUTCDay();
    const title = ws.addRow([b.title]);
    title.font = { bold: true };
    const dayRow = ws.addRow(["Day", ...Array.from({ length: days }, (_, i) => DAYS[(first + i) % 7])]); // prettier-ignore
    dayRow.eachCell((c) => (c.fill = fill("FFF4CCCC")));
    const dateRow = ws.addRow(["Date", ...Array.from({ length: days }, (_, i) => i + 1)]);
    dateRow.eachCell((c) => (c.fill = fill("FFFCE5CD")));
    for (const [label, cells] of b.rows) {
      const row = ws.addRow([label, ...Array.from({ length: days }, (_, i) => cells[i + 1] ?? null)]); // prettier-ignore
      row.getCell(1).fill = fill(label === "Academics" ? "FFB6D7A8" : "FFB4A7D6");
      row.alignment = { wrapText: true, vertical: "bottom" };
    }
    ws.addRow([]);
  }
  return wb;
}

export async function writeGridSample(path: string) {
  await buildGridWorkbook().xlsx.writeFile(path);
}
