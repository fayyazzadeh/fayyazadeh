import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("exposes the IT asset manager at the public /itam route", () => {
  const route = readFileSync(new URL("../app/itam/page.tsx", import.meta.url), "utf8");
  assert.match(route, /export\s*\{\s*default\s*,\s*metadata\s*\}\s*from\s*["']\.\.\/asset-management\/page["']/);
});
