import test from "node:test";
import assert from "node:assert/strict";
import { chunkAssets, companyInventoryTitle } from "../lib/asset-management.mjs";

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

test("paginates printer records in batches of eight",()=>{const p=Array.from({length:10},(_,id)=>({id}));const pages=chunkAssets(p,8);assert.deepEqual(pages.map(x=>x.length),[8,2]);assert.equal(pages.flat().length,10);});

test("returns no pages for an empty inventory", () => {
  assert.deepEqual(chunkAssets([], 8), []);
});

test("includes the selected company name in the inventory title", () => {
  assert.equal(companyInventoryTitle("شرکت نمونه"), "مدیریت دارایی IT شرکت نمونه");
});

test("uses a neutral title before a company is selected", () => {
  assert.equal(companyInventoryTitle("  "), "مدیریت دارایی IT");
});
