import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } }).schema("management_private");
const encoder = new TextEncoder();
const ITERATIONS = 310_000;
const SESSION_HOURS = 8;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function fromHex(value: string) {
  return new Uint8Array(value.match(/.{1,2}/g)?.map((part) => parseInt(part, 16)) ?? []);
}
function toBase64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes));
}
function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
async function sha256(value: string) {
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
async function passwordHash(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}
async function verifyPassword(password: string, stored: string) {
  const [scheme, count, saltText, hashText] = stored.split("$");
  if (scheme !== "pbkdf2" || !count || !saltText || !hashText) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: fromBase64(saltText), iterations: Number(count), hash: "SHA-256" }, key, 256);
  const actual = new Uint8Array(bits);
  const expected = fromBase64(hashText);
  return actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}
function randomToken() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}
function requestMeta(req: Request) {
  return {
    user_agent: req.headers.get("user-agent")?.slice(0, 500) ?? null,
    ip_address: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  };
}
async function audit(event_type: string, success: boolean, username?: string, admin_id?: string, req?: Request) {
  const meta = req ? requestMeta(req) : { user_agent: null, ip_address: null };
  await db.from("audit_logs").insert({ event_type, success, username: username ?? null, admin_id: admin_id ?? null, user_agent: meta.user_agent, ip_address: meta.ip_address });
}
async function sessionFor(token: string) {
  if (!token) return null;
  const tokenHash = await sha256(token);
  const { data } = await db.from("sessions")
    .select("id,admin_id,expires_at,revoked_at,admins!inner(id,username,role,must_change_password,is_active)")
    .eq("token_hash", tokenHash).is("revoked_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!data || !data.admins || !(data.admins as any).is_active) return null;
  return { sessionId: data.id, admin: data.admins as any };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const action = body?.action;

  if (action === "status") {
    const { count, error } = await db.from("admins").select("id", { count: "exact", head: true });
    if (error) return json({ error: "service_unavailable" }, 503);
    return json({ setupRequired: count === 0 });
  }

  if (action === "bootstrap") {
    const { token, hdPassword, pwmgmtPassword } = body;
    if (typeof token !== "string" || typeof hdPassword !== "string" || typeof pwmgmtPassword !== "string") return json({ error: "invalid_request" }, 400);
    if (hdPassword.length < 12 || pwmgmtPassword.length < 12) return json({ error: "password_too_short" }, 400);
    const tokenHash = await sha256(token);
    const [hdHash, pwHash] = await Promise.all([passwordHash(hdPassword), passwordHash(pwmgmtPassword)]);
    const { data, error } = await db.rpc("bootstrap_admins", { p_token_hash: tokenHash, p_hd_hash: hdHash, p_pwmgmt_hash: pwHash });
    if (error || data !== true) return json({ error: "setup_unavailable" }, 409);
    await db.from("admins").update({ role: "super_admin" }).in("username", ["hd", "pwmgmt"]);
    await audit("bootstrap_completed", true, "hd", undefined, req);
    await audit("bootstrap_completed", true, "pwmgmt", undefined, req);
    return json({ success: true });
  }

  const token = typeof body?.sessionToken === "string" ? body.sessionToken : "";
  if (action === "session") {
    const session = await sessionFor(token);
    if (!session) return json({ authenticated: false });
    return json({ authenticated: true, username: session.admin.username, mustChangePassword: session.admin.must_change_password });
  }

  if (action === "login") {
    const username = typeof body.username === "string" ? body.username : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!username || !password) {
      await audit("login", false, username || undefined, undefined, req);
      return json({ error: "invalid_credentials" }, 401);
    }
    const { data: admin } = await db.from("admins").select("*").eq("username", username).maybeSingle();
    if (!admin || !admin.is_active || (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) || !(await verifyPassword(password, admin.password_hash))) {
      if (admin) {
        const failed = (admin.failed_attempts ?? 0) + 1;
        await db.from("admins").update({ failed_attempts: failed, locked_until: failed >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null }).eq("id", admin.id);
      }
      await audit("login", false, username, admin?.id, req);
      return json({ error: "invalid_credentials" }, 401);
    }
    await db.from("admins").update({ failed_attempts: 0, locked_until: null }).eq("id", admin.id);
    const sessionToken = randomToken();
    await db.from("sessions").insert({
      admin_id: admin.id, token_hash: await sha256(sessionToken),
      expires_at: new Date(Date.now() + SESSION_HOURS * 60 * 60_000).toISOString(),
      ...requestMeta(req),
    });
    await audit("login", true, username, admin.id, req);
    return json({ success: true, sessionToken, username, role: admin.role ?? (["hd", "pwmgmt"].includes(username) ? "super_admin" : "member"), mustChangePassword: admin.must_change_password });
  }

  const session = await sessionFor(token);
  if (!session) return json({ error: "unauthorized" }, 401);

  const isSuperAdmin = session.admin.role === "super_admin" || ["hd", "pwmgmt"].includes(session.admin.username);

  if (action === "users-list") {
    if (!isSuperAdmin) return json({ error: "forbidden" }, 403);
    const { data: users, error } = await db.from("admins")
      .select("id,username,role,is_active,must_change_password,created_at")
      .order("created_at", { ascending: true });
    if (error) return json({ error: "service_unavailable" }, 503);
    await audit("users_list", true, session.admin.username, session.admin.id, req);
    return json({ users: users ?? [] });
  }

  if (action === "users-create") {
    if (!isSuperAdmin) return json({ error: "forbidden" }, 403);
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[A-Za-z0-9._-]{3,32}$/.test(username) || ["hd", "pwmgmt"].includes(username.toLowerCase())) return json({ error: "username_invalid" }, 400);
    if (password.length < 12) return json({ error: "password_too_short" }, 400);
    const { data: existing } = await db.from("admins").select("id").ilike("username", username).maybeSingle();
    if (existing) return json({ error: "username_exists" }, 409);
    const { error } = await db.from("admins").insert({
      username, password_hash: await passwordHash(password), role: "member",
      must_change_password: true, is_active: true, failed_attempts: 0,
    });
    if (error) return json({ error: error.code === "23505" ? "username_exists" : "service_unavailable" }, error.code === "23505" ? 409 : 503);
    await audit("user_created", true, username, session.admin.id, req);
    return json({ success: true });
  }

  if (action === "users-reset-password") {
    if (!isSuperAdmin) return json({ error: "forbidden" }, 403);
    const userId = typeof body.userId === "string" ? body.userId : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (newPassword.length < 12) return json({ error: "password_too_short" }, 400);
    const { data: target } = await db.from("admins").select("id,username,role").eq("id", userId).maybeSingle();
    if (!target) return json({ error: "user_not_found" }, 404);
    if (target.role === "super_admin" || ["hd", "pwmgmt"].includes(target.username)) return json({ error: "reserved_account" }, 403);
    const { error } = await db.from("admins").update({
      password_hash: await passwordHash(newPassword), must_change_password: true,
      failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString(),
    }).eq("id", userId);
    if (error) return json({ error: "service_unavailable" }, 503);
    await db.from("sessions").update({ revoked_at: new Date().toISOString() }).eq("admin_id", userId).is("revoked_at", null);
    await audit("user_password_reset", true, target.username, session.admin.id, req);
    return json({ success: true });
  }

  if (action === "change-password") {
    const { currentPassword, newPassword } = body;
    if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 12) return json({ error: "password_too_short" }, 400);
    const { data: admin } = await db.from("admins").select("password_hash").eq("id", session.admin.id).single();
    if (!admin || !(await verifyPassword(currentPassword, admin.password_hash))) {
      await audit("password_change", false, session.admin.username, session.admin.id, req);
      return json({ error: "current_password_incorrect" }, 400);
    }
    await db.from("admins").update({ password_hash: await passwordHash(newPassword), must_change_password: false, updated_at: new Date().toISOString() }).eq("id", session.admin.id);
    await audit("password_change", true, session.admin.username, session.admin.id, req);
    return json({ success: true });
  }

  if (action === "logout") {
    await db.from("sessions").update({ revoked_at: new Date().toISOString() }).eq("id", session.sessionId);
    await audit("logout", true, session.admin.username, session.admin.id, req);
    return json({ success: true });
  }

  return json({ error: "unknown_action" }, 400);
});
