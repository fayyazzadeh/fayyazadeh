const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ITERATIONS = 310000;

function isRecord(value) { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }
function isUuid(value) { return typeof value === "string" && UUID_PATTERN.test(value); }
function makeId(value) { return isUuid(value) ? value : crypto.randomUUID(); }
function bytesFromBase64(value) {
  if (typeof value !== "string" || !value || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error("فایل پشتیبان رمزگذاری‌شده معتبر نیست.");
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}
function arrayBuffer(bytes) { const copy = new Uint8Array(bytes.byteLength); copy.set(bytes); return copy.buffer; }

function mapItamAsset(row) {
  if (!isRecord(row)) throw new Error("ساختار فایل پشتیبان ITAM معتبر نیست.");
  const result = {
    owner: String(row.owner ?? ""), internal_user_id: String(row.internalUserId ?? row.internal_user_id ?? ""),
    device_type: ["PC", "Laptop", "All In One"].includes(String(row.deviceType ?? row.device_type)) ? String(row.deviceType ?? row.device_type) : "PC",
    has_critical_notes: Boolean(row.hasCriticalNotes ?? row.has_critical_notes),
    critical_notes: String(row.criticalNotes ?? row.critical_notes ?? ""), hostname: String(row.hostname ?? ""),
    motherboard: String(row.motherboard ?? ""), cpu: String(row.cpu ?? ""), ram: String(row.ram ?? ""),
    storage: String(row.storage ?? ""), gpu: String(row.gpu ?? ""), peripherals: String(row.peripherals ?? ""),
    monitor: String(row.monitor ?? ""), notes: String(row.notes ?? ""),
  };
  if (isUuid(row.id)) result.id = row.id;
  return result;
}
function mapItamPrinter(row) {
  if (!isRecord(row)) throw new Error("ساختار فایل پشتیبان پرینترها معتبر نیست.");
  const result = {
    name: String(row.name ?? ""), model: String(row.model ?? ""), cartridge_model: String(row.cartridgeModel ?? row.cartridge_model ?? ""),
    device_type: String(row.deviceType ?? row.device_type ?? ""), connection: String(row.connection ?? ""),
    network_address: String(row.networkAddress ?? row.network_address ?? ""), host_computer: String(row.hostComputer ?? row.host_computer ?? ""),
    sharing: String(row.sharing ?? ""), printing: String(row.printing ?? ""), scanning: String(row.scanning ?? ""),
    notes_enabled: Boolean(row.notesEnabled ?? row.notes_enabled), notes: String(row.notes ?? ""),
  };
  if (isUuid(row.id)) result.id = row.id;
  return result;
}

function normalizeServiceAccess(payload) {
  if (!Array.isArray(payload.sheets) || !isRecord(payload.data)) throw new Error("ساختار فایل پشتیبان Service Access معتبر نیست.");
  if (!payload.sheets.length) throw new Error("فایل پشتیبان فاقد شیت معتبر است.");
  const idMap = new Map();
  const sheets = payload.sheets.map((sheet, index) => {
    if (!isRecord(sheet) || typeof sheet.name !== "string" || !sheet.name.trim()) throw new Error("شیت معتبر در فایل پشتیبان پیدا نشد.");
    const id = makeId(sheet.id);
    if (typeof sheet.id === "string") idMap.set(sheet.id, id);
    return { id, title: sheet.name.trim().slice(0, 120), sort_order: index };
  });
  const services = [], accounts = [];
  for (const [sheetIndex, originalSheet] of payload.sheets.entries()) {
    const sourceId = String(originalSheet.id ?? "");
    const sheetId = idMap.get(sourceId) ?? sheets[sheetIndex].id;
    const records = payload.data[sourceId] ?? payload.data[sheets[sheetIndex].id] ?? [];
    if (!Array.isArray(records)) throw new Error("ساختار اطلاعات یکی از شیت‌ها معتبر نیست.");
    for (const [serviceIndex, record] of records.entries()) {
      if (!isRecord(record)) throw new Error("ساختار یکی از سرویس‌ها معتبر نیست.");
      const serviceId = makeId(record.id);
      services.push({
        id: serviceId, sheet_id: sheetId, name: String(record.name ?? ""),
        address: String(record.address ?? ""), url: String(record.url ?? ""), ip: String(record.ip ?? ""),
        owner: String(record.owner ?? ""), notes: String(record.notes ?? ""), sort_order: serviceIndex,
      });
      if (Array.isArray(record.accounts)) {
        for (const [accountIndex, account] of record.accounts.entries()) {
          if (!isRecord(account)) throw new Error("ساختار یکی از حساب‌های کاربری معتبر نیست.");
          accounts.push({
            ...(isUuid(account.id) ? { id: account.id } : {}), service_id: serviceId,
            username: String(account.username ?? ""), password: String(account.password ?? ""),
            role: String(account.role ?? ""), notes: String(account.notes ?? ""), sort_order: accountIndex,
          });
        }
      }
    }
  }
  return { kind: "service-access", companyName: typeof payload.companyName === "string" ? payload.companyName : undefined, sheets, services, accounts };
}

export function normalizeOrganizationBackup(payload) {
  if (Array.isArray(payload)) {
    return { kind: "itam", companyName: undefined, assets: payload.map(mapItamAsset), printers: [] };
  }
  if (!isRecord(payload)) throw new Error("ساختار فایل پشتیبان معتبر نیست.");
  if (payload.format === "fayyazadeh-management-backup" && payload.version === 1) {
    for (const key of ["assets", "printers", "sheets", "services", "accounts"]) if (!Array.isArray(payload[key])) throw new Error("ساختار فایل پشتیبان مدیریت شرکت معتبر نیست.");
    return { kind: "management", organization: payload.organization, companyName: payload.organization?.name, assets: payload.assets, printers: payload.printers, sheets: payload.sheets, services: payload.services, accounts: payload.accounts };
  }
  if (payload.version === 3 && (!Array.isArray(payload.assets) || !Array.isArray(payload.printers))) throw new Error("ساختار فایل پشتیبان ITAM معتبر نیست.");
  if (Array.isArray(payload.assets) && (!payload.data || !Array.isArray(payload.sheets))) {
    const printers = Array.isArray(payload.printers) ? payload.printers : [];
    return { kind: "itam", companyName: typeof payload.companyName === "string" ? payload.companyName : undefined, assets: payload.assets.map(mapItamAsset), printers: printers.map(mapItamPrinter) };
  }
  if (payload.version === 2 && Array.isArray(payload.sheets) && isRecord(payload.data)) return normalizeServiceAccess(payload);
  if (payload.version === 1 && isRecord(payload.data)) {
    const legacySheets = Object.entries(payload.data).filter(([, rows]) => Array.isArray(rows)).map(([name, rows], index) => ({ id: crypto.randomUUID(), name, hint: index === 0 ? "بازیابی‌شده از نسخه قدیمی" : "", data: rows }));
    if (!legacySheets.length) throw new Error("شیت معتبر در فایل پشتیبان پیدا نشد.");
    return normalizeServiceAccess({ version: 2, companyName: payload.companyName, sheets: legacySheets.map(({ id, name, hint }) => ({ id, name, hint })), data: Object.fromEntries(legacySheets.map((sheet) => [sheet.id, sheet.data])) });
  }
  throw new Error("فرمت فایل پشتیبان پشتیبانی نمی‌شود.");
}

export async function decodeOrganizationBackup(raw, password = "") {
  if (!isRecord(raw) && !Array.isArray(raw)) throw new Error("ساختار فایل پشتیبان معتبر نیست.");
  if (Array.isArray(raw)) return normalizeOrganizationBackup(raw);
  let payload = raw;
  if (raw.format === "SECURE-ARCHIVE-V1" || raw.format === "fayyazadeh-encrypted-backup") {
    if (raw.version !== 1 || raw.algorithm !== "AES-256-GCM" || raw.kdf !== "PBKDF2-SHA256" || raw.iterations !== ITERATIONS) throw new Error("ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست.");
    if (!password) throw new Error("برای بازیابی فایل رمزگذاری‌شده، رمز اصلی لازم است.");
    const salt = bytesFromBase64(raw.salt), iv = bytesFromBase64(raw.iv), ciphertext = bytesFromBase64(raw.ciphertext);
    if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) throw new Error("ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست.");
    const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: arrayBuffer(salt), iterations: ITERATIONS, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: arrayBuffer(iv) }, key, arrayBuffer(ciphertext));
    payload = JSON.parse(new TextDecoder().decode(clear));
  } else if (raw.format && raw.format !== "fayyazadeh-management-backup") {
    throw new Error("فرمت فایل پشتیبان پشتیبانی نمی‌شود.");
  }
  return normalizeOrganizationBackup(payload);
}
