import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chunkInventorySections } from "../lib/asset-management.mjs";

const client = readFileSync(new URL("../app/asset-management/asset-management-client.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/asset-management/asset-management.module.css", import.meta.url), "utf8");

test("uses concise system owner and storage labels", () => {
  assert.match(client, /key: "owner", label: "مسئول سیستم"/);
  assert.match(client, /key: "storage", label: "هارد"/);
  assert.doesNotMatch(client, /نام سیستم یا مالک سیستم|هارد و فضای ذخیره‌سازی/);
});

test("prefers the assigned system owner over the computer name in visible identity labels", () => {
  assert.match(client, /asset\.owner \|\| asset\.hostname \|\| "سیستم بدون نام"/);
  assert.match(client, /active\.owner \|\| active\.hostname \|\| "مشخصات سیستم"/);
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
  assert.match(client, /<option value="PC">PC<\/option>/);
  assert.match(client, /<option value="Laptop">Laptop<\/option>/);
  assert.equal((client.match(/deviceType: item\.deviceType \?\? "PC"/g) ?? []).length, 2);
});

test("raises printed header and cards without moving the fixed summary footer", () => {
  assert.match(css, /\.printHeader\{[^}]*top:-19mm/);
  assert.match(css, /\.printGrid\{[^}]*top:-19mm/);
  assert.match(css, /\.printPageLast \.printGrid\{[^}]*top:-19mm/);
  assert.match(css, /\.printSummary\{[^}]*bottom:1mm/);
});

test("stores critical notes per system and renders a separate third print section", () => {
  assert.match(client, /hasCriticalNotes: boolean/);
  assert.match(client, /criticalNotes: string/);
  assert.match(client, /hasCriticalNotes: false/);
  assert.match(client, /criticalNotes: item\.criticalNotes \?\? ""/);
  assert.match(client, /دارای نکات حیاتی/);
  assert.match(client, /id="critical-notes-editor"/);
  assert.match(client, /ثبت نکات حیاتی سیستم انتخاب‌شده/);
  assert.match(client, /const criticalAssets = useMemo\(\(\) => assets\.filter\(\(asset\) => asset\.hasCriticalNotes\)/);
  assert.match(client, /بخش سوم: نکات حیاتی سیستم‌ها/);
  assert.match(client, /criticalPages\.map/);
  assert.match(client, /مجموع: \{\(assets\.length \+ printers\.length\)/);
});

test("raises all print content by three additional lines and preserves summary footer", () => {
  assert.match(css, /\.printHeader\{[^}]*top:-19mm/);
  assert.match(css, /\.printGrid\{[^}]*top:-19mm/);
  assert.match(css, /\.printPageLast \.printGrid\{[^}]*top:-19mm/);
  assert.match(css, /\.printSummary\{[^}]*bottom:1mm/);
  assert.match(css, /\.printSummary\{[^}]*height:9mm/);
});

test("prints systems and printers in separate eight-item page sequences", () => {
  const systems = Array.from({ length: 9 }, (_, index) => ({ id: `system-${index + 1}` }));
  const printers = Array.from({ length: 2 }, (_, index) => ({ id: `printer-${index + 1}` }));
  const pages = chunkInventorySections(systems, printers, 8);

  assert.deepEqual(pages.map((page) => page.kind), ["systems", "systems", "printers"]);
  assert.deepEqual(pages.map((page) => page.items.length), [8, 1, 2]);
  assert.equal(pages[1].items[0].id, "system-9");
  assert.equal(pages[2].items[0].id, "printer-1");
});

test("rejects invalid inventory sections and page sizes", () => {
  assert.throws(() => chunkInventorySections({}, [], 8), TypeError);
  assert.throws(() => chunkInventorySections([], [], 0), RangeError);
});

test("repeats totals and an approval/signature area on every printed page", () => {
  assert.match(client, /className=\{styles\.printApproval\}/);
  assert.match(client, /تأیید اطلاعات این صفحه/);
  assert.match(client, /امضای مسئول/);
  assert.match(client, /printPages\.map\([\s\S]*printApproval/);
  assert.match(client, /criticalPages\.map\([\s\S]*printApproval/);
  assert.doesNotMatch(client, /pageIndex === printPages\.length - 1 && \(/);
});
