import test from "node:test";
import assert from "node:assert/strict";
import { createItamExcelBlob } from "../lib/itam-excel.mjs";

test("creates an XLSX workbook with three sheets and real filterable tables", async () => {
  const blob = createItamExcelBlob({
    companyName: "شرکت نمونه",
    assets: [{ owner: "واحد فنی", hostname: "OFFICE-01", hasCriticalNotes: true, criticalNotes: "بررسی شود" }],
    printers: [{ name: "Printer-01", model: "HP", notesEnabled: true, notes: "طبقه اول" }],
    generatedAt: new Date("2026-12-11T10:00:00.000Z"),
  });
  assert.equal(blob.type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.deepEqual(Array.from(bytes.slice(0, 4)), [0x50, 0x4b, 0x03, 0x04]);
  const archiveText = new TextDecoder().decode(bytes);
  for (const expected of ["سیستم‌ها", "پرینترها", "گزارش کلی", "SystemsTable", "PrintersTable", "autoFilter", "OFFICE-01", "Printer-01", "شرکت نمونه", "state=\"frozen\""]) {
    assert.ok(archiveText.includes(expected), "Expected workbook content: " + expected);
  }
});
