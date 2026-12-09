import test from "node:test";
import assert from "node:assert/strict";
import { getCriticalNotesPageNumber } from "../lib/asset-management.mjs";

test("maps each flagged system to the correct appended notes page", () => {
  const flagged = Array.from({ length: 10 }, (_, index) => ({ id: `asset-${index + 1}` }));
  assert.equal(getCriticalNotesPageNumber(flagged, "asset-1", 4), 4);
  assert.equal(getCriticalNotesPageNumber(flagged, "asset-8", 4), 4);
  assert.equal(getCriticalNotesPageNumber(flagged, "asset-9", 4), 5);
  assert.equal(getCriticalNotesPageNumber(flagged, "missing", 4), null);
});

test("supports a custom page size and rejects invalid page inputs", () => {
  const flagged = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.equal(getCriticalNotesPageNumber(flagged, "c", 2, 2), 3);
  assert.throws(() => getCriticalNotesPageNumber(flagged, "a", 0), RangeError);
  assert.throws(() => getCriticalNotesPageNumber(flagged, "a", 1, 0), RangeError);
});
