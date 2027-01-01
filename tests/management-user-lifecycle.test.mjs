import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync("supabase/functions/management-auth/index.ts", "utf8");
const route = readFileSync("app/api/management/auth/route.ts", "utf8");
const ui = readFileSync("app/management/users/users-client.tsx", "utf8");

test("management member lifecycle: server rejects protected accounts for each lifecycle action", () => {
  assert.match(edge, /function isProtectedAccount\s*\(/);
  for (const action of ["users-deactivate", "users-activate", "users-delete"]) {
    const start = edge.indexOf(`action === "${action}"`);
    assert.notEqual(start, -1, `missing ${action} action`);
    const block = edge.slice(start, start + 1800);
    assert.match(block, /isProtectedAccount\(target\)/, `${action} must protect hd, pwmgmt, and super admins`);
  }
});

test("management member lifecycle: deactivation revokes all active sessions", () => {
  const start = edge.indexOf('action === "users-deactivate"');
  assert.notEqual(start, -1);
  const block = edge.slice(start, start + 1800);
  assert.match(block, /is_active:\s*false/);
  assert.match(block, /sessions/);
  assert.match(block, /revoked_at/);
});

test("management member lifecycle: reactivation revokes stale sessions before enabling login", () => {
  const start = edge.indexOf('action === "users-activate"');
  assert.notEqual(start, -1);
  const block = edge.slice(start, start + 1800);
  assert.match(block, /sessions/);
  assert.match(block, /revoked_at/);
  assert.ok(block.indexOf('from("sessions")') < block.indexOf("is_active: true"));
});

test("management member lifecycle: deletion records target metadata and preserves audit history", () => {
  const start = edge.indexOf('action === "users-delete"');
  assert.notEqual(start, -1);
  const block = edge.slice(start, start + 2200);
  assert.match(block, /\.delete\(\)/);
  assert.match(block, /user_deleted/);
  assert.match(block, /target_username/);
  assert.match(block, /target_user_id/);
});

test("management member lifecycle: Next.js route forwards lifecycle actions and target id", () => {
  for (const action of ["users-deactivate", "users-activate", "users-delete"]) {
    assert.match(route, new RegExp(action));
  }
  assert.match(route, /payload\.userId\s*=\s*body\.userId/);
});

test("management member lifecycle: UI shows state-aware controls and confirms permanent deletion", () => {
  assert.match(ui, /users-deactivate/);
  assert.match(ui, /users-activate/);
  assert.match(ui, /users-delete/);
  assert.match(ui, /غیرفعال‌سازی/);
  assert.match(ui, /فعال‌سازی/);
  assert.match(ui, /حذف دائمی/);
  assert.match(ui, /قابل بازگشت نیست/);
  assert.match(ui, /isProtectedAccount|protectedAccount/);
});
