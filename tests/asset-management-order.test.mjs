import test from "node:test";
import assert from "node:assert/strict";
import { moveItem } from "../lib/asset-management.mjs";

test("moveItem moves the selected record to the requested final position", () => {
  const systems = [{ id: "15" }, { id: "20" }, { id: "30" }];
  assert.deepEqual(moveItem(systems, 2, 0), [{ id: "30" }, { id: "15" }, { id: "20" }]);
  assert.deepEqual(moveItem(systems, 0, 2), [{ id: "20" }, { id: "30" }, { id: "15" }]);
});

test("moveItem preserves the original array and returns a copy for a no-op", () => {
  const systems = [{ id: "a" }, { id: "b" }];
  const moved = moveItem(systems, 1, 1);
  assert.deepEqual(moved, systems);
  assert.notEqual(moved, systems);
  assert.deepEqual(systems, [{ id: "a" }, { id: "b" }]);
});

test("moveItem leaves the list unchanged for invalid positions", () => {
  const systems = [{ id: "a" }, { id: "b" }];
  assert.deepEqual(moveItem(systems, -1, 0), systems);
  assert.deepEqual(moveItem(systems, 0, 2), systems);
});


import { searchAssets } from "../lib/asset-management.mjs";

test("searchAssets searches all visible record fields case-insensitively", () => {
  const records = [
    { id: "a", owner: "Ramin", hostname: "OFFICE-PC", ram: "16GB", notes: "Finance" },
    { id: "b", owner: "Sara", hostname: "LAPTOP-02", ram: "8GB", notes: "Design" },
  ];
  assert.deepEqual(searchAssets(records, "finance"), [records[0]]);
  assert.deepEqual(searchAssets(records, "16gb"), [records[0]]);
  assert.deepEqual(searchAssets(records, "sara"), [records[1]]);
});

test("searchAssets ignores internal IDs, trims queries, and preserves original order", () => {
  const records = [
    { id: "hidden-match", name: "Printer A", ip: "10.0.0.1" },
    { id: "b", name: "Printer B", ip: "10.0.0.2" },
    { id: "c", name: "Printer C", ip: "10.0.0.1" },
  ];
  assert.deepEqual(searchAssets(records, "  10.0.0.1 "), [records[0], records[2]]);
  assert.deepEqual(searchAssets(records, "hidden-match"), []);
});

test("searchAssets returns a copy of the complete list for an empty query", () => {
  const records = [{ id: "a", name: "PC-01" }];
  const result = searchAssets(records, "  ");
  assert.deepEqual(result, records);
  assert.notEqual(result, records);
  assert.deepEqual(searchAssets(records, "no match"), []);
});
