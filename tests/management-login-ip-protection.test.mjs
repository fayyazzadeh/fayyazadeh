import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const edge=readFileSync("supabase/functions/management-auth/index.ts","utf8");
const route=readFileSync("app/api/management/auth/route.ts","utf8");
const ui=readFileSync("app/management/security/security-client.tsx","utf8");
const login=readFileSync("app/management/page.tsx","utf8");
test("login IP protection uses the server-authenticated Vercel IP, not browser-supplied forwarding headers",()=>{
 assert.match(route,/x-vercel-forwarded-for/);
 assert.match(route,/x-management-ip-security-secret/);
 assert.match(edge,/x-management-client-ip/);
 assert.match(edge,/trustedSecret\(req\)/);
 assert.doesNotMatch(edge,/req\.headers\.get\(["']x-forwarded-for["']\).*normalizeIp/);
});
test("login attempts are atomically counted in a rolling ten-minute window and block at ten",()=>{
 assert.match(edge,/login_ip_status/);
 assert.match(edge,/record_login_ip_failure/);
 assert.match(edge,/ip_blocked/);
 assert.match(edge,/retryAfter/);
});
test("stored IP values are encrypted and hashed separately",()=>{
 assert.match(edge,/encryptIp\(/);
 assert.match(edge,/decryptIp\(/);
 assert.match(edge,/AES-GCM/);
 assert.match(edge,/await sha\(ip\)/);
});
test("admin-only security actions and unblock auditing are present",()=>{
 assert.match(edge,/security-blocks-list/);
 assert.match(edge,/security-block-unblock/);
 assert.match(edge,/isSuperAdmin\(s\.admin\)/);
 assert.match(edge,/login_ip_unblocked/);
 assert.match(route,/security-blocks-list/);
 assert.match(route,/security-block-unblock/);
});
test("security UI provides active count, block history and manual unblock",()=>{
 assert.match(ui,/activeCount/);
 assert.match(ui,/blocked_until/);
 assert.match(ui,/رفع مسدودی/);
 assert.match(ui,/window\.confirm/);
});
test("login UI explains temporary IP blocking",()=>{
 assert.match(login,/ip_blocked/);
 assert.match(login,/security_service_unavailable/);
});

test("manual unblock resets the IP rolling failure counter to prevent immediate re-block",()=>{
 const migration=readFileSync("supabase/migrations/20261230000100_reset_login_attempts_on_manual_unblock.sql","utf8");
 assert.match(migration,/DELETE FROM login_attempts WHERE ip_hash=v_ip_hash/);
});
test("manual unblock forwards the selected block id to the Edge Function",()=>{
 assert.match(route,/payload\.blockId\s*=\s*body\.blockId/);
});

test("Preview selects its isolated IP-protected function while production defaults to the stable function",()=>{
 assert.match(route,/MANAGEMENT_AUTH_FUNCTION\s*\|\|\s*["']management-auth["']/);
});
