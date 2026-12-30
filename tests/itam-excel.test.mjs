import test from "node:test";
import assert from "node:assert/strict";
import { createItamExcelBlob } from "../lib/itam-excel.mjs";

test("creates an XLSX workbook with three sheets, filterable tables, and row numbers", async () => {
  const blob = createItamExcelBlob({
    companyName: "شرکت نمونه",
    assets: [
      { owner: "واحد فنی", hostname: "OFFICE-01", hasCriticalNotes: true, criticalNotes: "بررسی شود" },
      { owner: "واحد اداری", hostname: "OFFICE-02" },
    ],
    printers: [
      { name: "Printer-01", model: "HP", cartridgeModel: "HP 85A", notesEnabled: true, notes: "طبقه اول" },
      { name: "Printer-02", model: "Canon" },
    ],
    generatedAt: new Date("2026-12-11T10:00:00.000Z"),
  });
  assert.equal(blob.type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.deepEqual(Array.from(bytes.slice(0, 4)), [0x50, 0x4b, 0x03, 0x04]);
  const archiveText = new TextDecoder().decode(bytes);
  for (const expected of [
    "سیستم‌ها", "پرینترها", "گزارش کلی", "SystemsTable", "PrintersTable",
    "autoFilter", "OFFICE-01", "OFFICE-02", "Printer-01", "Printer-02", "مدل کارتریج", "HP 85A",
    "شرکت نمونه", "state=\"frozen\"", "ردیف", "r=\"A2\"", "r=\"A3\"",
  ]) {
    assert.ok(archiveText.includes(expected), "Expected workbook content: " + expected);
  }
  assert.equal((archiveText.match(/name="ردیف"/g) ?? []).length, 2);
});
