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
