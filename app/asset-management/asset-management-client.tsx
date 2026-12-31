"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { chunkAssets, companyInventoryTitle, createBackupFilename, getCriticalNotesPageNumber, moveItem, prepareBackupImport, searchAssets } from "@/lib/asset-management.mjs";
import { createItamExcelBlob } from "@/lib/itam-excel.mjs";
import styles from "./asset-management.module.css";

type Asset = {
  id: string;
  updatedAt: string;
  owner: string;
  internalUserId: string;
  deviceType: "PC" | "Laptop" | "All In One";
  hasCriticalNotes: boolean;
  criticalNotes: string;
  hostname: string;
  motherboard: string;
  cpu: string;
  ram: string;
  storage: string;
  gpu: string;
  peripherals: string;
  monitor: string;
  notes: string;
};

type AssetField = Exclude<keyof Asset, "id" | "hasCriticalNotes" | "criticalNotes">;
type Printer = { id:string; updatedAt:string; registeredAt:string; name:string; model:string; cartridgeModel:string; deviceType:string; connection:string; networkAddress:string; hostComputer:string; sharing:string; printing:string; scanning:string; notesEnabled:boolean; notes:string };
type PrinterField = Exclude<keyof Printer,"id"|"notesEnabled">;
type PrintPage = { kind: "systems"; items: Asset[]; pageNumber: number } | { kind: "printers"; items: Printer[]; pageNumber: number };

const LEGACY_STORAGE_KEYS = [
  "fayyazadeh.asset-management.v1",
  "fayyazadeh.asset-management.company.v1",
  "fayyazadeh.asset-management.printers.v1",
] as const;
const IDLE_TIMEOUT_MS = 60 * 60 * 1000;

const fields: { key: AssetField; label: string; placeholder: string }[] = [
  { key: "updatedAt", label: "تاریخ بروزرسانی", placeholder: "۱۴۰۵/۰۹/۱۵" },
  { key: "deviceType", label: "نوع سیستم", placeholder: "PC، Laptop یا All In One" },
  { key: "owner", label: "مسئول سیستم", placeholder: "نام مسئول / واحد" },
  { key: "internalUserId", label: "تلفن داخلی", placeholder: "مثلاً شماره تلفن داخلی" },
  { key: "hostname", label: "نام کامپیوتر", placeholder: "مثلاً OFFICE-PC-01" },
  { key: "motherboard", label: "مدل مادربورد", placeholder: "برند و مدل مادربورد" },
  { key: "cpu", label: "پردازنده", placeholder: "مدل کامل CPU" },
  { key: "ram", label: "رم", placeholder: "مثلاً 8GB 1600MHz" },
  { key: "storage", label: "هارد", placeholder: "مثلاً 256GB SSD + 3TB HDD + 3TB HDD" },
  { key: "gpu", label: "کارت گرافیک", placeholder: "مدل کارت گرافیک یا Onboard" },
  { key: "monitor", label: "مدل مانیتور", placeholder: "برند و مدل / اندازه" },
  { key: "notes", label: "IP", placeholder: "آدرس IP یا شناسه دستگاه" },
  { key: "peripherals", label: "ریموت دوم", placeholder: "درسان دسک یا انی‌دسک" },
];

const printerFields: {key:PrinterField;label:string;placeholder:string}[] = [
 {key:"updatedAt",label:"تاریخ بروزرسانی",placeholder:"۱۴۰۵/۰۹/۱۵"},
 {key:"registeredAt",label:"تاریخ ثبت یا بررسی",placeholder:"۱۴۰۵/۰۹/۱۵"},
 {key:"name",label:"نام دستگاه",placeholder:"مثلاً Printer-01"},
 {key:"model",label:"برند و مدل",placeholder:"HP LaserJet Pro MFP M225dn"},
 {key:"cartridgeModel",label:"مدل کارتریج",placeholder:"مثلاً HP 85A / CE285A"},
 {key:"deviceType",label:"نوع دستگاه",placeholder:"پرینتر، اسکنر، چندکاره"},
 {key:"connection",label:"نوع اتصال",placeholder:"شبکه، Wi-Fi، USB"},
 {key:"networkAddress",label:"IP یا نام شبکه",placeholder:"برای دستگاه‌های شبکه‌ای"},
 {key:"hostComputer",label:"سیستم میزبان",placeholder:"نام کامپیوتری که دستگاه به آن متصل است"},
 {key:"sharing",label:"وضعیت اشتراک‌گذاری",placeholder:"فعال یا غیرفعال"},
 {key:"printing",label:"قابلیت چاپ",placeholder:"فعال یا غیرفعال"},
 {key:"scanning",label:"قابلیت اسکن",placeholder:"فعال یا غیرفعال"},
];
type RemoteTools = { rustDesk: { installed: boolean; code: string }; anyDesk: { installed: boolean; code: string } };
type GraphicsInfo = { type: "onboard" | "dedicated" | ""; model: string };

function readGraphics(value: string): GraphicsInfo {
  if (value.startsWith("GRAPHICS:")) {
    try { return { type: "", model: "", ...JSON.parse(value.slice(9)) }; } catch { return { type: "", model: value }; }
  }
  return value.trim().toLowerCase() === "onboard" ? { type: "onboard", model: "" } : value.trim() ? { type: "dedicated", model: value } : { type: "", model: "" };
}

function writeGraphics(value: GraphicsInfo): string {
  return "GRAPHICS:" + JSON.stringify(value);
}

function graphicsPrintValue(value: string): string {
  const info = readGraphics(value);
  return info.type === "onboard" ? "Onboard" : info.type === "dedicated" ? info.model : "";
}


function readRemoteTools(value: string): RemoteTools {
  const empty: RemoteTools = { rustDesk: { installed: false, code: "" }, anyDesk: { installed: false, code: "" } };
  if (!value) return empty;
  if (value.startsWith("REMOTE:")) {
    try { return { ...empty, ...JSON.parse(value.slice(7)) }; } catch { return empty; }
  }
  const parts = value.split(/[،,;؛\n]+/).map(part => part.trim()).filter(Boolean);
  const findTool = (names: string[]) => {
    const part = parts.find(entry => names.some(name => entry.toLowerCase().includes(name)));
    return {
      installed: Boolean(part),
      code: part?.match(/[:：]\s*(.+)$/)?.[1]?.trim() ?? "",
    };
  };
  return {
    rustDesk: findTool(["rustdesk", "درسان دسک"]),
    anyDesk: findTool(["anydesk", "انی دسک", "انی‌دسک"]),
  };
}

function writeRemoteTools(value: RemoteTools): string {
  return "REMOTE:" + JSON.stringify(value);
}

function remoteToolsLabel(value: string): string {
  const tools = readRemoteTools(value);
  return [
    tools.rustDesk.installed ? `درسان دسک${tools.rustDesk.code ? `: ${tools.rustDesk.code}` : ""}` : "",
    tools.anyDesk.installed ? `انی‌دسک${tools.anyDesk.code ? `: ${tools.anyDesk.code}` : ""}` : "",
  ].filter(Boolean).join("، ");
}

function isAssetProfileComplete(asset: Asset): boolean {
  const requiredFields: AssetField[] = [
    "updatedAt", "deviceType", "owner", "internalUserId", "hostname",
    "motherboard", "cpu", "ram", "storage", "gpu", "notes", "peripherals",
  ];
  return requiredFields.every((key) => key === "peripherals" ? Boolean(remoteToolsLabel(asset.peripherals)) : String(asset[key] ?? "").trim().length > 0);
}

function todayJalali() {
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function newAsset(): Asset {
  return {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    updatedAt: todayJalali(),
    owner: "",
    internalUserId: "",
    deviceType: "PC",
    hasCriticalNotes: false,
    criticalNotes: "",
    hostname: "",
    motherboard: "",
    cpu: "",
    ram: "",
    storage: "",
    gpu: "",
    peripherals: "",
    monitor: "",
    notes: "",
  };
}

function newPrinter(): Printer {
 return {id:typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():`printer-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,updatedAt:todayJalali(),registeredAt:todayJalali(),name:"",model:"",cartridgeModel:"",deviceType:"پرینتر",connection:"USB",networkAddress:"",hostComputer:"",sharing:"غیرفعال",printing:"فعال",scanning:"غیرفعال",notesEnabled:false,notes:""};
}
const backupEncoder = new TextEncoder();
const backupDecoder = new TextDecoder();
const backupArrayBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer as ArrayBuffer;
const backupBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, value => String.fromCharCode(value)).join(""));
const backupUnbase64 = (value: string) => Uint8Array.from(atob(value), character => character.charCodeAt(0));
async function backupKey(password: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey("raw", backupArrayBuffer(backupEncoder.encode(password)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: backupArrayBuffer(salt), iterations: 310000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function decryptItamJson(envelope: any, password: string) {
  if (envelope.format !== "SECURE-ARCHIVE-V1" || envelope.version !== 1 || envelope.algorithm !== "AES-256-GCM" || envelope.kdf !== "PBKDF2-SHA256" || envelope.iterations !== 310000) throw new Error("Invalid encrypted backup");
  const salt = backupUnbase64(envelope.salt), iv = backupUnbase64(envelope.iv);
  const key = await backupKey(password, salt);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: backupArrayBuffer(iv) }, key, backupArrayBuffer(backupUnbase64(envelope.ciphertext)));
  return JSON.parse(backupDecoder.decode(clear));
}
async function downloadJson(data: Asset[], printers:Printer[], companyName: string, password: string, confirmPassword: string) {
  const trimmedCompanyName = companyName.trim();
  if (!trimmedCompanyName) { window.alert("ابتدا نام شرکت را وارد کنید تا فایل پشتیبان با نام صحیح ذخیره شود."); return; }
  let filename: string;
  try { filename = createBackupFilename(trimmedCompanyName); } catch { window.alert("نام شرکت برای ساخت نام فایل معتبر نیست."); return; }
  const choice = window.prompt("نوع فایل JSON را انتخاب کن:\n1 = رمزگذاری‌شده (پیشنهادی)\n2 = بدون رمزگذاری (خوانا برای هر دارنده فایل)\nبرای لغو، پنجره را ببند.");
  if (choice === null) return;
  const payload = JSON.stringify({ version: 3, companyName: trimmedCompanyName, assets: data, printers }, null, 2);
  try {
    let output = payload;
    if (choice.trim() === "1") {
      if (!password || password.length < 14) { window.alert("رمز اصلی باید حداقل ۱۴ کاراکتر باشد."); return; }
      if (password !== confirmPassword) { window.alert("رمزهای واردشده یکسان نیستند. فایل ساخته نشد."); return; }
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await backupKey(password, salt);
      const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: backupArrayBuffer(iv) }, key, backupArrayBuffer(backupEncoder.encode(payload)));
      output = JSON.stringify({ format: "SECURE-ARCHIVE-V1", version: 1, algorithm: "AES-256-GCM", kdf: "PBKDF2-SHA256", iterations: 310000, salt: backupBase64(salt), iv: backupBase64(iv), ciphertext: backupBase64(new Uint8Array(encrypted)) }, null, 2);
    } else if (choice.trim() === "2") {
      if (!window.confirm("هشدار: فایل بدون رمزگذاری است و تمام اطلاعات از جمله نام‌های کاربری و رمزهای عبور برای هر دارنده فایل خواناست. ادامه می‌دهی؟")) return;
    } else { window.alert("انتخاب نامعتبر است؛ عدد ۱ یا ۲ را وارد کن."); return; }
    const blob = new Blob([output], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url; anchor.download = filename; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch { window.alert("ساخت فایل پشتیبان ناموفق بود؛ فایل ساخته نشد."); }
}

function downloadExcel(assets: Asset[], printers: Printer[], companyName: string) {
  const trimmedCompanyName = companyName.trim();
  if (!trimmedCompanyName) { window.alert("ابتدا نام شرکت را وارد کنید تا فایل Excel با نام صحیح ذخیره شود."); return; }
  try {
    const blob = createItamExcelBlob({ assets, printers, companyName: trimmedCompanyName });
    const filename = createBackupFilename(trimmedCompanyName).replace(".json", ".xlsx");
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch { window.alert("ساخت فایل Excel با خطا مواجه شد. لطفاً دوباره تلاش کنید."); }
}


async function readItamXlsx(file: File): Promise<{ assets: Asset[]; printers: Printer[]; companyName?: string }> {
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
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = u32(cursor + 20);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = u32(cursor + 42);
    const name = new TextDecoder().decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(start, start + compressedSize);
    let data: Uint8Array;
    if (method === 0) data = compressed;
    else if (method === 8) {
      if (typeof DecompressionStream === "undefined") throw new Error("مرورگر از بازکردن فایل فشرده Excel پشتیبانی نمی‌کند.");
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error("روش فشرده‌سازی این فایل Excel پشتیبانی نمی‌شود.");
    entries.set(name, data);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  const xml = (name: string) => {
    const data = entries.get(name);
    if (!data) throw new Error("بخش موردنیاز در فایل Excel پیدا نشد: " + name);
    return new DOMParser().parseFromString(new TextDecoder().decode(data), "application/xml");
  };
  const shared: string[] = [];
  if (entries.has("xl/sharedStrings.xml")) {
    const doc = xml("xl/sharedStrings.xml");
    for (const si of Array.from(doc.getElementsByTagNameNS("*", "si"))) {
      shared.push(Array.from(si.getElementsByTagNameNS("*", "t")).map(t => t.textContent || "").join(""));
    }
  }
  const workbook = xml("xl/workbook.xml");
  const relDoc = xml("xl/_rels/workbook.xml.rels");
  const rels = new Map<string, string>();
  for (const rel of Array.from(relDoc.getElementsByTagNameNS("*", "Relationship"))) {
    rels.set(rel.getAttribute("Id") || "", rel.getAttribute("Target") || "");
  }
  const sheets = new Map<string, string>();
  for (const sheet of Array.from(workbook.getElementsByTagNameNS("*", "sheet"))) {
    const name = sheet.getAttribute("name") || "";
    const rid = sheet.getAttribute("r:id") || sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || "";
    const target = rels.get(rid);
    if (target) sheets.set(name, target.startsWith("/") ? target.slice(1) : "xl/" + (target.startsWith("./") ? target.slice(2) : target));
  }
  const readSheet = (name: string) => {
    const target = sheets.get(name);
    if (!target) throw new Error("شیت «" + name + "» در فایل وجود ندارد.");
    const doc = xml(target);
    const rows: string[][] = [];
    for (const row of Array.from(doc.getElementsByTagNameNS("*", "row"))) {
      const values: string[] = [];
      for (const cell of Array.from(row.getElementsByTagNameNS("*", "c"))) {
        const ref = cell.getAttribute("r") || "";
        const letters = ref.match(/[A-Z]+/i)?.[0]?.toUpperCase() || "";
        let col = 0;
        for (const char of letters) col = col * 26 + char.charCodeAt(0) - 64;
        col--;
        const type = cell.getAttribute("t");
        let value = "";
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
  const systemRows = readSheet("سیستم‌ها");
  const printerRows = readSheet("پرینترها");
  const systemHeaders = new Map(systemRows[0].map((h, i) => [h, i]));
  const printerHeaders = new Map(printerRows[0].map((h, i) => [h, i]));
  const systemKeys: Record<string, keyof Asset> = {
    "تاریخ بروزرسانی":"updatedAt","مسئول سیستم":"owner","تلفن داخلی":"internalUserId","نوع سیستم":"deviceType",
    "نام کامپیوتر":"hostname","مدل مادربورد":"motherboard","پردازنده":"cpu","رم":"ram","فضای ذخیره‌سازی":"storage",
    "کارت گرافیک":"gpu","ریموت دوم":"peripherals","مانیتور":"monitor","IP / توضیحات":"notes",
    "دارای نکته حیاتی":"hasCriticalNotes","نکات حیاتی":"criticalNotes"
  };
  const printerKeys: Record<string, keyof Printer> = {
    "تاریخ بروزرسانی":"updatedAt","تاریخ ثبت یا بررسی":"registeredAt","نام دستگاه":"name","برند و مدل":"model","مدل کارتریج":"cartridgeModel",
    "نوع دستگاه":"deviceType","نوع اتصال":"connection","IP یا نام شبکه":"networkAddress","سیستم میزبان":"hostComputer",
    "وضعیت اشتراک‌گذاری":"sharing","قابلیت چاپ":"printing","قابلیت اسکن":"scanning","دارای توضیحات":"notesEnabled","توضیحات":"notes"
  };
  const get = (row: string[], headers: Map<string, number>, label: string) => row[headers.get(label) ?? -1] ?? "";
  const uid = (prefix: string) => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : prefix + "-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  const assets = systemRows.slice(1).filter(row => row.some(v => String(v ?? "").trim()) && row.some(v => String(v ?? "").trim() !== "ردیف")).map(row => {
    const item = newAsset();
    for (const [label, key] of Object.entries(systemKeys)) {
      const value = get(row, systemHeaders, label);
      (item as any)[key] = key === "hasCriticalNotes"
        ? ["بله","true","1","yes"].includes(String(value).trim().toLowerCase())
        : key === "peripherals"
          ? writeRemoteTools(readRemoteTools(String(value ?? "")))
          : value;
    }
    item.id = uid("asset");
    item.deviceType = (["PC","Laptop","All In One"].includes(item.deviceType) ? item.deviceType : "PC") as Asset["deviceType"];
    return item;
  });
  const printers = printerRows.slice(1).filter(row => row.some(v => String(v ?? "").trim())).map(row => {
    const item = newPrinter();
    for (const [label, key] of Object.entries(printerKeys)) {
      const value = get(row, printerHeaders, label);
      (item as any)[key] = key === "notesEnabled" ? ["بله","true","1","yes"].includes(String(value).trim().toLowerCase()) : value;
    }
    item.id = uid("printer");
    return item;
  });
  let companyName: string | undefined;
  if (sheets.has("گزارش کلی")) {
    const summary = readSheet("گزارش کلی");
    const companyRow = summary.find(row => row[0] === "نام شرکت / سازمان");
    if (companyRow) companyName = companyRow[1] || "";
  }
  if (!systemRows.length || !printerRows.length) throw new Error("ساختار شیت‌های فایل Excel معتبر نیست.");
  return { assets, printers, companyName };
}

export type AssetManagementInitialData = { assets: Asset[]; printers: Printer[]; companyName?: string };
type AssetManagementClientProps = { embedded?: boolean; initialData?: AssetManagementInitialData; onDataChange?: (data: AssetManagementInitialData) => void };

export default function AssetManagementClient({ embedded = false, initialData, onDataChange }: AssetManagementClientProps = {}) {
  const [assets, setAssets] = useState<Asset[]>(() => initialData?.assets ?? []);
  const [companyName, setCompanyName] = useState(initialData?.companyName ?? "");
  const [printers,setPrinters]=useState<Printer[]>(initialData?.printers ?? []);
  const [activePrinterId,setActivePrinterId]=useState("");
  const [activeTab,setActiveTab]=useState<"systems"|"printers">("systems");
  const [systemSearch, setSystemSearch] = useState("");
  const [printerSearch, setPrinterSearch] = useState("");
  const [hostComputerSearch, setHostComputerSearch] = useState("");
  const [hostComputerOpen, setHostComputerOpen] = useState(false);
  const [draggedItem, setDraggedItem] = useState<{ kind: "systems" | "printers"; id: string } | null>(null);
  const [activeId, setActiveId] = useState("");
  const [backupPreview, setBackupPreview] = useState<ReturnType<typeof prepareBackupImport> | null>(null);
  const [backupPassword, setBackupPassword] = useState("");
  const [backupPasswordConfirm, setBackupPasswordConfirm] = useState("");
  const [importPassword, setImportPassword] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [excelImporting, setExcelImporting] = useState(false);


  useEffect(() => {
    if (initialData) {
      setAssets(initialData.assets ?? []);
      setPrinters(initialData.printers ?? []);
      setCompanyName(initialData.companyName ?? "");
      setActiveId(initialData.assets?.[0]?.id ?? "");
      setActivePrinterId(initialData.printers?.[0]?.id ?? "");
      setActiveTab("systems");
    }
  }, [initialData]);

  useEffect(() => {
    onDataChange?.({ assets, printers, companyName });
  }, [assets, printers, companyName, onDataChange]);

  useEffect(() => {
    if (embedded) return;
    // Remove data left by older versions that persisted inventories in localStorage.
    for (const key of LEGACY_STORAGE_KEYS) {
      try { window.localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
    }

    // Browsers show their own generic confirmation for tab close/reload.
    const confirmExit = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", confirmExit);

    // Keep this session memory-only and clear it after one hour without activity.
    let idleTimer: number;
    const clearSession = () => {
      setAssets([]);
      setPrinters([]);
      setCompanyName("");
      setActiveId("");
      setActivePrinterId("");
      setActiveTab("systems");
      setSystemSearch("");
      setPrinterSearch("");
      setBackupPreview(null);
      setBackupPassword("");
      setBackupPasswordConfirm("");
      setImportPassword("");
      setImportFile(null);
    };
    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(clearSession, IDLE_TIMEOUT_MS);
    };
    const activityEvents: string[] = ["pointerdown", "keydown", "input", "touchstart"];
    activityEvents.forEach((name) => window.addEventListener(name, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      window.removeEventListener("beforeunload", confirmExit);
      activityEvents.forEach((name) => window.removeEventListener(name, resetIdleTimer));
      window.clearTimeout(idleTimer);
    };
  }, []);

  const active = assets.find((asset) => asset.id === activeId) ?? null;
  const activePrinter=printers.find(p=>p.id===activePrinterId)??null;
  const visibleAssets = useMemo(() => searchAssets(assets, systemSearch), [assets, systemSearch]);
  const visiblePrinters = useMemo(() => searchAssets(printers, printerSearch), [printers, printerSearch]);
  const matchingHostSystems = useMemo(() => searchAssets(assets, hostComputerSearch).filter((asset) => asset.hostname.trim()), [assets, hostComputerSearch]);
  const printPages = useMemo<PrintPage[]>(() => [
    ...chunkAssets(assets, 8).map((items: Asset[], pageIndex: number): PrintPage => ({ kind: "systems", items, pageNumber: pageIndex + 1 })),
    ...chunkAssets(printers, 8).map((items: Printer[], pageIndex: number): PrintPage => ({ kind: "printers", items, pageNumber: pageIndex + 1 })),
  ], [assets, printers]);
  const systemPageCount = Math.ceil(assets.length / 8);
  const criticalAssets = useMemo(() => assets.filter((asset) => asset.hasCriticalNotes && Boolean(asset.criticalNotes?.trim())), [assets]);
  const criticalPages = useMemo(() => chunkAssets(criticalAssets, 8), [criticalAssets]);
  const firstCriticalPageNumber = printPages.length + 1;
  const totalPrintPages = printPages.length + criticalPages.length;

  function addAsset() {
    if (!companyName.trim()) return;
    const asset = newAsset();
    setAssets((current) => [...current, asset]);
    setActiveId(asset.id);
  }

  function addPrinter(){if(!companyName.trim())return;const p=newPrinter();setPrinters(v=>[...v,p]);setActivePrinterId(p.id);setActiveTab("printers");}

  function handleItemDrop(kind: "systems" | "printers", targetId: string) {
    if (!draggedItem || draggedItem.kind !== kind || draggedItem.id === targetId) {
      setDraggedItem(null);
      return;
    }
    if (kind === "systems") {
      setAssets((current) => moveItem(current, current.findIndex((item) => item.id === draggedItem.id), current.findIndex((item) => item.id === targetId)));
    } else {
      setPrinters((current) => moveItem(current, current.findIndex((item) => item.id === draggedItem.id), current.findIndex((item) => item.id === targetId)));
    }
    setDraggedItem(null);
  }

  function updatePrinterField(key:keyof Printer,value:string|boolean){setPrinters(v=>v.map(p=>p.id===activePrinterId?{...p,[key]:value}:p));}
  function removePrinter(id:string){const p=printers.find(x=>x.id===id);if(!p||!window.confirm(`اطلاعات «${p.name||p.model||"این چاپگر"}» حذف شود؟`))return;const left=printers.filter(x=>x.id!==id);setPrinters(left);if(activePrinterId===id)setActivePrinterId(left[0]?.id??"");}
  function updateField(key: AssetField, value: string) {
    const normalizedValue = key === "hostname" ? value.toUpperCase() : value;
    setAssets((current) =>
      current.map((asset) =>
        asset.id === activeId ? { ...asset, [key]: normalizedValue } : asset,
      ),
    );
  }

  function updateCriticalToggle(value: boolean) {
    setAssets((current) => current.map((asset) => asset.id === activeId ? { ...asset, hasCriticalNotes: value } : asset));
  }

  function updateCriticalText(value: string) {
    setAssets((current) => current.map((asset) => asset.id === activeId ? { ...asset, criticalNotes: value } : asset));
  }

  function removeAsset(id: string) {
    const target = assets.find((asset) => asset.id === id);
    if (!target || !window.confirm(`اطلاعات «${target.owner || target.hostname || "این سیستم"}» حذف شود؟`)) return;
    const remaining = assets.filter((asset) => asset.id !== id);
    setAssets(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? "");
  }

  function resetAll() {
    const confirmed = window.confirm(
      "هشدار: با تأیید این عملیات، تمام اطلاعات سیستم‌ها، چاپگرها و اسکنرها و همچنین نام شرکت از این مرورگر حذف می‌شود. این عملیات قابل بازگشت نیست. ادامه می‌دهید؟",
    );
    if (!confirmed) return;

    setAssets([]);
    setPrinters([]);
    setCompanyName("");
    setActiveId("");
    setActivePrinterId("");
    setActiveTab("systems");
  }

  function importBackup(event: ChangeEvent<HTMLInputElement>, importPassword: string) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        let parsed = JSON.parse(String(reader.result));
        if (parsed?.format === "SECURE-ARCHIVE-V1") {
          if (!importPassword) { window.alert("برای بازیابی فایل رمزگذاری‌شده، رمز اصلی را در کادر وارد کن."); return; }
          parsed = await decryptItamJson(parsed, importPassword);
        } else if (!window.confirm("این فایل پشتیبان قدیمی و بدون رمزگذاری است. محتوای آن می‌تواند برای هر کسی که فایل را داشته باشد خوانا باشد. فقط در صورت اعتماد به فایل ادامه بده. بازیابی شود؟")) {
          return;
        }
        const prepared = prepareBackupImport(parsed) as ReturnType<typeof prepareBackupImport>;
        setBackupPreview(prepared);
      } catch {
        setBackupPreview(null);
        window.alert("رمز اشتباه است یا فایل پشتیبان نامعتبر/دستکاری‌شده است؛ هیچ اطلاعاتی بازیابی نشد.");
      } finally {
        event.target.value = "";
        setImportPassword("");
        setImportFile(null);
      }
    };
    reader.readAsText(file, "utf-8");
  }


  async function importExcelFile(file?: File) {
    if (!file) return;
    setExcelImporting(true);
    try {
      const incoming = await readItamXlsx(file);
      const summary = [
        "فایل Excel معتبر است.",
        "",
        "شرکت: " + (incoming.companyName ?? "در فایل ثبت نشده"),
        "سیستم‌ها: " + incoming.assets.length,
        "پرینترها و اسکنرها: " + incoming.printers.length,
        "",
        "با تأیید، اطلاعات فعلی ITAM با اطلاعات این فایل جایگزین می‌شود. ادامه می‌دهی؟"
      ].join("\n");
      if (!window.confirm(summary)) return;
      setAssets(incoming.assets);
      setPrinters(incoming.printers);
      setCompanyName(incoming.companyName ?? companyName);
      setActiveId(incoming.assets[0]?.id ?? "");
      setActivePrinterId(incoming.printers[0]?.id ?? "");
      setActiveTab("systems");
      setBackupPreview(null);
      window.alert("اطلاعات فایل Excel با موفقیت بازیابی شد.");
    } catch (error) {
      window.alert(error instanceof Error ? "بازیابی Excel انجام نشد: " + error.message : "فایل Excel نامعتبر است؛ هیچ اطلاعاتی تغییر نکرد.");
    } finally {
      setExcelImporting(false);
      const input = document.getElementById("itam-excel-import") as HTMLInputElement | null;
      if (input) input.value = "";
    }
  }

  function applyBackupImport() {
    if (!backupPreview) return;
    if (!window.confirm("اطلاعات فعلی با اطلاعات فایل پشتیبان انتخاب‌شده جایگزین شود؟ این عملیات قابل بازگشت نیست.")) return;
    setAssets(backupPreview.assets as Asset[]);
    setPrinters(backupPreview.printers as Printer[]);
    setActivePrinterId(backupPreview.printers[0]?.id ?? "");
    if (backupPreview.companyName !== undefined) setCompanyName(backupPreview.companyName);
    setActiveId(backupPreview.assets[0]?.id ?? "");
    setBackupPreview(null);
    setActiveTab("systems");
  }

  return (
    <main className={`${styles.app} ${embedded ? styles.appEmbedded : ""}`}>
      {!embedded && <div className={styles.top}>
        <a className={styles.back} href="/asset-management" onClick={(event) => { if (!window.confirm("با خروج از ITAM، اطلاعات واردشده از حافظه موقت این صفحه پاک می‌شود. قبل از خروج، در صورت نیاز خروجی پشتیبان JSON یا Excel بگیرید. خارج می‌شوید؟")) event.preventDefault(); }}>← بازگشت به مرکز مدیریت IT</a>
        <span className={styles.eyebrow}>IT OPERATIONS / INVENTORY</span>
        <h1>مدیریت دارایی‌های IT</h1>
        <p>ثبت مشخصات سخت‌افزاری سیستم‌ها و تهیه برگه شناسنامه فنی قابل چاپ</p>
      </div>}

      {!embedded && <div className={styles.privacy} style={{ textAlign: "center", padding: "16px 20px", border: "2px solid #d97706", borderRadius: "12px", background: "linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)", boxShadow: "0 4px 14px rgba(180, 83, 9, 0.10)", lineHeight: 1.9 }}>
        <div style={{ fontWeight: 800, fontSize: "1.05rem", color: "#92400e", marginBottom: "6px" }}>⚠️ نکته مهم درباره امنیت و نگهداری اطلاعات</div>
        <div style={{ fontWeight: 600, color: "#78350f" }}>اطلاعات فرم فقط تا زمان باز بودن این صفحه در حافظه موقت نگهداری می‌شود و در حافظه دائمی مرورگر ذخیره یا به سرور ارسال نمی‌شود.</div>
        <div style={{ fontWeight: 600, color: "#78350f" }}>با خروج از صفحه یا یک ساعت عدم فعالیت، اطلاعات فرم پاک می‌شود.</div>
        <div style={{ marginTop: "5px", fontWeight: 800, color: "#92400e" }}>برای نگهداری مستندات، خروجی پشتیبان JSON یا Excel بگیرید. هنگام تهیه فایل JSON می‌توانید بین نسخه رمزگذاری‌شده و بدون رمزگذاری انتخاب کنید.</div>
        <div style={{ marginTop: "8px", fontWeight: 700, color: "#92400e" }}>هشدار امنیتی: فایل JSON بدون رمزگذاری برای هر کسی که به فایل دسترسی داشته باشد قابل خواندن است؛ بنابراین نام‌های کاربری و رمزهای عبور داخل آن محافظت نمی‌شوند. اگر اطلاعات حساس دارید، نسخه رمزگذاری‌شده را انتخاب کنید و رمز اصلی را جدا از فایل نگهداری کنید. فایل Excel نیز شامل اطلاعات به‌صورت خوانا خواهد بود.</div>
      </div>}

      {!embedded && <section className={styles.companyPanel} aria-label="مشخصات شرکت">
        <div>
          <span className={styles.eyebrow}>COMPANY / ORGANIZATION</span>
          <h2>ابتدا نام شرکت را مشخص کن</h2>
          <p>نامی که اینجا وارد می‌کنی، بالای برگه‌های چاپی همه سیستم‌ها درج می‌شود.</p>
        </div>
        <label className={styles.companyInput}>
          <span>نام شرکت / سازمان</span>
          <input
            value={companyName}
            onChange={(event) => setCompanyName(event.target.value)}
            placeholder="مثلاً شرکت X یا شرکت Y"
            maxLength={100}
          />
        </label>
      </section>}

      <section className={styles.toolbar} aria-label="عملیات">
        {!embedded && <>
          <button type="button" className={styles.primary} onClick={addAsset} disabled={!companyName.trim()}>＋ افزودن سیستم</button>
          <button type="button" className={styles.primary} onClick={addPrinter} disabled={!companyName.trim()}>＋ افزودن چاپگر</button>
        </>}
        <button type="button" onClick={() => document.getElementById("critical-notes-editor")?.scrollIntoView({ behavior: "smooth", block: "center" })} disabled={!active || activeTab !== "systems"}>ثبت نکات حیاتی سیستم انتخاب‌شده</button>
        <button type="button" onClick={() => window.print()} disabled={!assets.length&&!printers.length}>چاپ همه دارایی‌ها (سیستم‌ها و چاپگرها)</button>
        <button type="button" onClick={() => downloadExcel(assets, printers, companyName)} disabled={!assets.length&&!printers.length}>خروجی Excel</button>
        <button type="button" onClick={() => document.getElementById("itam-excel-import")?.click()} disabled={excelImporting}>{excelImporting ? "در حال خواندن Excel..." : "بازیابی Excel"}</button>
        <input id="itam-excel-import" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style={{ display: "none" }} onChange={event => importExcelFile(event.target.files?.[0])} />

        <button type="button" className={styles.removeLarge} onClick={resetAll}>بازنشانی</button>
        <span className={styles.counter}>{activeTab==="systems"?assets.length:printers.length} {activeTab==="systems"?"سیستم":"چاپگر"} ثبت‌شده</span>
      </section>


      {backupPreview && (
        <section className={styles.backupPreview} aria-live="polite">
          <div className={styles.backupPreviewHead}>
            <div>
              <span className={styles.eyebrow}>BACKUP MIGRATION / PREVIEW</span>
              <h2>پیش‌نمایش بازیابی فایل پشتیبان</h2>
            </div>
            <button type="button" onClick={() => setBackupPreview(null)}>انصراف</button>
          </div>
          <p>نسخه شناسایی‌شده: <strong>{backupPreview.sourceVersion === "legacy" ? "قدیمی (آرایه‌ای)" : backupPreview.sourceVersion}</strong></p>
          <p>شرکت داخل فایل: <strong>{backupPreview.companyName === undefined ? "در فایل ثبت نشده؛ نام فعلی حفظ می‌شود" : (backupPreview.companyName || "خالی")}</strong></p>
          <div className={styles.backupPreviewStats}>
            <span><strong>{backupPreview.assets.length}</strong> سیستم</span>
            <span><strong>{backupPreview.printers.length}</strong> چاپگر / اسکنر</span>
            <span><strong>{backupPreview.report.defaultedFields}</strong> فیلد تکمیل‌شده با مقدار پیش‌فرض</span>
            <span><strong>{backupPreview.report.replacedIds}</strong> شناسه خالی یا تکراری جایگزین‌شده</span>
          </div>
          <p className={styles.backupPreviewNotice}>پس از تأیید، اطلاعات فعلی این صفحه با اطلاعات فایل جایگزین می‌شود. فایل اصلی تغییر نمی‌کند و تبدیل فقط در همین مرورگر انجام می‌شود.</p>
          <button type="button" className={styles.primary} onClick={applyBackupImport}>تأیید و بازیابی اطلاعات</button>
        </section>
      )}

      <section className={styles.sectionSwitcher} aria-label="انتخاب بخش دارایی‌ها">
        <div className={styles.sectionTools}>
          <label>بخش انتخاب‌شده<input value={activeTab==="systems"?"سیستم‌ها و کامپیوترها":"پرینترها و اسکنرها"} readOnly /></label>
          <button type="button" disabled>بخش‌های ثابت ITAM</button>
        </div>
        <nav className={styles.tabs} aria-label="بخش‌های دارایی">
          <button type="button" className={activeTab==="systems"?styles.activeTab:""} onClick={()=>setActiveTab("systems")}>سیستم‌ها و کامپیوترها · {String(assets.length).padStart(2,"0")}</button>
          <button type="button" className={activeTab==="printers"?styles.activeTab:""} onClick={()=>setActiveTab("printers")}>پرینترها و اسکنرها · {String(printers.length).padStart(2,"0")}</button>
        </nav>
      </section>
      <div className={styles.workspace}>
        <aside className={styles.sidebar}>
          <h2>{activeTab==="systems"?"فهرست سیستم‌ها":"فهرست چاپگرها"}</h2>
          {activeTab==="printers" && (printers.length === 0 ? <p className={styles.empty}>هنوز چاپگری ثبت نشده است.</p> : <>
            <input className={styles.sidebarSearch} type="search" aria-label="جست‌وجو در پرینترها و اسکنرها" placeholder="جست‌وجو در تمام مشخصات پرینتر و اسکنر..." value={printerSearch} onChange={(event)=>setPrinterSearch(event.target.value)} />
            {visiblePrinters.length === 0 ? <p className={styles.empty}>موردی با این مشخصات پیدا نشد.</p> : visiblePrinters.map((p)=>
              <div className={`${styles.assetRow} ${draggedItem?.id === p.id && draggedItem.kind === "printers" ? styles.dragging : ""}`} key={p.id} draggable onDragStart={()=>setDraggedItem({kind:"printers",id:p.id})} onDragOver={(event)=>event.preventDefault()} onDrop={()=>handleItemDrop("printers",p.id)} onDragEnd={()=>setDraggedItem(null)}>
                <button type="button" className={activePrinterId===p.id?styles.selected:""} onClick={()=>setActivePrinterId(p.id)}>
                  <span>{String(printers.findIndex((item)=>item.id===p.id)+1).padStart(2,"0")}</span><span>{p.name||p.model||"چاپگر بدون نام"}</span>
                </button>
                <button type="button" className={styles.remove} aria-label="حذف چاپگر" onClick={()=>removePrinter(p.id)}>×</button>
              </div>
            )}
          </>)}
          {activeTab==="systems" && (assets.length === 0 ? <p className={styles.empty}>هنوز سیستمی ثبت نشده است.</p> : <>
            <input className={styles.sidebarSearch} type="search" aria-label="جست‌وجو در سیستم‌ها" placeholder="جست‌وجو در تمام مشخصات سیستم‌ها..." value={systemSearch} onChange={(event)=>setSystemSearch(event.target.value)} />
            {visibleAssets.length === 0 ? <p className={styles.empty}>موردی با این مشخصات پیدا نشد.</p> : visibleAssets.map((asset)=>
              <div className={`${styles.assetRow} ${draggedItem?.id === asset.id && draggedItem.kind === "systems" ? styles.dragging : ""}`} key={asset.id} draggable onDragStart={()=>setDraggedItem({kind:"systems",id:asset.id})} onDragOver={(event)=>event.preventDefault()} onDrop={()=>handleItemDrop("systems",asset.id)} onDragEnd={()=>setDraggedItem(null)}>
                <button type="button" className={activeId===asset.id?styles.selected:""} onClick={()=>setActiveId(asset.id)}>
                  <span>{String(assets.findIndex((item)=>item.id===asset.id)+1).padStart(2,"0")}</span>{(asset.hasCriticalNotes && Boolean(asset.criticalNotes?.trim())) && <span className={styles.notesBadge} title="این سیستم توضیحات تکمیلی دارد" aria-label="هشدار: توضیحات تکمیلی">⚠</span>}<span className={styles.assetName}>{asset.owner||asset.hostname||"سیستم بدون نام"}</span><span className={isAssetProfileComplete(asset)?styles.profileComplete:styles.profileIncomplete} title={isAssetProfileComplete(asset)?"پروفایل کامل است":"پروفایل ناقص است"} aria-label={isAssetProfileComplete(asset)?"پروفایل کامل":"پروفایل ناقص"}>✓</span>
                </button>
                <button type="button" className={styles.remove} aria-label="حذف سیستم" onClick={()=>removeAsset(asset.id)}>×</button>
              </div>
            )}
          </>)}
        </aside>

        <section className={styles.editor}>
          {activeTab==="printers" ? (activePrinter ? <><div className={styles.editorHead}><div><span className={styles.eyebrow}>PRINTER / SCANNER PROFILE</span><h2>{activePrinter.name||activePrinter.model||"مشخصات چاپگر"}</h2></div><div className={embedded ? styles.embeddedEditorActions : undefined}>{embedded && <button type="button" className={styles.primary} onClick={addPrinter} disabled={!companyName.trim()}>＋ افزودن چاپگر</button>}<button type="button" className={styles.removeLarge} onClick={()=>removePrinter(activePrinter.id)}>حذف این چاپگر</button></div></div><div className={styles.formGrid}>
{printerFields.map(field=><label key={field.key} className={field.key==="hostComputer"&&activePrinter.connection==="USB"?styles.hostComputerField:undefined}>
<span>{field.label}</span>
{field.key==="hostComputer"&&activePrinter.connection==="USB" ? <div className={styles.hostComputerPicker}>
<input
  role="combobox"
  aria-expanded={hostComputerOpen}
  aria-controls="host-computer-options"
  aria-label="جست‌وجو و انتخاب سیستم میزبان"
  value={hostComputerOpen?hostComputerSearch:activePrinter.hostComputer}
  placeholder="برای انتخاب، کلیک و نام سیستم را جست‌وجو کن..."
  onFocus={()=>{setHostComputerSearch("");setHostComputerOpen(true);}}
  onClick={()=>{if(!hostComputerOpen){setHostComputerSearch("");setHostComputerOpen(true);}}}
  onChange={e=>{setHostComputerSearch(e.target.value);setHostComputerOpen(true);}}
/>
{hostComputerOpen&&<div className={styles.hostComputerOptions} id="host-computer-options" role="listbox">
<div className={styles.hostComputerOptionsHead}>
<span>سیستم‌های ثبت‌شده ({matchingHostSystems.length})</span>
<button type="button" onClick={()=>{setHostComputerOpen(false);setHostComputerSearch("");}}>بستن</button>
</div>
{matchingHostSystems.length===0 ? <p className={styles.hostComputerEmpty}>{assets.length===0?"ابتدا سیستم‌ها را در بخش سیستم‌های کامپیوتری ثبت کن.":"سیستمی با این نام پیدا نشد."}</p> : matchingHostSystems.map(asset=><button type="button" role="option" aria-selected={activePrinter.hostComputer===asset.hostname} key={asset.id} onMouseDown={e=>e.preventDefault()} onClick={()=>{updatePrinterField("hostComputer",asset.hostname);setHostComputerOpen(false);setHostComputerSearch("");}}>
<strong>{asset.owner.trim() || asset.hostname}</strong><span>{asset.owner.trim() ? asset.hostname : asset.deviceType}</span>
</button>)}
</div>}
</div> : ["deviceType","connection","sharing","printing","scanning"].includes(field.key)?<select value={activePrinter[field.key]} onChange={e=>updatePrinterField(field.key,e.target.value)}>{(field.key==="deviceType"?["پرینتر","اسکنر","چندکاره"]:field.key==="connection"?["شبکه","Wi-Fi","USB"]:["فعال","غیرفعال"]).map(v=><option key={v}>{v}</option>)}</select>:<input value={activePrinter[field.key]} placeholder={field.placeholder} onChange={e=>updatePrinterField(field.key,e.target.value)}/>}
</label>)}
</div><div className={styles.printerNotesSection}><label className={styles.printerNotesToggle}><input type="checkbox" checked={activePrinter.notesEnabled} onChange={e=>updatePrinterField("notesEnabled",e.target.checked)}/><span>افزودن توضیحات برای این پرینتر</span></label>{activePrinter.notesEnabled&&<label className={styles.printerNotesEditor}><span>متن توضیحات</span><textarea value={activePrinter.notes} placeholder="متن کامل توضیحات را وارد کنید..." maxLength={3000} rows={5} onChange={e=>updatePrinterField("notes",e.target.value)}/></label>}</div></>:<div className={styles.welcome}><div className={styles.welcomeIcon}>▤</div><h2>شناسنامه چاپگرها را ثبت کن</h2><p>برای شروع، اولین چاپگر یا اسکنر را اضافه کن.</p><div className={embedded ? styles.embeddedEditorActions : undefined}>
              <button type="button" className={styles.primary} onClick={addPrinter} disabled={!companyName.trim()}>افزودن اولین چاپگر</button>
              {embedded && <button type="button" className={styles.primary} onClick={addAsset} disabled={!companyName.trim()}>＋ افزودن سیستم</button>}
            </div></div>) : active ? (
            <>
              <div className={styles.editorHead}>
                <div>
                  <span className={styles.eyebrow}>ASSET PROFILE</span>
                  <h2>{active.owner || active.hostname || "مشخصات سیستم"}</h2>
                </div>
                <div className={embedded ? styles.embeddedEditorActions : undefined}>
                  {embedded && <button type="button" className={styles.primary} onClick={addAsset} disabled={!companyName.trim()}>＋ افزودن سیستم</button>}
                  <button type="button" className={styles.removeLarge} onClick={() => removeAsset(active.id)}>حذف این سیستم</button>
                </div>
              </div>
              {(active.hasCriticalNotes && Boolean(active.criticalNotes?.trim())) && (
                <div className={styles.editorNotesWarning} role="alert">
                  <strong>⚠ این سیستم دارای توضیحات تکمیلی است.</strong>
                  <span>پیش از حذف نرم‌افزارها، نصب مجدد ویندوز یا تغییر قطعات، توضیحات را بررسی کنید. در نسخه چاپی، توضیحات در صفحه {getCriticalNotesPageNumber(criticalAssets, active.id, firstCriticalPageNumber)} قرار دارد.</span>
                  <button type="button" onClick={() => document.getElementById("critical-notes-editor")?.scrollIntoView({ behavior: "smooth", block: "center" })}>مشاهده توضیحات این سیستم</button>
                </div>
              )}
              <div className={styles.formGrid}>
                {fields.map((field) => (
                  field.key === "gpu" ? (
                    <div className={styles.remoteField} key={field.key}>
                      <span>{field.label}</span>
                      <div className={styles.remoteOptions} role="group" aria-label="نوع کارت گرافیک">
                        {(() => {
                          const graphics = readGraphics(active.gpu);
                          const updateGraphics = (next: GraphicsInfo) => updateField("gpu", writeGraphics(next));
                          return <>
                            <div className={styles.remoteOption}>
                              <label><input type="checkbox" checked={graphics.type === "onboard"} onChange={(event) => updateGraphics({ type: event.target.checked ? "onboard" : "", model: "" })} /><span>OnBoard</span></label>
                            </div>
                            <div className={styles.remoteOption}>
                              <label><input type="checkbox" checked={graphics.type === "dedicated"} onChange={(event) => updateGraphics({ type: event.target.checked ? "dedicated" : "", model: event.target.checked ? graphics.model : "" })} /><span>Dedicated</span></label>
                              {graphics.type === "dedicated" && <input aria-label="مدل کارت گرافیک" placeholder="مدل کارت گرافیک را وارد کن" value={graphics.model} onChange={(event) => updateGraphics({ ...graphics, model: event.target.value })} />}
                            </div>
                          </>;
                        })()}
                      </div>
                    </div>
                  ) : (
                    field.key === "peripherals" ? (
                      <div className={styles.remoteField} key={field.key}>
                        <span>{field.label}</span>
                        <div className={styles.remoteOptions} role="group" aria-label="نرم‌افزارهای ریموت نصب‌شده">
                          {(() => {
                            const remote = readRemoteTools(active.peripherals);
                            const updateRemote = (next: RemoteTools) => updateField("peripherals", writeRemoteTools(next));
                            return <>
                              <div className={styles.remoteOption}>
                                <label><input type="checkbox" checked={remote.rustDesk.installed} onChange={(event) => updateRemote({ ...remote, rustDesk: { ...remote.rustDesk, installed: event.target.checked, code: event.target.checked ? remote.rustDesk.code : "" } })} /><span>درسان دسک</span></label>
                                {remote.rustDesk.installed && <input aria-label="کد درسان دسک" placeholder="کد درسان دسک" value={remote.rustDesk.code} onChange={(event) => updateRemote({ ...remote, rustDesk: { ...remote.rustDesk, code: event.target.value } })} />}
                              </div>
                              <div className={styles.remoteOption}>
                                <label><input type="checkbox" checked={remote.anyDesk.installed} onChange={(event) => updateRemote({ ...remote, anyDesk: { ...remote.anyDesk, installed: event.target.checked, code: event.target.checked ? remote.anyDesk.code : "" } })} /><span>انی‌دسک</span></label>
                                {remote.anyDesk.installed && <input aria-label="کد انی‌دسک" placeholder="کد انی‌دسک" value={remote.anyDesk.code} onChange={(event) => updateRemote({ ...remote, anyDesk: { ...remote.anyDesk, code: event.target.value } })} />}
                              </div>
                            </>;
                          })()}
                        </div>
                      </div>
                    ) : (
                    <label key={field.key}>
                      <span>{field.label}</span>
                      {field.key === "deviceType" ? (
                        <select value={active[field.key]} onChange={(event) => updateField(field.key, event.target.value as "PC" | "Laptop" | "All In One")}>
                          <option value="PC">PC</option>
                          <option value="Laptop">Laptop</option>
                          <option value="All In One">All In One</option>
                        </select>
                      ) : field.key === "notes" ? (
                        <input
                          value={active[field.key]}
                          placeholder={field.placeholder}
                          maxLength={100}
                          onChange={(event) => updateField(field.key, event.target.value)}
                        />
                      ) : (
                        <input
                          value={active[field.key] ?? ""}
                          placeholder={field.placeholder}
                          onChange={(event) => updateField(field.key, event.target.value)}
                        />
                      )}
                    </label>
                    )
                  )
                ))}
              </div>
              <section className={styles.criticalEditor} id="critical-notes-editor" aria-label="نکات حیاتی سیستم">
                <label className={styles.criticalToggle}>
                  <input type="checkbox" checked={active.hasCriticalNotes} onChange={(event) => updateCriticalToggle(event.target.checked)} />
                  <span>دارای توضیحات مهم / نکات حیاتی</span>
                </label>
                {active.hasCriticalNotes && (
                  <label className={styles.criticalText}>
                    <span>توضیحات مهم این سیستم (در بخش سوم چاپ می‌شود)</span>
                    <textarea value={active.criticalNotes} placeholder="مثلاً نرم‌افزار بیمه، حضور و غیاب، نرم‌افزار مالی، توکن بانکی، امضای دیجیتال یا قفل سخت‌افزاری..." rows={4} maxLength={1200} onChange={(event) => updateCriticalText(event.target.value)} />
                  </label>
                )}
              </section>
            </>
          ) : (
            <div className={styles.welcome}>
              <div className={styles.welcomeIcon}>▦</div>
              <h2>شناسنامه سیستم‌ها را ثبت کن</h2>
              <p>{companyName.trim() ? "برای شروع، سیستم اول را اضافه کن. اطلاعات هر سیستم جداگانه ذخیره می‌شود." : "اول نام شرکت را در کادر بالای صفحه وارد کن؛ بعد می‌توانی سیستم‌ها را اضافه کنی."}</p>
              <div className={embedded ? styles.embeddedEditorActions : undefined}>
                <button type="button" className={styles.primary} onClick={addAsset} disabled={!companyName.trim()}>افزودن اولین سیستم</button>
                {embedded && <button type="button" className={styles.primary} onClick={addPrinter} disabled={!companyName.trim()}>＋ افزودن چاپگر</button>}
              </div>
            </div>
          )}
        </section>
      </div>

      <section className={styles.security} aria-label="خروجی و پشتیبان‌گیری">
        <h2>پشتیبان‌گیری و بازیابی JSON</h2>
        <p>{embedded ? "فایل JSON را می‌توانی مستقیماً در همین فرم بازیابی کنی. تغییرات بازیابی‌شده ابتدا در فرم اعمال می‌شوند؛ برای ثبت دائمی آن‌ها در پروفایل شرکت، دکمه ذخیره تغییرات بالای فرم را بزن." : "در زمان خروجی می‌توانی فایل رمزگذاری‌شده یا بدون رمزگذاری بسازی. نسخه رمزگذاری‌شده با AES-256-GCM محافظت می‌شود. بازیابی فایل‌های رمزگذاری‌شده و بدون رمزگذاری پشتیبانی می‌شود."}</p>
        <div className={styles.fields}>
          <label><span>رمز اصلی فایل (برای خروجی رمزگذاری‌شده، حداقل ۱۴ کاراکتر)</span><input type="password" autoComplete="new-password" value={backupPassword} onChange={event => setBackupPassword(event.target.value)} placeholder="یک عبارت طولانی و منحصربه‌فرد" /></label>
          <label><span>تکرار رمز اصلی</span><input type="password" autoComplete="new-password" value={backupPasswordConfirm} onChange={event => setBackupPasswordConfirm(event.target.value)} placeholder="تکرار رمز" /></label>
        </div>
        <button type="button" disabled={!assets.length && !printers.length} onClick={() => downloadJson(assets, printers, companyName, backupPassword, backupPasswordConfirm)}>ساخت پشتیبان JSON</button>
        <div className={styles.import}>
          <label><span>رمز اصلی (فقط برای فایل رمزگذاری‌شده)</span><input type="password" autoComplete="current-password" value={importPassword} onChange={event => setImportPassword(event.target.value)} placeholder="رمز فایل پشتیبان" /></label>
          <label className={styles.file}>انتخاب فایل پشتیبان JSON<input type="file" id="itam-backup-file" accept=".json,application/json" onChange={event => setImportFile(event.target.files?.[0] || null)} /></label>
          <span className={styles.fileName}>{importFile ? importFile.name : "هنوز فایلی انتخاب نشده است"}</span>
          <button type="button" disabled={!importFile} onClick={() => { const input = document.getElementById("itam-backup-file") as HTMLInputElement | null; if (!input) return; importBackup({ target: input } as unknown as ChangeEvent<HTMLInputElement>, importPassword); }}>بازیابی اطلاعات از فایل</button>
        </div>
        
      </section>

      <div className={styles.printRoot}>
        {printPages.map((page, pageIndex) => (
          <section className={`${styles.printPage} ${page.kind === "systems" && criticalAssets.length > 0 ? styles.printPageWithAttention : ""}`} key={page.kind + "-" + pageIndex}>
            <header className={styles.printHeader}>
              <strong>
                {companyInventoryTitle(companyName)} · {page.kind === "systems" ? "بخش اول: سیستم‌های کامپیوتری" : "بخش دوم: پرینتر و اسکنر"}
                {page.kind === "systems" && pageIndex === systemPageCount - 1 ? " · پایان بخش سیستم‌ها" : ""}
              </strong>
              <span>{page.kind === "systems" ? "Computer Systems" : "Printers & Scanners"}</span>
              <span>صفحه {pageIndex + 1} از {totalPrintPages}</span>
            </header>
            {page.kind === "systems" && criticalAssets.length > 0 && (
              <div className={styles.printTechnicianAttentionBar}>
                <b>⚠ توجه کارشناسان:</b>
                <span>{criticalAssets.length.toLocaleString("fa-IR")} سیستم دارای توضیحات تکمیلی است؛ پیش از حذف اطلاعات، نصب مجدد ویندوز یا تغییر قطعات، حتماً بخش توضیحات را مطالعه کنید.</span>
              </div>
            )}
            <div className={page.kind === "systems" ? styles.printSystemGrid : styles.printGrid}>
              {page.kind === "systems" ? page.items.map((asset, index) => (
                <article className={styles.printCard} key={asset.id}>
                  <div className={styles.companyWatermark} aria-hidden="true">{companyName.trim()}</div>
                  <div className={styles.cardHead}>
                    <strong>سیستم {String((page.pageNumber - 1) * 8 + index + 1).padStart(2, "0")}{asset.hasCriticalNotes && Boolean(asset.criticalNotes?.trim()) && <span className={styles.printNotesBadge}>⚠ توضیحات</span>}</strong>
                    <span>{asset.updatedAt || "—"}</span>
                  </div>
                  <div className={styles.printSpecs}>
                    {fields.filter((field) => field.key !== "updatedAt").map((field) => (
                      <div className={styles.printSpecItem} key={field.key}>
                        <div className={styles.printField}>
                          <b>{field.label}:</b>
                          <span>{field.key === "peripherals" ? (remoteToolsLabel(asset.peripherals) || "—") : field.key === "gpu" ? (graphicsPrintValue(asset.gpu) || "—") : (asset[field.key] || "—")}</span>
                        </div>

                      </div>
                    ))}
                  </div>
                  <div className={styles.handwrittenLine} aria-label="فضای خالی برای یادداشت دستی" />
                </article>
              )) : page.items.map((printer, index) => (
                <article className={styles.printCard} key={printer.id}>
                  <div className={styles.companyWatermark} aria-hidden="true">{companyName.trim()}</div>
                  <div className={styles.cardHead}>
                    <strong>چاپگر {String((page.pageNumber - 1) * 8 + index + 1).padStart(2, "0")}</strong>
                    <span>{printer.updatedAt || "—"}</span>
                  </div>
                  <div className={styles.printField}><b>تاریخ ثبت یا بررسی:</b><span>{printer.registeredAt || "—"}</span></div>
                  {printerFields.filter((field) => field.key !== "updatedAt" && field.key !== "registeredAt").map((field) => (
                    <div className={styles.printField} key={field.key}>
                      <b>{field.label}:</b>
                      <span>{printer[field.key] || "—"}</span>
                    </div>
                  ))}
                  {printer.notesEnabled && printer.notes.trim() && <div className={styles.printerFootnote}><b>توضیحات:</b> {printer.notes}</div>}
                </article>
              ))}
            </div>
            <div className={styles.printApproval}>
              <span>تأیید اطلاعات این صفحه: هرگونه اصلاح یا الحاق پس از امضا نیازمند تأیید مجدد است.</span>
              <span>امضای مسئول: ______________　 تاریخ: __________</span>
            </div>
            <div className={styles.printSummary}>
              <strong>جمع کل دارایی‌ها</strong>
              <span>سیستم‌های کامپیوتری: {assets.length.toLocaleString("fa-IR")}</span>
              <span>پرینتر و اسکنر: {printers.length.toLocaleString("fa-IR")}</span>
              <b>مجموع: {(assets.length + printers.length).toLocaleString("fa-IR")} دستگاه</b>
            </div>
          </section>
        ))}
        {criticalPages.map((page, pageIndex) => (
          <section className={styles.printPage} key={"critical-" + pageIndex}>
            <header className={styles.printHeader}>
              <strong>{companyInventoryTitle(companyName)} · بخش سوم: نکات حیاتی سیستم‌ها</strong>
              <span>Critical System Notes</span>
              <span>صفحه {printPages.length + pageIndex + 1} از {totalPrintPages}</span>
            </header>
            <div className={styles.printGrid}>
              {page.map((asset) => (
                <article className={styles.printCard} key={"critical-" + asset.id}>
                  <div className={styles.companyWatermark} aria-hidden="true">{companyName.trim()}</div>
                  <div className={styles.cardHead}>
                    <strong>سیستم {String(assets.findIndex((item) => item.id === asset.id) + 1).padStart(2, "0")} · {asset.owner || asset.hostname || "بدون نام"}</strong>
                    <span>نکات حیاتی</span>
                  </div>
                  <div className={styles.criticalPrintText}>{asset.criticalNotes || "—"}</div>
                </article>
              ))}
            </div>
            <div className={styles.printApproval}>
              <span>تأیید اطلاعات این صفحه: هرگونه اصلاح یا الحاق پس از امضا نیازمند تأیید مجدد است.</span>
              <span>امضای مسئول: ______________　 تاریخ: __________</span>
            </div>
            <div className={styles.printSummary}>
              <strong>جمع کل دارایی‌ها</strong>
              <span>سیستم‌های کامپیوتری: {assets.length.toLocaleString("fa-IR")}</span>
              <span>پرینتر و اسکنر: {printers.length.toLocaleString("fa-IR")}</span>
              <b>مجموع: {(assets.length + printers.length).toLocaleString("fa-IR")} دستگاه</b>
            </div>
          </section>
        ))}
      </div>

      <footer className={styles.footer}>
        <span>Asset Management · fayyazzadeh.ir</span>
        <span>نشست موقت · بدون ذخیره‌سازی خودکار</span>
      </footer>
    </main>
  );
}
