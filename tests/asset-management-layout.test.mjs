import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync(new URL("../app/asset-management/asset-management-client.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/asset-management/asset-management.module.css", import.meta.url), "utf8");

test("uses concise system owner and storage labels", () => {
  assert.match(client, /key: "owner", label: "مالک سیستم"/);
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
