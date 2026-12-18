"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import styles from "./service-access.module.css";

type Account = { id: string; username: string; password: string; role: string; notes: string };
type RecordItem = { id: string; name: string; address: string; url: string; ip: string; owner: string; notes: string; accounts: Account[] };
type Sheet = { id: string; name: string; hint: string };
const IDLE_TIMEOUT_MS = 60 * 60 * 1000;
const LEGACY_SHEETS = ["اطلاعات مربوط به سرویس های اصلی", "ماهان ویپ", "سرویس های مالی", "مشخصات سرویس های سایت", "اطلاعات مربوط به ایمیل ها", "مشخصات اینترنت دفتر و کارگاه", "سرویس های داخلی شبکه", "صفحات اجتماعی"];
const initialSheet = (): Sheet => ({ id: uid(), name: "اطلاعات سرویس‌ها", hint: "دسته‌بندی دلخواه خود را برای ثبت سرویس‌ها و حساب‌های مرتبط ایجاد کن." });
const uid = () => crypto.randomUUID();
const emptyRecord = (): RecordItem => ({ id: uid(), name: "", address: "", url: "", ip: "", owner: "", notes: "", accounts: [{ id: uid(), username: "", password: "", role: "", notes: "" }] });
const enc = new TextEncoder();
const asBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer as ArrayBuffer;
const dec = new TextDecoder();
const b64 = (bytes: Uint8Array) => btoa(Array.from(bytes, x => String.fromCharCode(x)).join(""));
const unb64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const xml = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
function crc32(data: Uint8Array) {
  let crc = -1;
  for (const byte of data) { crc ^= byte; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320); }
  return (crc ^ -1) >>> 0;
}
function zipStore(files: { name: string; data: string }[]) {
  const chunks: Uint8Array[] = [], central: Uint8Array[] = []; let offset = 0;
  const u16 = (n: number) => [n & 255, (n >>> 8) & 255];
  const u32 = (n: number) => [...u16(n), ...u16(n >>> 16)];
  for (const file of files) {
    const name = enc.encode(file.name), data = enc.encode(file.data), crc = crc32(data);
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...name, ...data]);
    chunks.push(local);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]));
    offset += local.length;
  }
  const centralSize = central.reduce((n, a) => n + a.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(centralSize), ...u32(offset), ...u16(0)]);
  return new Blob([...chunks.map(asBuffer), ...central.map(asBuffer), asBuffer(end)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
function makeXlsx(sheetList: Sheet[], data: Record<string, RecordItem[]>) {
  const files: { name: string; data: string }[] = [];
  const sheetEntries = sheetList.map((sheet, index) => {
    const records = data[sheet.id] || [];
    const rows: unknown[][] = [["ردیف", "نام سرویس / سامانه", "محل استقرار / شرکت", "آدرس لینک مربوطه", "IP", "مسئول / مالک سرویس", "نام کاربری", "رمز عبور", "سطح دسترسی", "توضیحات حساب", "توضیحات سرویس"]];
    records.forEach((item, i) => {
      const accounts = item.accounts.length ? item.accounts : [{ username: "", password: "", role: "", notes: "" }];
      accounts.forEach(account => rows.push([i + 1, item.name, item.address, item.url, item.ip, item.owner, account.username, account.password, account.role, account.notes, item.notes]));
    });
    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="22"/><cols><col min="1" max="1" width="8" customWidth="1"/><col min="2" max="11" width="24" customWidth="1"/></cols><sheetData>${rows.map((row, ri) => `<row r="${ri + 1}">${row.map((v, ci) => { const ref = `${String.fromCharCode(65 + ci)}${ri + 1}`; return typeof v === "number" ? `<c r="${ref}" t="n"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`; }).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:K${Math.max(1, rows.length)}"/></worksheet>`;
    files.push({ name: `xl/worksheets/sheet${index + 1}.xml`, data: sheetXml });
    return `<sheet name="${xml(sheet.name.trim() || `شیت ${index + 1}`)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`;
  });
  files.unshift({ name: "xl/workbook.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetEntries.join("")}</sheets></workbook>` });
  files.unshift({ name: "xl/_rels/workbook.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetList.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>` });
  files.unshift({ name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` });
  files.unshift({ name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheetList.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` });
  return zipStore(files);
}

async function readServiceAccessXlsx(file: File): Promise<{ sheets: Sheet[]; data: Record<string, RecordItem[]>; companyName?: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = (offset: number) => view.getUint32(offset, true);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (u32(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("ساختار ZIP فایل Excel معتبر نیست.");
  const entryCount = view.getUint16(eocd + 10, true);
  let cursor = u32(eocd + 16);
  const entries = new Map<string, Uint8Array>();
  for (let i = 0; i < entryCount; i++) {
    if (u32(cursor) !== 0x02014b50) throw new Error("فهرست فایل‌های Excel ناقص است.");
    const method = view.getUint16(cursor + 10, true), compressedSize = u32(cursor + 20);
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true);
    const localOffset = u32(cursor + 42), name = dec.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength, compressed = bytes.slice(start, start + compressedSize);
    let data: Uint8Array;
    if (method === 0) data = compressed;
    else if (method === 8 && typeof DecompressionStream !== "undefined") {
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error("روش فشرده‌سازی فایل Excel پشتیبانی نمی‌شود.");
    entries.set(name, data);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  const parseXml = (name: string) => {
    const raw = entries.get(name);
    if (!raw) throw new Error("بخش موردنیاز فایل Excel پیدا نشد: " + name);
    const doc = new DOMParser().parseFromString(dec.decode(raw), "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("ساختار XML فایل Excel معتبر نیست.");
    return doc;
  };
  const shared: string[] = [];
  if (entries.has("xl/sharedStrings.xml")) {
    for (const si of Array.from(parseXml("xl/sharedStrings.xml").getElementsByTagNameNS("*", "si"))) {
      shared.push(Array.from(si.getElementsByTagNameNS("*", "t")).map(t => t.textContent || "").join(""));
    }
  }
  const workbook = parseXml("xl/workbook.xml"), relDoc = parseXml("xl/_rels/workbook.xml.rels");
  const rels = new Map<string, string>();
  for (const rel of Array.from(relDoc.getElementsByTagNameNS("*", "Relationship"))) rels.set(rel.getAttribute("Id") || "", rel.getAttribute("Target") || "");
  const sheetDefs: { name: string; path: string }[] = [];
  for (const node of Array.from(workbook.getElementsByTagNameNS("*", "sheet"))) {
    const name = node.getAttribute("name") || "";
    const rid = node.getAttribute("r:id") || node.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || "";
    const target = rels.get(rid);
    if (target) {
      const normalized = target.replace(/^\//, "").replace(/^\.\//, "");
      sheetDefs.push({ name, path: normalized.startsWith("xl/") ? normalized : "xl/" + normalized.replace(/^\.\//, "") });
    }
  }
  if (!sheetDefs.length || sheetDefs.length > 5) throw new Error("فایل باید حداقل یک و حداکثر پنج شیت داشته باشد.");
  const readRows = (target: string) => {
    const doc = parseXml(target), rows: string[][] = [];
    for (const row of Array.from(doc.getElementsByTagNameNS("*", "row"))) {
      const values: string[] = [];
      for (const cell of Array.from(row.getElementsByTagNameNS("*", "c"))) {
        const ref = cell.getAttribute("r") || "", letters = ref.match(/[A-Z]+/i)?.[0]?.toUpperCase() || "";
        let col = 0; for (const ch of letters) col = col * 26 + ch.charCodeAt(0) - 64; col--;
        const type = cell.getAttribute("t"); let value = "";
        if (type === "inlineStr") value = Array.from(cell.getElementsByTagNameNS("*", "t")).map(t => t.textContent || "").join("");
        else {
          const raw = cell.getElementsByTagNameNS("*", "v")[0]?.textContent || "";
          value = type === "s" ? (shared[Number(raw)] ?? "") : type === "b" ? (raw === "1" ? "بله" : "خیر") : raw;
        }
        if (col >= 0) values[col] = value;
      }
      rows.push(values);
    }
    return rows;
  };
  const expectedHeaders = ["ردیف", "نام سرویس / سامانه", "محل استقرار / شرکت", "آدرس لینک مربوطه", "IP", "مسئول / مالک سرویس", "نام کاربری", "رمز عبور", "سطح دسترسی", "توضیحات حساب", "توضیحات سرویس"];
  const sheets: Sheet[] = [], data: Record<string, RecordItem[]> = {};
  let companyName: string | undefined;
  for (const def of sheetDefs) {
    const rows = readRows(def.path);
    if (!rows.length) throw new Error("شیت «" + def.name + "» خالی یا نامعتبر است.");
    if (rows[0].slice(0, expectedHeaders.length).join("|") !== expectedHeaders.join("|")) throw new Error("ساختار ستون‌های شیت «" + def.name + "» با خروجی سرویس‌اکسس مطابقت ندارد.");
    const sheet: Sheet = { id: uid(), name: def.name.slice(0, 31) || "شیت بدون نام", hint: "" };
    const records: RecordItem[] = [];
    const byKey = new Map<string, RecordItem>();
    for (const row of rows.slice(1)) {
      if (!row.some(value => String(value ?? "").trim())) continue;
      const serial = String(row[0] ?? ""), name = String(row[1] ?? "");
      const key = serial + "|" + name;
      let item = byKey.get(key);
      if (!item) {
        item = { id: uid(), name, address: String(row[2] ?? ""), url: String(row[3] ?? ""), ip: String(row[4] ?? ""), owner: String(row[5] ?? ""), notes: String(row[10] ?? ""), accounts: [] };
        byKey.set(key, item); records.push(item);
      }
      item.accounts.push({ id: uid(), username: String(row[6] ?? ""), password: String(row[7] ?? ""), role: String(row[8] ?? ""), notes: String(row[9] ?? "") });
    }
    sheets.push(sheet); data[sheet.id] = records;
  }
  return { sheets, data, companyName };
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function deriveKey(password: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey("raw", asBuffer(enc.encode(password)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: asBuffer(salt), iterations: 310000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function encryptBackup(sheetList: Sheet[], data: Record<string, RecordItem[]>, password: string, companyName: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await deriveKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: asBuffer(iv) }, key, asBuffer(enc.encode(JSON.stringify({ version: 2, companyName, sheets: sheetList, data }))));
  return new Blob([JSON.stringify({ format: "SECURE-ARCHIVE-V1", version: 1, algorithm: "AES-256-GCM", kdf: "PBKDF2-SHA256", iterations: 310000, salt: b64(salt), iv: b64(iv), ciphertext: b64(new Uint8Array(ciphertext)) }, null, 2)], { type: "application/json" });
}
async function decryptBackup(file: File, password: string): Promise<{ sheets: Sheet[]; data: Record<string, RecordItem[]>; companyName?: string }> {
  const envelope = JSON.parse(await file.text());
  if (envelope.format !== "SECURE-ARCHIVE-V1" || envelope.version !== 1 || envelope.algorithm !== "AES-256-GCM" || envelope.kdf !== "PBKDF2-SHA256" || envelope.iterations !== 310000) throw new Error("فرمت فایل پشتیبان معتبر نیست.");
  const key = await deriveKey(password, unb64(envelope.salt));
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: asBuffer(unb64(envelope.iv)) }, key, asBuffer(unb64(envelope.ciphertext)));
  const parsed = JSON.parse(dec.decode(clear));
  if (!parsed.data || typeof parsed.data !== "object") throw new Error("ساختار اطلاعات پشتیبان معتبر نیست.");
  if (parsed.version === 2 && Array.isArray(parsed.sheets)) {
    const validSheets: Sheet[] = parsed.sheets.filter((item: any) => item && typeof item.id === "string" && typeof item.name === "string").map((item: any) => ({ id: item.id, name: item.name, hint: typeof item.hint === "string" ? item.hint : "" }));
    if (!validSheets.length) throw new Error("فایل فاقد شیت معتبر است.");
    return { sheets: validSheets, data: Object.fromEntries(validSheets.map(sheet => [sheet.id, Array.isArray(parsed.data[sheet.id]) ? parsed.data[sheet.id] : []])), companyName: typeof parsed.companyName === "string" ? parsed.companyName : undefined };
  }
  if (parsed.version === 1) {
    const legacySheets = LEGACY_SHEETS.filter(name => Array.isArray(parsed.data[name])).map((name, index) => ({ id: uid(), name, hint: index === 0 ? "اطلاعات بازیابی‌شده از نسخه قبلی" : "" }));
    if (!legacySheets.length) throw new Error("ساختار اطلاعات پشتیبان معتبر نیست.");
    return { sheets: legacySheets, data: Object.fromEntries(legacySheets.map(sheet => [sheet.id, parsed.data[sheet.name]])), companyName: typeof parsed.companyName === "string" ? parsed.companyName : undefined };
  }
  throw new Error("نسخه ساختار پشتیبان پشتیبانی نمی‌شود.");
}
export default function ServiceAccessClient() {
  const [sheets, setSheets] = useState<Sheet[]>(() => [initialSheet()]);
  const [activeSheetId, setActiveSheetId] = useState(() => sheets[0]?.id ?? "");
  const [records, setRecords] = useState<Record<string, RecordItem[]>>({});
  const [companyName, setCompanyName] = useState("");
  const [activeId, setActiveId] = useState("");
  const [draggedServiceId, setDraggedServiceId] = useState<string | null>(null);
  const [serviceSearch, setServiceSearch] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [importPassword, setImportPassword] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [excelImporting, setExcelImporting] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [printScope, setPrintScope] = useState<"current" | "all" | null>(null);
  useEffect(() => {
    const confirmExit = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", confirmExit);
    let idleTimer: number;
    const clearSession = () => { const fresh = initialSheet(); setSheets([fresh]); setRecords({}); setCompanyName(""); setActiveId(""); setActiveSheetId(fresh.id); setPassword(""); setConfirmPassword(""); setImportPassword(""); setImportFile(null); };
    const resetIdleTimer = () => { window.clearTimeout(idleTimer); idleTimer = window.setTimeout(clearSession, IDLE_TIMEOUT_MS); };
    const events = ["pointerdown", "keydown", "input", "touchstart"];
    events.forEach(name => window.addEventListener(name, resetIdleTimer, { passive: true })); resetIdleTimer();
    return () => { window.removeEventListener("beforeunload", confirmExit); events.forEach(name => window.removeEventListener(name, resetIdleTimer)); window.clearTimeout(idleTimer); };
  }, []);
  useEffect(() => {
    if (!printScope) return;
    window.print();
    setPrintScope(null);
  }, [printScope]);
  const activeSheet = sheets.find(sheet => sheet.id === activeSheetId) || sheets[0];
  const current = activeSheet ? records[activeSheet.id] || [] : [];
  const normalizedSearch = serviceSearch.trim().toLocaleLowerCase();
  const matchesServiceSearch = (value: unknown, needle: string): boolean => {
    if (value === null || value === undefined) return false;
    if (Array.isArray(value)) return value.some(entry => matchesServiceSearch(entry, needle));
    if (typeof value === "object") return Object.entries(value as Record<string, unknown>)
      .some(([key, entry]) => key !== "id" && matchesServiceSearch(entry, needle));
    return String(value).toLocaleLowerCase().includes(needle);
  };
  const visibleServices = normalizedSearch
    ? current.filter(item => matchesServiceSearch(item, normalizedSearch))
    : current;
  const active = current.find(x => x.id === activeId) || null;
  const total = useMemo(() => Object.values(records).reduce((n, rows) => n + rows.length, 0), [records]);
  function patchRecord(id: string, patch: Partial<RecordItem>) { if (!activeSheet) return; setRecords(old => ({ ...old, [activeSheet.id]: (old[activeSheet.id] || []).map(x => x.id === id ? { ...x, ...patch } : x) })); }
  function addRecord() { if (!activeSheet) return; const item = emptyRecord(); setRecords(old => ({ ...old, [activeSheet.id]: [...(old[activeSheet.id] || []), item] })); setActiveId(item.id); setMessage(""); }
  function removeRecord(id: string) { if (!activeSheet || !window.confirm("این سرویس و تمام حساب‌های ثبت‌شده برای آن حذف شود؟")) return; setRecords(old => ({ ...old, [activeSheet.id]: (old[activeSheet.id] || []).filter(x => x.id !== id) })); if (activeId === id) setActiveId(""); }
  function moveService(targetId: string) { if (!activeSheet || !draggedServiceId || draggedServiceId === targetId) { setDraggedServiceId(null); return; } setRecords(old => { const list = [...(old[activeSheet.id] || [])]; const from = list.findIndex(item => item.id === draggedServiceId), to = list.findIndex(item => item.id === targetId); if (from < 0 || to < 0) return old; const [moved] = list.splice(from, 1); list.splice(to, 0, moved); return { ...old, [activeSheet.id]: list }; }); setDraggedServiceId(null); }
  function addSheet() { const name = window.prompt("نام شیت جدید را وارد کن:"); if (!name?.trim()) return; const sheet = { id: uid(), name: name.trim(), hint: "" }; setSheets(old => [...old, sheet]); setRecords(old => ({ ...old, [sheet.id]: [] })); setActiveSheetId(sheet.id); setActiveId(""); }
  function renameSheet(name: string) { if (!activeSheet) return; setSheets(old => old.map(sheet => sheet.id === activeSheet.id ? { ...sheet, name } : sheet)); }
  function removeSheet() { if (!activeSheet || sheets.length === 1) return; if (!window.confirm(`شیت «${activeSheet.name}» و تمام سرویس‌های داخل آن حذف شود؟`)) return; const next = sheets.filter(sheet => sheet.id !== activeSheet.id); setSheets(next); setRecords(old => { const copy = { ...old }; delete copy[activeSheet.id]; return copy; }); setActiveSheetId(next[0].id); setActiveId(""); }
  function addAccount() { if (active) patchRecord(active.id, { accounts: [...active.accounts, { id: uid(), username: "", password: "", role: "", notes: "" }] }); }
  function patchAccount(id: string, patch: Partial<Account>) { if (active) patchRecord(active.id, { accounts: active.accounts.map(a => a.id === id ? { ...a, ...patch } : a) }); }
  function removeAccount(id: string) { if (active) patchRecord(active.id, { accounts: active.accounts.filter(a => a.id !== id) }); }
  function resetAll() {
    if (!window.confirm("هشدار: تمام شیت‌ها، سرویس‌ها، حساب‌ها و نام شرکت از حافظه موقت این صفحه پاک می‌شوند. ادامه می‌دهی؟")) return;
    const fresh = initialSheet(); setSheets([fresh]); setActiveSheetId(fresh.id); setRecords({}); setCompanyName(""); setActiveId(""); setPassword(""); setConfirmPassword(""); setImportPassword(""); setImportFile(null); setMessage("");
  }

  async function importExcelFile(file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) { setMessage("لطفاً یک فایل با پسوند .xlsx انتخاب کن."); return; }
    setExcelImporting(true); setMessage("");
    try {
      const incoming = await readServiceAccessXlsx(file);
      if (!window.confirm("تمام شیت‌ها، سرویس‌ها و حساب‌های فعلی با اطلاعات فایل Excel جایگزین شوند؟ این فایل شامل رمزهای عبور به‌صورت خوانا است.")) return;
      setSheets(incoming.sheets);
      setRecords(incoming.data);
      setActiveSheetId(incoming.sheets[0].id);
      setActiveId("");
      if (incoming.companyName !== undefined) setCompanyName(incoming.companyName);
      setMessage("اطلاعات فایل Excel با موفقیت بازیابی شد.");
    } catch (error) {
      setMessage(error instanceof Error ? "بازیابی Excel انجام نشد: " + error.message : "فایل Excel نامعتبر است؛ هیچ اطلاعاتی تغییر نکرد.");
    } finally {
      setExcelImporting(false);
      const input = document.getElementById("service-access-excel-import") as HTMLInputElement | null;
      if (input) input.value = "";
    }
  }

  async function exportJson() {
    const choice = window.prompt("نوع فایل JSON را انتخاب کن:\n1 = رمزگذاری‌شده (پیشنهادی)\n2 = بدون رمزگذاری (خوانا برای هر دارنده فایل)");
    if (choice === null) return;
    if (choice.trim() === "2") {
      if (!window.confirm("هشدار: تمام نام‌های کاربری و رمزهای عبور در فایل بدون رمزگذاری خوانا هستند. ادامه می‌دهی؟")) return;
      const payload = JSON.stringify({ version: 2, companyName, sheets, data: records }, null, 2);
      download(new Blob([payload], { type: "application/json;charset=utf-8" }), "ITAM-Service-Access-Plain.json"); setMessage("فایل JSON بدون رمزگذاری ساخته شد؛ آن را در محل امن نگهداری کن."); return;
    }
    if (choice.trim() !== "1") { setMessage("انتخاب نامعتبر است؛ عدد ۱ یا ۲ را وارد کن."); return; }
    await exportEncrypted();
  }
  async function importJson() {
    if (!importFile) { setMessage("ابتدا فایل پشتیبان JSON را انتخاب کن."); return; }
    setBusy(true);
    try {
      const raw = JSON.parse(await importFile.text());
      let incoming: { sheets: Sheet[]; data: Record<string, RecordItem[]>; companyName?: string };
      if (raw?.format === "SECURE-ARCHIVE-V1") {
        if (!importPassword) throw new Error("برای فایل رمزگذاری‌شده رمز اصلی لازم است.");
        incoming = await decryptBackup(importFile, importPassword);
      } else {
        if (!window.confirm("این فایل بدون رمزگذاری است و ممکن است شامل رمزهای عبور خوانا باشد. فقط در صورت اعتماد به فایل ادامه بده. بازیابی شود؟")) return;
        if (raw?.version === 2 && Array.isArray(raw.sheets) && raw.data && typeof raw.data === "object") {
          const validSheets: Sheet[] = raw.sheets.filter((item: any) => item && typeof item.id === "string" && typeof item.name === "string").map((item: any) => ({ id: item.id, name: item.name, hint: typeof item.hint === "string" ? item.hint : "" }));
          if (!validSheets.length) throw new Error("فایل فاقد شیت معتبر است.");
          incoming = { sheets: validSheets, data: Object.fromEntries(validSheets.map(sheet => [sheet.id, Array.isArray(raw.data[sheet.id]) ? raw.data[sheet.id] : []])), companyName: typeof raw.companyName === "string" ? raw.companyName : undefined };
        } else if (raw?.version === 1 && raw.data && typeof raw.data === "object") {
          const legacy = LEGACY_SHEETS.filter(name => Array.isArray(raw.data[name])).map((name, index) => ({ id: uid(), name, hint: index === 0 ? "اطلاعات بازیابی‌شده از نسخه قبلی" : "" }));
          if (!legacy.length) throw new Error("ساختار نسخه قدیمی معتبر نیست.");
          incoming = { sheets: legacy, data: Object.fromEntries(legacy.map(sheet => [sheet.id, raw.data[sheet.name]])) };
        } else throw new Error("ساختار فایل پشتیبان پشتیبانی نمی‌شود.");
      }
      if (!window.confirm("شیت‌ها و اطلاعات فعلی با محتوای فایل پشتیبان جایگزین شوند؟")) return;
      setSheets(incoming.sheets); setRecords(incoming.data); setActiveSheetId(incoming.sheets[0].id); setActiveId(""); if (incoming.companyName !== undefined) setCompanyName(incoming.companyName); setMessage("فایل با موفقیت بازیابی شد."); setImportFile(null);
    } catch { setMessage("رمز اشتباه است یا فایل پشتیبان نامعتبر/دستکاری‌شده است؛ هیچ اطلاعاتی بازیابی نشد."); }
    finally { setBusy(false); setImportPassword(""); }
  }
  async function exportEncrypted() {
    if (password.length < 14 || password !== confirmPassword) { setMessage("رمز اصلی باید حداقل ۱۴ کاراکتر باشد و تکرار آن دقیقاً یکسان باشد."); return; }
    setBusy(true); try { download(await encryptBackup(sheets, records, password, companyName), "ITAM-Service-Access-Encrypted.json"); setMessage("پشتیبان رمزگذاری‌شده ساخته شد. رمز اصلی را جدا از فایل نگهداری کن."); setPassword(""); setConfirmPassword(""); } catch { setMessage("ساخت فایل رمزگذاری‌شده ناموفق بود."); } finally { setBusy(false); }
  }
  async function importEncrypted() {
    if (!importFile) { setMessage("ابتدا فایل پشتیبان JSON را انتخاب کن."); return; }
    if (!importPassword) { setMessage("برای بازیابی، رمز اصلی فایل را وارد کن."); return; }
    setBusy(true);
    try {
      const incoming = await decryptBackup(importFile, importPassword);
      if (!window.confirm("شیت‌ها و اطلاعات فعلی با محتوای فایل پشتیبان جایگزین شوند؟ این کار اطلاعات فعلی صفحه را بازنویسی می‌کند.")) return;
      setSheets(incoming.sheets);
      setRecords(incoming.data);
      setActiveSheetId(incoming.sheets[0].id);
      setActiveId("");
      setMessage("فایل با موفقیت رمزگشایی و بازیابی شد.");
      setImportFile(null);
    } catch {
      setMessage("رمز اشتباه است یا فایل دستکاری‌شده/نامعتبر است؛ هیچ اطلاعاتی بازیابی نشد.");
    } finally {
      setBusy(false);
      setImportPassword("");
    }
  }
  const printSheets = printScope === "all" ? sheets : sheets.filter(sheet => sheet.id === activeSheetId);
  const detailPrintPages = printSheets.reduce((total, sheet) => total + Math.max(1, Math.ceil((records[sheet.id] || []).length / 6)), 0);
  const totalPrintPages = detailPrintPages + 1;
  return <main className={styles.page} dir="rtl">
    <div className={styles.shell}>
      <a className={styles.back} href="/asset-management" onClick={(event) => { if (!window.confirm("با خروج از مدیریت سرویس‌ها، اطلاعات واردشده از حافظه موقت این صفحه پاک می‌شود. قبل از خروج، در صورت نیاز خروجی پشتیبان JSON یا Excel بگیر. خارج می‌شوی؟")) event.preventDefault(); }}>← بازگشت به مرکز مدیریت IT</a>
      <header className={styles.header}><span className={styles.eyebrow}>ITAM / SERVICE & ACCESS REGISTER</span><h1>مدیریت سرویس‌ها و دسترسی‌ها</h1><p>شیت‌های دلخواه بساز، نام‌گذاری کن و برای هر سرویس چند حساب کاربری مستقل ثبت کن.</p></header>
      <div className={styles.notice} style={{ textAlign: "center", padding: "16px 20px", border: "2px solid #d97706", borderRadius: "12px", background: "linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)", boxShadow: "0 4px 14px rgba(180, 83, 9, 0.10)", lineHeight: 1.9 }}>
        <div style={{ fontWeight: 800, fontSize: "1.05rem", color: "#92400e", marginBottom: "6px" }}>⚠️ نکته مهم درباره امنیت و نگهداری اطلاعات</div>
        <div style={{ fontWeight: 600, color: "#78350f" }}>اطلاعات فرم فقط تا زمان باز بودن این صفحه در حافظه موقت نگهداری می‌شود و در حافظه دائمی مرورگر ذخیره یا به سرور ارسال نمی‌شود.</div>
        <div style={{ fontWeight: 600, color: "#78350f" }}>با خروج از صفحه یا یک ساعت عدم فعالیت، اطلاعات فرم پاک می‌شود.</div>
        <div style={{ marginTop: "5px", fontWeight: 800, color: "#92400e" }}>برای نگهداری مستندات، خروجی پشتیبان JSON یا Excel بگیرید. هنگام تهیه فایل JSON می‌توانید بین نسخه رمزگذاری‌شده و بدون رمزگذاری انتخاب کنید.</div>
        <div style={{ marginTop: "8px", fontWeight: 700, color: "#92400e" }}>هشدار امنیتی: فایل JSON بدون رمزگذاری برای هر کسی که به فایل دسترسی داشته باشد قابل خواندن است؛ بنابراین نام‌های کاربری و رمزهای عبور داخل آن محافظت نمی‌شوند. اگر اطلاعات حساس دارید، نسخه رمزگذاری‌شده را انتخاب کنید و رمز اصلی را جدا از فایل نگهداری کنید. فایل Excel نیز شامل اطلاعات به‌صورت خوانا خواهد بود.</div>
      </div>

      <section className={styles.companyPanel} aria-label="مشخصات شرکت">
        <div>
          <span className={styles.eyebrow}>COMPANY / ORGANIZATION</span>
          <h2>ابتدا نام شرکت را مشخص کن</h2>
          <p>نامی که اینجا وارد می‌کنی، بالای برگه‌های چاپی سرویس‌ها درج می‌شود.</p>
        </div>
        <label className={styles.companyInput}>
          <span>نام شرکت / سازمان</span>
          <input value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="مثلاً شرکت X یا شرکت Y" maxLength={100}/>
        </label>
      </section>

      <section className={styles.toolbar} aria-label="عملیات"><button type="button" onClick={addSheet}>＋ ساخت شیت جدید</button><button type="button" className={styles.primary} onClick={addRecord}>＋ افزودن سرویس</button><button type="button" onClick={() => { if (window.confirm("فایل Excel شامل نام‌های کاربری و رمزهای عبور به‌صورت خوانا خواهد بود. فقط در محل امن ذخیره و منتقل کن. ادامه می‌دهی؟")) { const stamp = new Date().toLocaleString("sv-SE").replace(" ", "_").replace(/:/g, "-"); const safeCompany = (companyName.trim() || "Company").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, "_"); download(makeXlsx(sheets, records), safeCompany + "-Service-Access-" + stamp + ".xlsx"); } }}>خروجی Excel با شیت‌ها</button><button type="button" onClick={() => setPrintScope("current")} disabled={!current.length}>چاپ شیت انتخاب‌شده</button><button type="button" onClick={() => setPrintScope("all")} disabled={!total}>چاپ تجمیعی تمام شیت‌ها</button><button type="button" onClick={() => document.getElementById("service-access-excel-import")?.click()} disabled={excelImporting}>{excelImporting ? "در حال خواندن Excel..." : "بازیابی Excel"}</button><input id="service-access-excel-import" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style={{ display: "none" }} onChange={event => importExcelFile(event.target.files?.[0])} /><button type="button" onClick={resetAll}>بازنشانی</button><span className={styles.counter}>{total.toLocaleString("fa-IR")} سرویس ثبت‌شده</span></section>
      <div className={styles.sheetTools}><label>نام شیت انتخاب‌شده<input value={activeSheet?.name || ""} onChange={e => renameSheet(e.target.value)} maxLength={31} /></label><button className={styles.danger} disabled={sheets.length === 1} onClick={removeSheet}>حذف شیت انتخاب‌شده</button></div>
      <nav className={styles.tabs}>{sheets.map((sheet, i) => <button key={sheet.id} className={activeSheetId === sheet.id ? styles.selectedTab : ""} onClick={() => { setActiveSheetId(sheet.id); setActiveId(""); }}><span>{String(i + 1).padStart(2, "0")} · </span>{sheet.name || "بدون نام"}</button>)}</nav>
      <div className={styles.workspace} dir="rtl">
        <aside className={styles.sidebar} dir="rtl"><h2>{activeSheet?.name}</h2><p>{activeSheet?.hint}</p><input className={styles.sidebarSearch} type="search" aria-label="جست‌وجو در سرویس‌ها" placeholder="جست‌وجو در تمام مشخصات سرویس‌ها و حساب‌ها..." value={serviceSearch} onChange={event => setServiceSearch(event.target.value)} />{current.length === 0 ? <div className={styles.empty}>هنوز سرویسی در این شیت ثبت نشده است.</div> : visibleServices.length === 0 ? <div className={styles.empty}>موردی با این عبارت پیدا نشد.</div> : visibleServices.map((item) => { const i = current.findIndex(record => record.id === item.id); return <button key={item.id} draggable className={`${activeId === item.id ? styles.activeRow : styles.row} ${draggedServiceId === item.id ? styles.dragging : ""}`} onClick={() => setActiveId(item.id)} onDragStart={event => { event.dataTransfer.effectAllowed = "move"; setDraggedServiceId(item.id); }} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); moveService(item.id); }} onDragEnd={() => setDraggedServiceId(null)} title="برای تغییر ترتیب، سرویس را بکش و روی جایگاه موردنظر رها کن"><span>{String(i + 1).padStart(2, "0")}</span>{item.name || "سرویس بدون نام"}<small>{item.accounts.length} حساب</small></button>; })}</aside>
        <section className={styles.editor} dir="rtl">{active ? <>
          <div className={styles.sectionTitle}><div><span className={styles.eyebrow}>SERVICE PROFILE</span><h2>مشخصات سرویس</h2></div><button className={styles.danger} onClick={() => removeRecord(active.id)}>حذف سرویس</button></div>
          <div className={styles.fields}>
            <label><span>نام سرویس / سامانه</span><input value={active.name} onChange={e => patchRecord(active.id, { name: e.target.value })} placeholder="مثلاً اتوماسیون اداری یا پنل هاست"/></label>
            <label><span>محل استقرار / شرکت</span><input value={active.address} onChange={e => patchRecord(active.id, { address: e.target.value })} placeholder="دفتر، کارگاه، دیتاسنتر یا نام شرکت"/></label>
            <label><span>آدرس لینک مربوطه</span><input dir="ltr" value={active.url} onChange={e => patchRecord(active.id, { url: e.target.value })} placeholder="https://..."/></label>
            <label><span>IP</span><input dir="ltr" value={active.ip} onChange={e => patchRecord(active.id, { ip: e.target.value })} placeholder="192.168.1.10"/></label>
            <label><span>مسئول / مالک سرویس</span><input value={active.owner} onChange={e => patchRecord(active.id, { owner: e.target.value })} placeholder="نام شخص یا واحد سازمانی"/></label>
            <label className={styles.full}><span>توضیحات سرویس</span><textarea rows={3} value={active.notes} onChange={e => patchRecord(active.id, { notes: e.target.value })} placeholder="توضیحات، وابستگی‌ها، تمدید، نکات فنی و..."/></label>
          </div>
          <div className={styles.sectionTitle}><div><span className={styles.eyebrow}>ACCOUNTS / CREDENTIALS</span><h2>حساب‌های کاربری این سرویس ({active.accounts.length})</h2></div><button onClick={addAccount}>＋ افزودن حساب</button></div>
          {active.accounts.map((account, i) => <article className={styles.account} key={account.id}><div className={styles.accountHead}><b>حساب شماره {i + 1}</b>{active.accounts.length > 1 && <button className={styles.danger} onClick={() => removeAccount(account.id)}>حذف حساب</button>}</div><div className={styles.fields}>
            <label><span>Username</span><input dir="ltr" autoComplete="off" value={account.username} onChange={e => patchAccount(account.id, { username: e.target.value })} placeholder="username"/></label>
            <label><span>Password</span><input dir="ltr" autoComplete="off" type="text" value={account.password} onChange={e => patchAccount(account.id, { password: e.target.value })} placeholder="رمز عبور"/></label>
            <label><span>سطح دسترسی</span><input value={account.role} onChange={e => patchAccount(account.id, { role: e.target.value })} placeholder="مدیر، کاربر، فقط مشاهده و..."/></label>
            <label><span>توضیحات حساب</span><input value={account.notes} onChange={e => patchAccount(account.id, { notes: e.target.value })} placeholder="کاربرد این حساب، مالک، محدودیت‌ها و..."/></label>
          </div></article>)}
        </> : <div className={styles.welcome}><span>▤</span><h2>ثبت اطلاعات {activeSheet?.name}</h2><p>برای شروع، یک سرویس یا سامانه جدید اضافه کن. سپس می‌توانی هر تعداد حساب کاربری به آن متصل کنی.</p><button onClick={addRecord}>＋ افزودن اولین سرویس</button></div>}</section>
      </div>
      <section className={styles.security}>
        <h2>پشتیبان‌گیری و بازیابی JSON</h2>
        <p>در زمان خروجی می‌توانی فایل رمزگذاری‌شده یا بدون رمزگذاری بسازی. نسخه رمزگذاری‌شده با AES-256-GCM محافظت می‌شود. بازیابی هر دو نوع فایل پشتیبانی می‌شود.</p>
        <div className={styles.fields}><label><span>رمز اصلی فایل (برای خروجی رمزگذاری‌شده، حداقل ۱۴ کاراکتر)</span><input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="یک عبارت طولانی و منحصربه‌فرد"/></label><label><span>تکرار رمز اصلی</span><input type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="تکرار رمز"/></label></div>
        <button disabled={busy} onClick={exportJson}>ساخت پشتیبان JSON</button>
        <div className={styles.import}><label><span>رمز اصلی (فقط برای فایل رمزگذاری‌شده)</span><input type="password" autoComplete="current-password" value={importPassword} onChange={e => setImportPassword(e.target.value)} placeholder="رمز فایل پشتیبان"/></label><label className={styles.file}>انتخاب فایل پشتیبان JSON<input type="file" accept=".json,application/json" onChange={e => setImportFile(e.target.files?.[0] || null)}/></label><span className={styles.fileName}>{importFile ? importFile.name : "هنوز فایلی انتخاب نشده است"}</span><button type="button" disabled={busy || !importFile} onClick={importJson}>بازیابی اطلاعات از فایل</button></div>{message && <p className={styles.message} role="status">{message}</p>}
      </section>
      <section className={styles.printRoot} aria-hidden="true">
        {printSheets.map((sheet, sheetIndex) => {
          const sheetRecords = records[sheet.id] || [];
          const pageCount = Math.max(1, Math.ceil(sheetRecords.length / 6));
          const pageOffset = printSheets.slice(0, sheetIndex).reduce((total, prior) => total + Math.max(1, Math.ceil((records[prior.id] || []).length / 6)), 0);
          return <section className={styles.printSheet} key={sheet.id}>
            {Array.from({ length: pageCount }, (_, pageIndex) => {
              const globalPage = pageOffset + pageIndex + 1;
              const pageRecords = sheetRecords.slice(pageIndex * 6, pageIndex * 6 + 6);
              return <div className={globalPage === detailPrintPages ? styles.printGridPageLast : styles.printGridPage} key={pageIndex}>
                <header className={styles.printHeader}>
                  <div className={styles.printHeaderTop}>
                    <h1>گزارش اطلاعات سرویس‌ها و دسترسی‌ها</h1>
                    <strong>محرمانه ـ ویژه استفاده سازمانی</strong>
                    <span className={styles.printPageNumber}>صفحه {globalPage} از {totalPrintPages}</span>
                  </div>
                  <div className={styles.printMeta}>
                    <span>شرکت / سازمان: <b>{companyName || "—"}</b></span>
                    <span>نوع گزارش: <b>{printScope === "all" ? "تجمیعی تمام شیت‌ها" : "شیت انتخاب‌شده"}</b></span>
                    <span className={styles.printDate}>تاریخ و ساعت چاپ: <b>{new Date().toLocaleString("fa-IR")}</b></span>
                  </div>
                  <div className={styles.printSheetName}>شیت: <b>{sheet.name || "بدون نام"}</b></div>
                </header>
                {pageRecords.length === 0 ? <p className={styles.printEmpty}>در این شیت سرویسی ثبت نشده است.</p> : pageRecords.map((record, recordOffset) => {
                  const recordIndex = pageIndex * 6 + recordOffset;
                  return <article className={styles.printService} key={record.id}>
                    <h3><span>{String(recordIndex + 1).padStart(2, "0")}</span>{record.name || "سرویس بدون نام"}</h3>
                    <div className={styles.printDetails}>
                      <div><b>محل استقرار / شرکت</b><span>{record.address || "—"}</span></div>
                      <div><b>آدرس لینک</b><span dir="ltr">{record.url || "—"}</span></div>
                      <div><b>IP</b><span dir="ltr">{record.ip || "—"}</span></div>
                      <div><b>مسئول / مالک سرویس</b><span>{record.owner || "—"}</span></div>
                      <div className={styles.printWide}><b>توضیحات سرویس</b><span>{record.notes || "—"}</span></div>
                    </div>
                    <div className={styles.printAccountsTitle}>حساب‌های کاربری ({record.accounts.length})</div>
                    {record.accounts.length ? <table><thead><tr><th>نام کاربری</th><th>رمز عبور</th><th>سطح دسترسی</th><th>توضیحات حساب</th></tr></thead><tbody>
                      {record.accounts.map(account => <tr key={account.id}><td dir="ltr">{account.username || "—"}</td><td dir="ltr">{account.password || "—"}</td><td>{account.role || "—"}</td><td>{account.notes || "—"}</td></tr>)}
                    </tbody></table> : <p className={styles.printEmpty}>حساب کاربری ثبت نشده است.</p>}
                  </article>;
                })}
              </div>;
            })}
          </section>;
        })}
        <section className={styles.printSummaryPage}>
          <div className={styles.printSummaryLetter}>
            <h2>گزارش خلاصه سرویس‌ها و دسترسی‌ها</h2>
            <p className={styles.printSummaryRecipient}>مدیریت محترم شرکت {companyName || "........................"}</p>
            <p>با سلام و احترام</p>
            <p>گزارش فنی و فهرست دستگاه‌ها، سرویس‌ها و دسترسی‌های ثبت‌شده در این سند، به شرح ذیل تقدیم می‌گردد:</p>
            <table>
              <thead><tr><th>ردیف</th><th>عنوان شیت</th><th>تعداد سرویس</th><th>تعداد حساب‌های کاربری / دسترسی</th></tr></thead>
              <tbody>
                {printSheets.map((sheet, index) => {
                  const sheetRecords = records[sheet.id] || [];
                  const accountCount = sheetRecords.reduce((sum, record) => sum + (record.accounts?.length || 0), 0);
                  return <tr key={sheet.id}><td>{index + 1}</td><td>{sheet.name || "بدون نام"}</td><td>{sheetRecords.length}</td><td>{accountCount}</td></tr>;
                })}
              </tbody>
              <tfoot><tr><th colSpan={2}>جمع کل</th><th>{printSheets.reduce((sum, sheet) => sum + (records[sheet.id] || []).length, 0)}</th><th>{printSheets.reduce((sum, sheet) => sum + (records[sheet.id] || []).reduce((count, record) => count + (record.accounts?.length || 0), 0), 0)}</th></tr></tfoot>
            </table>
            <p>این گزارش بر اساس اطلاعات ثبت‌شده در شیت‌های فوق تهیه شده و جزئیات هر سرویس و حساب کاربری در صفحات پیشین درج گردیده است.</p>
            <div className={styles.printSummarySign}>با احترام<br/>واحد فناوری اطلاعات</div>
          </div>
          <div className={styles.printSummaryPageNumber}>صفحه {totalPrintPages} از {totalPrintPages}</div>
        </section>
      </section>
      <footer>ITAM · Service & Access Register · اطلاعات نشست در حافظه موقت</footer>
    </div>
  </main>;
}
