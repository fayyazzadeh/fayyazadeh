import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync(new URL("../app/asset-management/asset-management-client.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/asset-management/asset-management.module.css", import.meta.url), "utf8");

test("uses concise system owner and storage labels", () => {
  assert.match(client, /key: "owner", label: "مسئول سیستم"/);
  assert.match(client, /key: "storage", label: "هارد"/);
  assert.doesNotMatch(client, /نام سیستم یا مالک سیستم|هارد و فضای ذخیره‌سازی/);
});

test("reserves enough label-column width in printed asset cards", () => {
  assert.match(css, /\.printField\{display:grid;grid-template-columns:30mm minmax\(0,1fr\)/);
  assert.match(css, /\.printNotes\{display:grid;grid-template-columns:30mm minmax\(0,1fr\)/);
});

test("provides a confirmed full reset that clears inventory and company name", () => {
  assert.match(client, /function resetAll\(\)/);
  assert.match(client, /window\.confirm\([\s\S]*تمام اطلاعات سیستم‌ها، چاپگرها و اسکنرها و همچنین نام شرکت/);
  assert.match(client, /if \(!confirmed\) return;/);
  assert.match(client, /setAssets\(\[\]\);[\s\S]*setPrinters\(\[\]\);[\s\S]*setCompanyName\(""\);/);
  assert.match(client, /onClick=\{resetAll\}>بازنشانی<\/button>/);
});


test("uses the requested Persian labels and PC/Laptop selector", () => {
  assert.match(client, /key: "owner", label: "مسئول سیستم"/);
  assert.match(client, /key: "internalUserId", label: "تلفن داخلی"/);
  assert.match(client, /key: "deviceType", label: "نوع سیستم"/);
  assert.match(client, /deviceType: "PC"/);
  assert.match(client, /<option value="PC">PC<\\/option>/);
  assert.match(client, /<option value="Laptop">Laptop<\\/option>/);
  assert.equal((client.match(/deviceType: item\\.deviceType \\?\\? "PC"/g) ?? []).length, 2);
});

test("raises printed header and cards without moving the fixed summary footer", () => {
  assert.match(css, /\.printHeader\{[^}]*top:-7mm/);
  assert.match(css, /\.printGrid\{[^}]*top:-7mm/);
  assert.match(css, /\.printPageLast \.printGrid\{[^}]*top:-7mm/);
  assert.match(css, /\.printSummary\{[^}]*bottom:1mm/);
});
