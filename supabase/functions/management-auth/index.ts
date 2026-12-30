import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }).schema("management_private");
const encoder = new TextEncoder();
const ITERATIONS = 310000;
const MODULE_KEYS = ["organizations", "users", "monitoring", "portal", "settings", "excel", "audit"] as const;
type ModuleKey = typeof MODULE_KEYS[number];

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
async function getModulePermissions(admin: any): Promise<string[]> {
  if (isSuperAdmin(admin)) return [...MODULE_KEYS];
  const { data, error } = await db.from("admin_module_permissions").select("module_key").eq("admin_id", admin.id);
  if (error) throw new Error("permissions_unavailable");
  return (data ?? []).map((row: any) => row.module_key).filter((key: string) => (MODULE_KEYS as readonly string[]).includes(key));
}

function normalizeIp(value: string | null) {
  if (!value) return null;
  const raw=value.trim().replace(/^\[|\]$/g,"");
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(raw)) {
    const parts=raw.split(".").map(Number);
    return parts.every(n=>n>=0&&n<=255)?parts.join("."):null;
  }
  if (!raw.includes(":") || !/^[0-9a-f:]+$/i.test(raw)) return null;
  try { new URL("http://["+raw+"]"); return raw.toLowerCase(); } catch { return null; }
}
async function trustedSecret(req: Request) {
  const secret=req.headers.get("x-management-ip-security-secret")??"";
  const {data}=await db.from("security_config").select("value_hash").eq("config_key","login_ip_secret_sha256").maybeSingle();
  return !!secret&&!!data?.value_hash&&(await sha(secret))===data.value_hash;
}
async function encryptIp(ip:string,secret:string) {
  const rawKey=new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(secret)));
  const key=await crypto.subtle.importKey("raw",rawKey,"AES-GCM",false,["encrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,encoder.encode(ip));
  return b64(new Uint8Array([...iv,...new Uint8Array(cipher)]));
}
async function decryptIp(value:string,secret:string) {
  const bytes=unb64(value),iv=bytes.slice(0,12),cipher=bytes.slice(12);
  const rawKey=new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(secret)));
  const key=await crypto.subtle.importKey("raw",rawKey,"AES-GCM",false,["decrypt"]);
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv},key,cipher));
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
    if (!s) return json({ authenticated: false });
    try {
      return json({ authenticated: true, username: s.admin.username, role: s.admin.role, mustChangePassword: s.admin.must_change_password, permissions: await getModulePermissions(s.admin) });
    } catch {
      return json({ error: "permissions_unavailable" }, 503);
    }
  }


  if (action === "login") {
    // Production's legacy function has no IP-security secret configured. In that
    // environment retain account-level lockout; Preview still requires the
    // trusted secret and enforces the rolling IP block.
    const secret=req.headers.get("x-management-ip-security-secret")??"";
    const ipProtectionEnabled=Boolean(secret);
    if (ipProtectionEnabled && !(await trustedSecret(req))) return json({error:"security_service_unavailable"},503);
    const ip=ipProtectionEnabled ? normalizeIp(req.headers.get("x-management-client-ip")) : null;
    const ipHash=ip?await sha(ip):null;
    if(ipHash){
      const {data:status,error:statusError}=await db.rpc("login_ip_status",{p_ip_hash:ipHash});
      if(statusError)return json({error:"security_service_unavailable"},503);
      const row=Array.isArray(status)?status[0]:status;
      if(row?.is_blocked&&row.blocked_until){const seconds=Math.max(1,Math.ceil((new Date(row.blocked_until).getTime()-Date.now())/1000));return json({error:"ip_blocked",retryAfter:seconds},429);}
    }
    const username=typeof body.username==="string"?body.username.trim():"";
    const password=typeof body.password==="string"?body.password:"";
    const {data:admin}=username?await db.from("admins").select("*").eq("username",username).maybeSingle():{data:null};
    if(!admin||!admin.is_active||(admin.locked_until&&new Date(admin.locked_until).getTime()>Date.now())||!(await verifyPassword(password,admin.password_hash))){
      if(admin){const failed=(admin.failed_attempts??0)+1;await db.from("admins").update({failed_attempts:failed,locked_until:failed>=5?new Date(Date.now()+900000).toISOString():null}).eq("id",admin.id);}
      if(ip&&ipHash){
        const encrypted=await encryptIp(ip,secret);
        const {data:failure,error:failureError}=await db.rpc("record_login_ip_failure",{p_ip_hash:ipHash,p_ip_encrypted:encrypted});
        if(failureError)return json({error:"security_service_unavailable"},503);
        const row=Array.isArray(failure)?failure[0]:failure;
        if(row?.is_blocked)await audit("login_ip_blocked",true,username||undefined,admin?.id,req,{failed_attempts:row.failed_attempts,blocked_until:row.blocked_until});
      }
      await audit("login",false,username||undefined,admin?.id,req);
      return json({error:"invalid_credentials"},401);
    }
    await db.from("admins").update({failed_attempts:0,locked_until:null}).eq("id",admin.id);
    const token=randomToken();
    await db.from("sessions").insert({admin_id:admin.id,token_hash:await sha(token),expires_at:new Date(Date.now()+8*3600000).toISOString(),...meta(req)});
    await audit("login",true,username,admin.id,req);
    return json({success:true,sessionToken:token,username,role:admin.role,mustChangePassword:admin.must_change_password});
  }

  const s = await getSession(sessionToken);
  if (!s) return json({ error: "unauthorized" }, 401);

  if (action === "users-list") {
    const permissions = await getModulePermissions(s.admin);
    if (!isSuperAdmin(s.admin) && !permissions.includes("users")) return json({ error: "forbidden" }, 403);
    const { data: users, error } = await db.from("admins")
      .select("id,username,role,is_active,must_change_password,created_at")
      .order("created_at", { ascending: true });
    if (error) return json({ error: "service_unavailable" }, 503);
    const ids = (users ?? []).map((user: any) => user.id);
    const { data: grants, error: grantsError } = ids.length ? await db.from("admin_module_permissions").select("admin_id,module_key").in("admin_id", ids) : { data: [], error: null };
    if (grantsError) return json({ error: "service_unavailable" }, 503);
    const usersWithPermissions = (users ?? []).map((user: any) => ({ ...user, module_permissions: isSuperAdmin(user) ? [...MODULE_KEYS] : (grants ?? []).filter((grant: any) => grant.admin_id === user.id).map((grant: any) => grant.module_key) }));
    await audit("users_list", true, s.admin.username, s.admin.id, req);
    return json({ users: usersWithPermissions, canManageUsers: isSuperAdmin(s.admin) });
  }

  if (action === "users-create") {
    if (!isSuperAdmin(s.admin)) return json({ error: "forbidden" }, 403);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const requestedPermissions = Array.isArray(body.modulePermissions) ? body.modulePermissions : [];
    if (requestedPermissions.some((key: unknown) => typeof key !== "string" || !(MODULE_KEYS as readonly string[]).includes(key))) return json({ error: "invalid_module_permission" }, 400);
    const modulePermissions = [...new Set(requestedPermissions as string[])];
    if (!(username === "hd" || /^[a-z0-9._-]{3,32}$/.test(username)) || ["hd", "pwmgmt"].includes(username)) return json({ error: "username_invalid" }, 400);
    if (password.length < 12) return json({ error: "password_too_short" }, 400);
    const { data: existing } = await db.from("admins").select("id").ilike("username", username).maybeSingle();
    if (existing) return json({ error: "username_exists" }, 409);
    const { data: createdId, error } = await db.rpc("create_member_with_permissions", {
      p_username: username, p_password_hash: await hashPassword(password), p_module_keys: modulePermissions,
    });
    if (error) return json({ error: error.code === "23505" ? "username_exists" : "service_unavailable" }, error.code === "23505" ? 409 : 503);
    await audit("user_created", true, username, s.admin.id, req, { target_user_id: createdId, module_permissions: modulePermissions });
    return json({ success: true });
  }

  if (action === "users-update-permissions") {
    if (!isSuperAdmin(s.admin)) return json({ error: "forbidden" }, 403);
    const userId = typeof body.userId === "string" ? body.userId : "";
    const requested = Array.isArray(body.modulePermissions) ? body.modulePermissions : [];
    if (!userId) return json({ error: "invalid_request" }, 400);
    if (requested.some((key: unknown) => typeof key !== "string" || !(MODULE_KEYS as readonly string[]).includes(key))) return json({ error: "invalid_module_permission" }, 400);
    const modulePermissions = [...new Set(requested as string[])];
    const { data: target, error: targetError } = await db.from("admins").select("id,username,role").eq("id", userId).maybeSingle();
    if (targetError) return json({ error: "service_unavailable" }, 503);
    if (!target) return json({ error: "user_not_found" }, 404);
    if (isProtectedAccount(target)) return json({ error: "reserved_account" }, 403);
    const { data: previous, error: previousError } = await db.from("admin_module_permissions").select("module_key").eq("admin_id", userId);
    if (previousError) return json({ error: "service_unavailable" }, 503);
    const { data: updated, error } = await db.rpc("set_admin_module_permissions", { p_admin_id: userId, p_module_keys: modulePermissions });
    if (error || updated !== true) return json({ error: error?.message?.includes("reserved_account") ? "reserved_account" : "service_unavailable" }, 503);
    await audit("user_permissions_updated", true, s.admin.username, s.admin.id, req, {
      target_user_id: userId, target_username: target.username,
      previous_permissions: (previous ?? []).map((row: any) => row.module_key), new_permissions: modulePermissions,
    });
    return json({ success: true, modulePermissions });
  }

  if (action === "users-reset-password") {
    if (!isSuperAdmin(s.admin)) return json({ error: "forbidden" }, 403);
    const userId = typeof body.userId === "string" ? body.userId : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (newPassword.length < 12) return json({ error: "password_too_short" }, 400);
    const { data: target } = await db.from("admins").select("id,username,role").eq("id", userId).maybeSingle();
    if (!target) return json({ error: "user_not_found" }, 404);
    if (target.role === "super_admin" || ["hd", "pwmgmt"].includes(target.username)) return json({ error: "reserved_account" }, 403);
    const { error } = await db.from("admins").update({
      password_hash: await hashPassword(newPassword), must_change_password: true,
      failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString(),
    }).eq("id", userId);
    if (error) return json({ error: "service_unavailable" }, 503);
    await db.from("sessions").update({ revoked_at: new Date().toISOString() }).eq("admin_id", userId).is("revoked_at", null);
    await audit("user_password_reset", true, target.username, s.admin.id, req);
    return json({ success: true });
  }

  if (action === "users-deactivate") {
    if (!isSuperAdmin(s.admin)) return json({ error: "forbidden" }, 403);
    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) return json({ error: "invalid_request" }, 400);
    const { data: target, error: targetError } = await db.from("admins")
      .select("id,username,role,is_active").eq("id", userId).maybeSingle();
    if (targetError) return json({ error: "service_unavailable" }, 503);
    if (!target) return json({ error: "user_not_found" }, 404);
    if (isProtectedAccount(target)) return json({ error: "reserved_account" }, 403);
    const now = new Date().toISOString();
    const { error: updateError } = await db.from("admins")
      .update({ is_active: false, updated_at: now }).eq("id", userId);
    if (updateError) return json({ error: "service_unavailable" }, 503);
    const { error: revokeError } = await db.from("sessions")
      .update({ revoked_at: now }).eq("admin_id", userId).is("revoked_at", null);
    if (revokeError) {
      await audit("user_deactivated", false, s.admin.username, s.admin.id, req, {
        target_user_id: userId, target_username: target.username, reason: "session_revocation_failed",
      });
      return json({ error: "service_unavailable" }, 503);
    }
    await audit("user_deactivated", true, s.admin.username, s.admin.id, req, {
      target_user_id: userId, target_username: target.username,
    });
    return json({ success: true });
  }

  if (action === "users-activate") {
    if (!isSuperAdmin(s.admin)) return json({ error: "forbidden" }, 403);
    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) return json({ error: "invalid_request" }, 400);
    const { data: target, error: targetError } = await db.from("admins")
      .select("id,username,role,is_active").eq("id", userId).maybeSingle();
    if (targetError) return json({ error: "service_unavailable" }, 503);
    if (!target) return json({ error: "user_not_found" }, 404);
    if (isProtectedAccount(target)) return json({ error: "reserved_account" }, 403);
    const now = new Date().toISOString();
    // Invalidate any stale session before restoring login access.
    const { error: revokeError } = await db.from("sessions")
      .update({ revoked_at: now }).eq("admin_id", userId).is("revoked_at", null);
    if (revokeError) return json({ error: "service_unavailable" }, 503);
    const { error: updateError } = await db.from("admins")
      .update({ is_active: true, updated_at: now }).eq("id", userId);
    if (updateError) return json({ error: "service_unavailable" }, 503);
    await audit("user_activated", true, s.admin.username, s.admin.id, req, {
      target_user_id: userId, target_username: target.username,
    });
    return json({ success: true });
  }

  if (action === "users-delete") {
    if (!isSuperAdmin(s.admin)) return json({ error: "forbidden" }, 403);
    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) return json({ error: "invalid_request" }, 400);
    const { data: target, error: targetError } = await db.from("admins")
      .select("id,username,role").eq("id", userId).maybeSingle();
    if (targetError) return json({ error: "service_unavailable" }, 503);
    if (!target) return json({ error: "user_not_found" }, 404);
    if (isProtectedAccount(target)) return json({ error: "reserved_account" }, 403);
    // sessions cascade and audit_logs.admin_id becomes NULL by verified FK rules.
    // The historical audit rows and their recorded usernames remain intact.
    const { data: deleted, error: deleteError } = await db.from("admins")
      .delete().eq("id", userId).select("id").maybeSingle();
    if (deleteError) return json({ error: "service_unavailable" }, 503);
    if (!deleted) return json({ error: "user_not_found" }, 404);
    await audit("user_deleted", true, s.admin.username, s.admin.id, req, {
      target_user_id: userId, target_username: target.username,
    });
    return json({ success: true });
  }


  if (action === "security-blocks-list") {
    if(!isSuperAdmin(s.admin))return json({error:"forbidden"},403);
    const secret=req.headers.get("x-management-ip-security-secret")??"";
    if(!(await trustedSecret(req)))return json({error:"security_service_unavailable"},503);
    const {count:activeCount,error:countError}=await db.from("login_ip_blocks").select("id",{count:"exact",head:true}).is("unblocked_at",null).gt("blocked_until",new Date().toISOString());
    if(countError)return json({error:"service_unavailable"},503);
    const {data:blocks,error}=await db.from("login_ip_blocks").select("id,ip_encrypted,blocked_at,blocked_until,failed_attempts,unblocked_at,unblocked_by_username").order("blocked_at",{ascending:false}).limit(200);
    if(error)return json({error:"service_unavailable"},503);
    const items=[];
    for(const block of blocks??[]){let ip="IP نامشخص";try{ip=await decryptIp(block.ip_encrypted,secret);}catch{ip="خطا در رمزگشایی";}items.push({...block,ip,is_active:!block.unblocked_at&&new Date(block.blocked_until).getTime()>Date.now()});}
    await audit("security_blocks_list",true,s.admin.username,s.admin.id,req);
    return json({blocks:items,activeCount:activeCount??0});
  }
  if (action === "security-block-unblock") {
    if(!isSuperAdmin(s.admin))return json({error:"forbidden"},403);
    const id=typeof body.blockId==="string"?body.blockId:"";
    if(!id)return json({error:"invalid_request"},400);
    const {data:target}=await db.from("login_ip_blocks").select("id,ip_hash").eq("id",id).maybeSingle();
    if(!target)return json({error:"block_not_found"},404);
    const {data:ok,error}=await db.rpc("unblock_login_ip",{p_id:id,p_admin_id:s.admin.id,p_admin_username:s.admin.username});
    if(error)return json({error:"service_unavailable"},503);
    if(!ok)return json({error:"block_not_active"},409);
    await audit("login_ip_unblocked",true,s.admin.username,s.admin.id,req,{block_id:id,ip_hash:target.ip_hash});
    return json({success:true});
  }

  if (action === "change-password") {
    const { currentPassword, newPassword } = body;
    if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 12) return json({ error: "password_too_short" }, 400);
    const { data: admin } = await db.from("admins").select("password_hash").eq("id", s.admin.id).single();
    if (!admin || !(await verifyPassword(currentPassword, admin.password_hash))) {
      await audit("password_change", false, s.admin.username, s.admin.id, req);
      return json({ error: "current_password_incorrect" }, 400);
    }
    const { error } = await db.from("admins").update({
      password_hash: await hashPassword(newPassword), must_change_password: false, updated_at: new Date().toISOString(),
    }).eq("id", s.admin.id);
    if (error) return json({ error: "password_update_failed" }, 503);
    await audit("password_change", true, s.admin.username, s.admin.id, req);
    return json({ success: true });
  }

  if (action === "logout") {
    await db.from("sessions").update({ revoked_at: new Date().toISOString() }).eq("id", s.id);
    await audit("logout", true, s.admin.username, s.admin.id, req);
    return json({ success: true });
  }

  return json({ error: "unknown_action" }, 400);
});