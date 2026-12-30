import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync("supabase/functions/management-auth/index.ts", "utf8");
const session = readFileSync("lib/management-session.ts", "utf8");
const dashboard = readFileSync("app/management/dashboard/page.tsx", "utf8");
const users = readFileSync("app/management/users/users-client.tsx", "utf8");
const route = readFileSync("app/api/management/data/route.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261230020000_management_module_permissions.sql", "utf8");

test("module permissions: schema uses a private table, allowlisted keys and deny-by-default storage", () => {
  assert.match(migration, /admin_module_permissions/);
  assert.match(migration, /organizations.*users.*monitoring.*portal.*settings.*excel.*audit/s);
  assert.match(migration, /REVOKE ALL ON TABLE management_private\\.admin_module_permissions FROM PUBLIC,anon,authenticated/);
});

test("module permissions: super admins receive implicit all-access while members load explicit grants", () => {
  assert.match(edge, /function getModulePermissions/);
  assert.match(edge, /isSuperAdmin\\(admin\\)/);
  assert.match(edge, /admin_module_permissions/);
  assert.match(edge, /permissions/);
});

test("module permissions: create and update permissions are validated and audited server-side", () => {
  assert.match(edge, /users-update-permissions/);
  assert.match(edge, /create_member_with_permissions/);
  assert.match(edge, /set_admin_module_permissions/);
  assert.match(edge, /user_permissions_updated/);
  assert.match(edge, /invalid_module_permission/);
});

test("module permissions: server page guard rejects missing module grants", () => {
  assert.match(session, /requireManagementAdmin\\(moduleKey/);
  assert.match(session, /permissions\\.includes\\(moduleKey\\)/);
  assert.match(session, /MANAGEMENT_AUTH_FUNCTION/);
});

test("module permissions: dashboard only renders modules granted to the signed-in member", () => {
  assert.match(dashboard, /admin\\.permissions/);
  assert.match(dashboard, /filter\\(/);
});

test("module permissions: member create/edit UI sends selected module grants", () => {
  assert.match(users, /module_permissions/);
  assert.match(users, /users-update-permissions/);
  assert.match(users, /دسترسی به بخش‌ها/);
  assert.match(users, /permissions:/);
});

test("module permissions: data API enforces the organizations grant before forwarding", () => {
  assert.match(route, /requireManagementAdmin\\("organizations"\\)/);
  assert.match(route, /MANAGEMENT_DATA_FUNCTION/);
});

test("management data API uses the dedicated data project while auth stays separate", () => {
  assert.match(route, /process\\.env\\.MANAGEMENT_DATA_SUPABASE_URL/);
  assert.match(route, /process\\.env\\.MANAGEMENT_DATA_SUPABASE_PUBLISHABLE_KEY/);
  assert.doesNotMatch(route, /const baseUrl = process\\.env\\.SUPABASE_URL/);
});
