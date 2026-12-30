import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const DATA_PROJECT_REF = "ztytinfdedywddsdbyit";
const AUTH_FUNCTION_URL = "https://hcvohrnbsqhhoidkggyn.supabase.co/functions/v1/management-auth";
const AUTH_PUBLISHABLE_KEY = "sb_publishable_9nN1g4ZKHRIdORvCwcCuSg_uo6AU3ix";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }).schema("management_data");
const tableMap: Record<string, string> = { organizations: "organizations", assets: "assets", printers: "printers", sheets: "service_sheets", services: "services", accounts: "service_accounts", organization_files: "organization_files" };
const fields: Record<string, string[]> = {
  organizations: ["name", "slug", "company_code", "notes", "is_active"],
  assets: ["owner", "internal_user_id", "device_type", "has_critical_notes", "critical_notes", "hostname", "motherboard", "cpu", "ram", "storage", "gpu", "peripherals", "monitor", "notes"],
  printers: ["name", "model", "cartridge_model", "device_type", "connection", "network_address", "host_computer", "sharing", "printing", "scanning", "notes_enabled", "notes"],
  sheets: ["title", "sort_order"], services: ["name", "address", "url", "ip", "owner", "notes", "sort_order"], accounts: ["username", "role", "notes", "sort_order"],
};
function json(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } }); }
function toB64(bytes: Uint8Array) { let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary); }
function fromB64(value: string) { return Uint8Array.from(atob(value), (char) => char.charCodeAt(0)); }
async function encryptionKey() {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"); if (!secret) throw new Error("DATA_SERVICE_NOT_CONFIGURED");
  const material = new TextEncoder().encode(secret + ":" + DATA_PROJECT_REF + ":service-access-passwords:v1");
  const digest = await crypto.subtle.digest("SHA-256", material);
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function encryptPassword(password: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12)); const key = await encryptionKey();
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(password));
  return { password_ciphertext: toB64(new Uint8Array(ciphertext)), password_iv: toB64(iv) };
}
async function decryptPassword(ciphertext: string | null, iv: string | null) {
  if (!ciphertext || !iv) return ""; const key = await encryptionKey();
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return new TextDecoder().decode(clear);
}
async function validateAdmin(sessionToken: string) {
  if (!sessionToken) return null;
  const response = await fetch(AUTH_FUNCTION_URL, { method: "POST", headers: { "content-type": "application/json", apikey: AUTH_PUBLISHABLE_KEY }, body: JSON.stringify({ action: "session", sessionToken }) });
  if (!response.ok) return null;
  const session = await response.json().catch(() => null);
  if (!session?.authenticated || session.mustChangePassword || typeof session.username !== "string") return null;
  const isSuperAdmin = session.role === "super_admin" || ["hd", "pwmgmt"].includes(session.username.toLowerCase());
  const canManageOrganizations = Array.isArray(session.permissions) && session.permissions.includes("organizations");
  if (!isSuperAdmin && !canManageOrganizations) return null;
  return session.username as string;
}
async function writeAudit(actor: string, organizationId: string | null, eventType: string, entityType: string, entityId: string | null, changedFields: string[] = []) {
  await db.from("audit_events").insert({ actor, organization_id: organizationId, event_type: eventType, entity_type: entityType, entity_id: entityId, details: { changed_fields: changedFields } });
}

const FILE_BUCKET = "organization-files";
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const FILE_TYPES: Record<string, string[]> = {
  json: ["application/json", "text/json"], xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  xls: ["application/vnd.ms-excel", "application/octet-stream"], csv: ["text/csv", "application/csv", "application/vnd.ms-excel"],
  pdf: ["application/pdf"], docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  doc: ["application/msword", "application/octet-stream"], pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  ppt: ["application/vnd.ms-powerpoint", "application/octet-stream"], txt: ["text/plain"], png: ["image/png"], jpg: ["image/jpeg"], jpeg: ["image/jpeg"],
};
function safeFileName(value: unknown) {
  const name = String(value ?? "").split(/[\\/]/).pop() ?? "";
  return name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[<>:"|?*]/g, "_").trim().slice(0, 160);
}
function validFileMeta(name: unknown, mime: unknown, size: unknown, category: unknown) {
  const displayName = safeFileName(name), extension = displayName.split(".").pop()?.toLowerCase() ?? "";
  const allowed = FILE_TYPES[extension], contentType = String(mime ?? "").toLowerCase(), bytes = Number(size);
  const categories = ["itam", "service-access", "network", "server", "other"];
  return Boolean(displayName && allowed && (!contentType || allowed.includes(contentType) || contentType === "application/octet-stream") &&
    Number.isFinite(bytes) && bytes > 0 && bytes <= MAX_FILE_BYTES && categories.includes(String(category)));
}
\nfunction pickAllowed(entity: string, payload: Record<string, unknown>) {
  const result: Record<string, unknown> = {}; for (const field of fields[entity] ?? []) if (Object.prototype.hasOwnProperty.call(payload, field)) result[field] = payload[field]; return result;
}
async function serviceBelongsToOrg(serviceId: string, organizationId: string) {
  const { data } = await db.from("services").select("id").eq("id", serviceId).eq("organization_id", organizationId).maybeSingle();
  return Boolean(data);
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body: any; try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const actor = await validateAdmin(typeof body.sessionToken === "string" ? body.sessionToken : "");
  if (!actor) return json({ error: "unauthorized" }, 401);
  const entity = String(body.entity ?? ""), action = String(body.action ?? ""), table = tableMap[entity];
  const fileActions = ["file-list", "file-create-upload", "file-finalize-upload", "file-download", "file-rename", "file-delete"];
  const validAction = fileActions.includes(action) ? entity === "organization_files" : ["list", "save", "delete"].includes(action) && Boolean(table) && entity !== "organization_files";
  if (!validAction) return json({ error: "invalid_action" }, 400);
  try {
    const organizationId = typeof body.organizationId === "string" ? body.organizationId : null;
    if (action.startsWith("file-")) {
      if (!organizationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) return json({ error: "organization_required" }, 400);
      const { data: organization, error: organizationError } = await db.from("organizations").select("id").eq("id", organizationId).maybeSingle();
      if (organizationError || !organization) return json({ error: "organization_not_found" }, 404);
      if (action === "file-list") {
        const { data, error } = await db.from("organization_files").select("id,organization_id,display_name,category,mime_type,size_bytes,created_by,created_at,updated_at").eq("organization_id", organizationId).order("created_at", { ascending: false });
        if (error) return json({ error: "file_list_failed" }, 503);
        await writeAudit(actor, organizationId, "file_list", "organization_files", null, []);
        return json({ data: data ?? [] });
      }
      if (action === "file-create-upload") {
        const name = safeFileName(body.fileName), mimeType = String(body.mimeType ?? "application/octet-stream"), sizeBytes = Number(body.sizeBytes), category = String(body.category ?? "other");
        if (!validFileMeta(name, mimeType, sizeBytes, category)) return json({ error: "invalid_file" }, 400);
        const fileId = crypto.randomUUID(), objectPath = organizationId + "/" + fileId + "-" + name;
        const { data, error } = await db.storage.from(FILE_BUCKET).createSignedUploadUrl(objectPath);
        if (error || !data?.token) return json({ error: "upload_url_failed" }, 503);
        const baseUrl = Deno.env.get("SUPABASE_URL")!;
        const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
        return json({ data: { fileId, objectPath, token: data.token, uploadUrl: baseUrl + "/storage/v1/object/upload/sign/" + FILE_BUCKET + "/" + encodedPath + "?token=" + encodeURIComponent(data.token) } });
      }
      if (action === "file-finalize-upload") {
        const fileId = String(body.fileId ?? ""), objectPath = String(body.objectPath ?? ""), name = safeFileName(body.fileName);
        const mimeType = String(body.mimeType ?? "application/octet-stream"), sizeBytes = Number(body.sizeBytes), category = String(body.category ?? "other");
        if (!/^[0-9a-f-]{36}$/i.test(fileId) || objectPath !== organizationId + "/" + fileId + "-" + name || !validFileMeta(name, mimeType, sizeBytes, category)) return json({ error: "invalid_file" }, 400);
        const { data: objects, error: listError } = await db.storage.from(FILE_BUCKET).list(organizationId, { search: fileId + "-" });
        const stored = objects?.find((item: any) => item.name === fileId + "-" + name);
        const actualSize = Number(stored?.metadata?.size ?? 0);
        const actualMime = String(stored?.metadata?.mimetype ?? "");
        if (listError || !stored || !Number.isFinite(actualSize) || actualSize !== sizeBytes || actualSize <= 0 || actualSize > MAX_FILE_BYTES || (actualMime && actualMime !== mimeType)) return json({ error: "uploaded_file_not_found" }, 400);
        const { data, error } = await db.from("organization_files").insert({ id: fileId, organization_id: organizationId, object_path: objectPath, display_name: name, category, mime_type: mimeType, size_bytes: actualSize, created_by: actor }).select("id,organization_id,display_name,category,mime_type,size_bytes,created_by,created_at,updated_at").single();
        if (error || !data) return json({ error: "file_register_failed" }, 400);
        await writeAudit(actor, organizationId, "file_upload", "organization_files", fileId, ["display_name", "category", "mime_type", "size_bytes"]);
        return json({ data });
      }
      const fileId = String(body.id ?? "");
      if (!fileId) return json({ error: "file_id_required" }, 400);
      const { data: fileRow, error: fileError } = await db.from("organization_files").select("*").eq("id", fileId).eq("organization_id", organizationId).maybeSingle();
      if (fileError || !fileRow) return json({ error: "not_found" }, 404);
      if (action === "file-download") {
        const { data, error } = await db.storage.from(FILE_BUCKET).createSignedUrl(fileRow.object_path, 60, { download: fileRow.display_name });
        if (error || !data?.signedUrl) return json({ error: "file_download_failed" }, 503);
        await writeAudit(actor, organizationId, "file_download", "organization_files", fileId, []);
        return json({ data: { signedUrl: data.signedUrl } });
      }
      if (action === "file-rename") {
        const displayName = safeFileName(body.displayName);
        const oldExtension = fileRow.display_name.split(".").pop()?.toLowerCase();
        const newExtension = displayName.split(".").pop()?.toLowerCase();
        if (!displayName || !displayName.includes(".") || oldExtension !== newExtension) return json({ error: "invalid_file_name" }, 400);
        const { data, error } = await db.from("organization_files").update({ display_name: displayName, updated_at: new Date().toISOString() }).eq("id", fileId).eq("organization_id", organizationId).select("id,organization_id,display_name,category,mime_type,size_bytes,created_by,created_at,updated_at").single();
        if (error || !data) return json({ error: "file_rename_failed" }, 400);
        await writeAudit(actor, organizationId, "file_rename", "organization_files", fileId, ["display_name"]);
        return json({ data });
      }
      if (action === "file-delete") {
        const { error: storageError } = await db.storage.from(FILE_BUCKET).remove([fileRow.object_path]);
        if (storageError) return json({ error: "file_storage_delete_failed" }, 503);
        const { error } = await db.from("organization_files").delete().eq("id", fileId).eq("organization_id", organizationId);
        if (error) return json({ error: "file_delete_failed" }, 503);
        await writeAudit(actor, organizationId, "file_delete", "organization_files", fileId);
        return json({ success: true });
      }
    }
    if (action === "list") {
      let query: any = db.from(table).select("*");
      if (entity === "organizations") query = query.order("name", { ascending: true });
      else {
        if (!organizationId) return json({ error: "organization_required" }, 400);
        if (entity === "accounts") {
          const serviceId = typeof body.serviceId === "string" ? body.serviceId : "";
          if (!await serviceBelongsToOrg(serviceId, organizationId)) return json({ error: "not_found" }, 404);
          query = query.eq("service_id", serviceId).order("sort_order", { ascending: true });
        } else {
          query = query.eq("organization_id", organizationId);
          if (entity === "sheets" || entity === "services") query = query.order("sort_order", { ascending: true });
          else query = query.order("created_at", { ascending: false });
        }
      }
      const { data, error } = await query;
      if (error) return json({ error: "database_error" }, 503);
      if (entity === "accounts") {
        const safe = await Promise.all((data ?? []).map(async (row: any) => ({ ...row, password: await decryptPassword(row.password_ciphertext, row.password_iv), password_ciphertext: undefined, password_iv: undefined })));
        return json({ data: safe });
      }
      return json({ data: data ?? [] });
    }
    if (action === "save") {
      const payload = body.payload && typeof body.payload === "object" ? body.payload as Record<string, unknown> : {};
      let row = pickAllowed(entity, payload);
      if (entity === "organizations") {
        if (typeof row.name !== "string" || !row.name.trim()) return json({ error: "name_required" }, 400);
        if (typeof row.slug !== "string" || !row.slug.trim()) row.slug = String(row.name).trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, "-").replace(/^-|-$/g, "") || crypto.randomUUID();
      } else {
        if (!organizationId) return json({ error: "organization_required" }, 400);
        if (entity !== "accounts") row.organization_id = organizationId;
      }
      if (entity === "sheets" && typeof row.title !== "string") return json({ error: "title_required" }, 400);
      if (entity === "services") {
        const sheetId = typeof payload.sheet_id === "string" ? payload.sheet_id : "";
        const { data: parent } = await db.from("service_sheets").select("id").eq("id", sheetId).eq("organization_id", organizationId).maybeSingle();
        if (!parent) return json({ error: "sheet_not_found" }, 400);
        row.sheet_id = sheetId;
      }
      if (entity === "accounts") {
        const serviceId = typeof payload.service_id === "string" ? payload.service_id : "";
        if (!await serviceBelongsToOrg(serviceId, organizationId!)) return json({ error: "service_not_found" }, 400);
        row.service_id = serviceId;
        if (typeof payload.password === "string" && payload.password.length > 0) Object.assign(row, await encryptPassword(payload.password));
      }
      row.updated_by = actor; row.updated_at = new Date().toISOString();
      const id = typeof payload.id === "string" ? payload.id : null;
      let saved: any, error: any;
      if (id) {
        let update: any = db.from(table).update(row).eq("id", id);
        if (entity === "accounts") update = update.eq("service_id", payload.service_id);
        else if (entity !== "organizations") update = update.eq("organization_id", organizationId);
        ({ data: saved, error } = await update.select("*").maybeSingle());
        if (!error && !saved) {
          const restored = await db.from(table).insert({ ...row, id }).select("*").single();
          saved = restored.data; error = restored.error;
        }
      } else {
        row.created_by = actor;
        const result = await db.from(table).insert(row).select("*").single(); saved = result.data; error = result.error;
      }
      if (error || !saved) return json({ error: "save_failed" }, 400);
      await writeAudit(actor, entity === "organizations" ? saved.id : organizationId, id ? "update" : "create", entity, saved.id, Object.keys(row).filter((key) => !["updated_at", "created_at", "password_ciphertext", "password_iv"].includes(key)));
      if (entity === "accounts") return json({ data: { ...saved, password: typeof payload.password === "string" ? payload.password : "", password_ciphertext: undefined, password_iv: undefined } });
      return json({ data: saved });
    }
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return json({ error: "id_required" }, 400);
    let remove: any = db.from(table).delete().eq("id", id);
    if (entity !== "organizations") {
      if (!organizationId) return json({ error: "organization_required" }, 400);
      if (entity === "accounts") {
        const serviceId = typeof body.serviceId === "string" ? body.serviceId : "";
        if (!await serviceBelongsToOrg(serviceId, organizationId)) return json({ error: "not_found" }, 404);
        remove = remove.eq("service_id", serviceId);
      } else remove = remove.eq("organization_id", organizationId);
    }
    if (entity === "organizations") {\n      const { data: fileRows } = await db.from("organization_files").select("object_path").eq("organization_id", id);\n      const paths = (fileRows ?? []).map((item: any) => item.object_path).filter(Boolean);\n      if (paths.length) { const { error: storageError } = await db.storage.from(FILE_BUCKET).remove(paths); if (storageError) return json({ error: "organization_files_delete_failed" }, 503); }\n    }\n    const { data: deleted, error } = await remove.select("id").maybeSingle();
    if (error || !deleted) return json({ error: "delete_failed" }, 404);
    await writeAudit(actor, entity === "organizations" ? id : organizationId, "delete", entity, id);
    return json({ success: true });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
});