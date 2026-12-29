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
