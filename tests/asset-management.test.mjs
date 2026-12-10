import test from "node:test";
import assert from "node:assert/strict";
import { chunkAssets, companyInventoryTitle, createBackupFilename, prepareBackupImport } from "../lib/asset-management.mjs";

test("prints sixteen assets as two pages of eight", () => {
  const assets = Array.from({ length: 16 }, (_, id) => ({ id }));
  const pages = chunkAssets(assets, 8);
  assert.deepEqual(pages.map((page) => page.length), [8, 8]);
});

test("keeps the final partial page without dropping assets", () => {
  const assets = Array.from({ length: 9 }, (_, id) => ({ id }));
  const pages = chunkAssets(assets, 8);
  assert.deepEqual(pages.map((page) => page.length), [8, 1]);
  assert.equal(pages.flat().length, 9);
});

test("returns no pages for an empty inventory", () => {
  assert.deepEqual(chunkAssets([], 8), []);
});

test("includes the selected company name in the inventory title", () => {
  assert.equal(companyInventoryTitle("شرکت نمونه"), "مدیریت دارایی IT شرکت نمونه");
});

test("uses a neutral title before a company is selected", () => {
  assert.equal(companyInventoryTitle("  "), "مدیریت دارایی IT");
});

test("migrates a legacy asset array and supplies current asset defaults", () => {
  const migrated = prepareBackupImport([{ id: "old-1", hostname: "office-01", owner: "کاربر" }], () => "generated-id");
  assert.equal(migrated.sourceVersion, "legacy");
  assert.equal(migrated.assets[0].hostname, "OFFICE-01");
  assert.equal(migrated.assets[0].internalUserId, "");
  assert.equal(migrated.assets[0].deviceType, "PC");
  assert.equal(migrated.assets[0].hasCriticalNotes, false);
  assert.equal(migrated.printers.length, 0);
  assert.equal(migrated.report.defaultedFields > 0, true);
});

test("preserves extra fields and migrates printers without notesEnabled", () => {
  const migrated = prepareBackupImport({
    version: 1,
    companyName: "نمونه",
    assets: [{ id: "a1", customField: "keep me", hostname: "pc-1" }],
    printers: [{ id: "p1", notes: "سرویس دوره‌ای" }],
  });
  assert.equal(migrated.companyName, "نمونه");
  assert.equal(migrated.assets[0].customField, "keep me");
  assert.equal(migrated.printers[0].notesEnabled, true);
  assert.equal(migrated.printers[0].connection, "USB");
});

test("replaces missing and duplicate IDs without changing other records", () => {
  let sequence = 0;
  const migrated = prepareBackupImport({
    assets: [{ id: "same" }, { id: "same" }, { hostname: "pc-3" }],
    printers: [],
  }, () => `new-${++sequence}`);
  assert.deepEqual(migrated.assets.map((item) => item.id), ["same", "new-1", "new-2"]);
  assert.equal(migrated.report.replacedIds, 2);
});

test("rejects malformed backup roots and records", () => {
  assert.throws(() => prepareBackupImport(null));
  assert.throws(() => prepareBackupImport({ assets: {} }));
  assert.throws(() => prepareBackupImport({ assets: [null] }));
});

test("creates a company and local date-time based filename", () => {
  const date = new Date(2026, 11, 10, 9, 7, 5);
  assert.equal(createBackupFilename("شرکت نمونه", date), "شرکت نمونه_2026-12-10_09-07-05-000.json");
});

test("sanitizes filename characters and requires a company name", () => {
  const date = new Date(2026, 0, 2, 3, 4, 5);
  assert.equal(createBackupFilename("A/B:C", date), "A-B-C_2026-01-02_03-04-05-000.json");
  assert.throws(() => createBackupFilename("  "));
});
