import test from "node:test";
import assert from "node:assert/strict";
import { chunkAssets, chunkInventory, companyInventoryTitle } from "../lib/asset-management.mjs";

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


test("prints systems followed by printers in one continuous inventory", () => {
  const systems = Array.from({ length: 13 }, (_, id) => ({ id: `system-${id + 1}` }));
  const printers = Array.from({ length: 6 }, (_, id) => ({ id: `printer-${id + 1}` }));
  const pages = chunkInventory(systems, printers, 8);
  assert.deepEqual(pages.map((page) => page.length), [8, 8, 3]);
  assert.deepEqual(pages.flat().map((item) => item.kind), [
    ...Array(13).fill("system"),
    ...Array(6).fill("printer"),
  ]);
  assert.equal(pages.flat()[13].printer.id, "printer-1");
});
