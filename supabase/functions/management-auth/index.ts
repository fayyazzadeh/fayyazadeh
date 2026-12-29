import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }).schema("management_private");
const encoder = new TextEncoder();
const ITERATIONS = 310000;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""); }
function b64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)); }
function unb64(s: string) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
async function sha(s: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(s)))); }
async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(new Uint8Array(bits))}`;
}
async function verifyPassword(password: string, stored: string) {
  const [scheme, count, salt, digest] = stored.split("$");
  if (scheme !== "pbkdf2" || !count || !salt || !digest) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unb64(salt), iterations: Number(count), hash: "SHA-256" }, key, 256);
  const a = new Uint8Array(bits), b = unb64(digest);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}
function randomToken() { return hex(crypto.getRandomValues(new Uint8Array(32))); }
function meta(req: Request) {
  return { user_agent: req.headers.get("user-agent")?.slice(0, 500) ?? null, ip_address: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null };
}
async function audit(event_type: string, success: boolean, username?: string, admin_id?: string, req?: Request, metadata: Record<string, unknown> = {}) {
  const m = req ? meta(req) : { user_agent: null, ip_address: null };
  await db.from("audit_logs").insert({ event_type, success, username: username ?? null, admin_id: admin_id ?? null, metadata, ...m });
}
async function getSession(token: string) {
  if (!token) return null;
  const { data } = await db.from("sessions")
    .select("id,admins!inner(id,username,role,must_change_password,is_active)")
    .eq("token_hash", await sha(token)).is("revoked_at", null)
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!data || !data.admins || !(data.admins as any).is_active) return null;
  return { id: data.id, admin: data.admins as any };
}
function isProtectedAccount(admin: any) {
  const username = String(admin?.username ?? "").toLowerCase();
  return admin?.role === "super_admin" || ["hd", "pwmgmt"].includes(username);
}
function isSuperAdmin(admin: any) {
  return isProtectedAccount(admin);
}

Deno.serve(async req => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const action = body?.action;

  if (action === "status") {
    const { count, error } = await db.from("admins").select("id", { count: "exact", head: true });
    return error ? json({ error: "service_unavailable" }, 503) : json({ setupRequired: count === 0 });
  }

  if (action === "bootstrap") {
    const { token, hdPassword, pwmgmtPassword } = body;
    if (typeof token !== "string" || typeof hdPassword !== "string" || typeof pwmgmtPassword !== "string") return json({ error: "invalid_request" }, 400);
    if (hdPassword.length < 12 || pwmgmtPassword.length < 12) return json({ error: "password_too_short" }, 400);
    const [hdHash, pwHash] = await Promise.all([hashPassword(hdPassword), hashPassword(pwmgmtPassword)]);
    const { data, error } = await db.rpc("bootstrap_admins", { p_token_hash: await sha(token), p_hd_hash: hdHash, p_pwmgmt_hash: pwHash });
    if (error || data !== true) return json({ error: "setup_unavailable" }, 409);
    await db.from("admins").update({ role: "super_admin" }).in("username", ["hd", "pwmgmt"]);
    await audit("bootstrap_completed", true, "hd", undefined, req);
    await audit("bootstrap_completed", true, "pwmgmt", undefined, req);
    return json({ success: true });
  }

  const sessionToken = typeof body?.sessionToken === "string" ? body.sessionToken : "";
  if (action === "session") {
    const s = await getSession(sessionToken);
    return s
      ? json({ authenticated: true, username: s.admin.username, role: s.admin.role, mustChangePassword: s.admin.must_change_password })
      : json({ authenticated: false });
  }


  if (action === "login") {
    const secret = req.headers.get("x-management-ip-security-secret") ?? "";
    if (!(await trustedSecret(req))) return json({ error: "security_service_unavailable" }, 503);
    const ip = normalizeIp(req.headers.get("x-management-client-ip"));
    const ipHash = ip ? await sha(ip) : null;
    if (ipHash) {
      const { data: status, error: statusError } = await db.rpc("login_ip_status", { p_ip_hash: ipHash });
      if (statusError) return json({ error: "security_service_unavailable" }, 503);
      const row = Array.isArray(status) ? status[0] : status;
      if (row?.is_blocked && row.blocked_until) {
        const seconds = Math.max(1, Math.ceil((new Date(row.blocked_until).getTime()-Date.now())/1000));
        return json({ error:"ip_blocked", retryAfter:seconds }, 429);
      }
    }
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const { data: admin } = username
      ? await db.from("admins").select("*").eq("username", username).maybeSingle()
      : { data: null };
    if (!admin || !admin.is_active || (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) || !(await verifyPassword(password, admin.password_hash))) {
      if (admin) {
        const failed = (admin.failed_attempts ?? 0) + 1;
        await db.from("admins").update({ failed_attempts: failed, locked_until: failed >= 5 ? new Date(Date.now() + 900000).toISOString() : null }).eq("id", admin.id);
      }
      if (ip && ipHash) {
        const encrypted = await encryptIp(ip,secret);
        const { data: failure, error: failureError } = await db.rpc("record_login_ip_failure",{p_ip_hash:ipHash,p_ip_encrypted:encrypted});
        if (failureError) return json({error:"security_service_unavailable"},503);
        const row = Array.isArray(failure) ? failure[0] : failure;
        if (row?.is_blocked) await audit("login_ip_blocked",true,username||undefined,admin?.id,req,{failed_attempts:row.failed_attempts,blocked_until:row.blocked_until});
      }
      await audit("login", false, username || undefined, admin?.id, req);
      return json({ error: "invalid_credentials" }, 401);
    }
    await db.from("admins").update({ failed_attempts: 0, locked_until: null }).eq("id", admin.id);
    const token = randomToken();
    await db.from("sessions").insert({ admin_id: admin.id, token_hash: await sha(token), expires_at: new Date(Date.now() + 8 * 3600000).toISOString(), ...meta(req) });
    await audit("login", true, username, admin.id, req);
    return json({ success: true, sessionToken: token, username, role: admin.role, mustChangePassword: admin.must_change_password });
  }
;