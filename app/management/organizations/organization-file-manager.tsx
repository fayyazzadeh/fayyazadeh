"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sanitizeOrganizationFileName, validateOrganizationFile } from "@/lib/organization-file-policy.mjs";

type CompanyFile = {
  id: string;
  organization_id: string;
  display_name: string;
  category: "itam" | "service-access" | "network" | "server" | "other";
  mime_type: string;
  size_bytes: number;
  created_by: string;
  created_at: string;
  updated_at: string;
};
type SheetPreview = { name: string; rows: string[][] };
type Preview = { kind: "json"; name: string; content: string } | { kind: "xlsx"; name: string; sheets: SheetPreview[]; active: number };

const categories = [
  { value: "itam", label: "ITAM و تجهیزات" },
  { value: "service-access", label: "Service Access" },
  { value: "network", label: "شبکه" },
  { value: "server", label: "سرور" },
  { value: "other", label: "سایر فایل‌ها" },
] as const;
const panel: React.CSSProperties = { border: "1px solid rgba(139,234,240,.14)", borderRadius: 13, background: "rgba(11,31,37,.88)", padding: 16 };
const field: React.CSSProperties = { minWidth: 0, border: "1px solid rgba(139,234,240,.18)", borderRadius: 9, background: "#09191e", color: "#eafbfc", padding: "9px 11px", font: "inherit", fontSize: ".76rem" };
const action: React.CSSProperties = { border: "1px solid rgba(0,217,232,.28)", borderRadius: 9, background: "rgba(0,217,232,.09)", color: "#a9f3f5", padding: "8px 11px", font: "inherit", fontSize: ".72rem", cursor: "pointer" };
const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

async function requestData(body: Record<string, unknown>) {
  const response = await fetch("/api/management/data", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "ارتباط با مخزن فایل‌ها برقرار نشد.");
  return result;
}

function safeJsonPreview(value: unknown): string {
  const redact = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(redact);
    if (!input || typeof input !== "object") return input;
    return Object.fromEntries(Object.entries(input as Record<string, unknown>).map(([key, item]) => [
      key,
      /password|secret|token|credential/i.test(key) && typeof item === "string" && item ? "••••••••" : redact(item),
    ]));
  };
  return JSON.stringify(redact(value), null, 2);
}

function normalizeZipPath(target: string) {
  const parts: string[] = [];
  for (const part of (target.startsWith("/") ? target.slice(1) : "xl/" + target).split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}
function columnIndex(reference: string) {
  const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? "A";
  let value = 0;
  for (const char of letters) value = value * 26 + char.charCodeAt(0) - 64;
  return value - 1;
}
async function parseXlsx(file: File): Promise<SheetPreview[]> {
  const buffer = await file.arrayBuffer(), bytes = new Uint8Array(buffer), view = new DataView(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("ساختار فایل Excel معتبر نیست.");
  const decoder = new TextDecoder(), entries = new Map<string, { method: number; size: number; offset: number }>();
  const count = view.getUint16(eocd + 10, true); let cursor = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("فهرست داخلی فایل Excel قابل خواندن نیست.");
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true);
    entries.set(decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength)), { method: view.getUint16(cursor + 10, true), size: view.getUint32(cursor + 20, true), offset: view.getUint32(cursor + 42, true) });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  const readEntry = async (name: string): Promise<string | null> => {
    const entry = entries.get(name); if (!entry) return null;
    const offset = entry.offset;
    if (view.getUint32(offset, true) !== 0x04034b50) throw new Error("یکی از بخش‌های فایل Excel خراب است.");
    const nameLength = view.getUint16(offset + 26, true), extraLength = view.getUint16(offset + 28, true);
    const compressed = bytes.slice(offset + 30 + nameLength + extraLength, offset + 30 + nameLength + extraLength + entry.size);
    let output: ArrayBuffer;
    if (entry.method === 0) output = compressed.slice().buffer;
    else if (entry.method === 8) output = await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
    else throw new Error("روش فشرده‌سازی فایل Excel پشتیبانی نمی‌شود.");
    return decoder.decode(output);
  };
  const parseXml = (source: string, label: string) => {
    const doc = new DOMParser().parseFromString(source, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("ساختار " + label + " معتبر نیست.");
    return doc;
  };
  const workbookXml = await readEntry("xl/workbook.xml"), relsXml = await readEntry("xl/_rels/workbook.xml.rels");
  if (!workbookXml || !relsXml) throw new Error("این فایل، یک فایل Excel استاندارد با پسوند xlsx نیست.");
  const workbook = parseXml(workbookXml, "فهرست شیت‌ها"), rels = parseXml(relsXml, "ارتباط شیت‌ها");
  const relationships = new Map<string, string>();
  rels.querySelectorAll("Relationship").forEach((item) => relationships.set(item.getAttribute("Id") ?? "", item.getAttribute("Target") ?? ""));
  const sharedXml = await readEntry("xl/sharedStrings.xml");
  const shared = sharedXml ? Array.from(parseXml(sharedXml, "متن‌های مشترک").querySelectorAll("si")).map((item) => Array.from(item.querySelectorAll("t")).map((t) => t.textContent ?? "").join("")) : [];
  const sheets: SheetPreview[] = [];
  for (const node of Array.from(workbook.querySelectorAll("sheets > sheet"))) {
    const name = node.getAttribute("name") ?? "Sheet";
    const relationId = node.getAttribute("r:id") ?? node.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? "";
    const target = relationships.get(relationId); if (!target) continue;
    const xml = await readEntry(normalizeZipPath(target)); if (!xml) continue;
    const doc = parseXml(xml, name), rows: string[][] = [];
    for (const rowNode of Array.from(doc.querySelectorAll("sheetData > row"))) {
      const rowNumber = Number(rowNode.getAttribute("r") ?? rows.length + 1), row: string[] = [];
      for (const cell of Array.from(rowNode.querySelectorAll(":scope > c"))) {
        const index = columnIndex(cell.getAttribute("r") ?? "A"), type = cell.getAttribute("t");
        let value = cell.querySelector("v")?.textContent ?? "";
        if (type === "s") value = shared[Number(value)] ?? value;
        else if (type === "inlineStr") value = Array.from(cell.querySelectorAll("is t")).map((t) => t.textContent ?? "").join("");
        else if (type === "b") value = value === "1" ? "TRUE" : "FALSE";
        row[index] = value;
      }
      if (row.length) rows.push([String(rowNumber), ...row.map((value) => value ?? "")]);
    }
    sheets.push({ name, rows });
  }
  if (!sheets.length) throw new Error("هیچ شیت قابل‌خواندنی در فایل پیدا نشد.");
  return sheets;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
function formatDate(value: string) {
  try { return new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)); }
  catch { return value; }
}

export default function OrganizationFileManager({ organizationId, disabled = false }: { organizationId: string; disabled?: boolean }) {
  const [files, setFiles] = useState<CompanyFile[]>([]);
  const [category, setCategory] = useState<CompanyFile["category"]>("other");
  const [filter, setFilter] = useState<"all" | CompanyFile["category"]>("all");
  const [busy, setBusy] = useState(false);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewSearch, setPreviewSearch] = useState("");
  const uploadRef = useRef<HTMLInputElement>(null);

  const loadFiles = useCallback(async () => {
    const result = await requestData({ action: "file-list", entity: "organization_files", organizationId });
    setFiles(result.data ?? []);
  }, [organizationId]);
  useEffect(() => { setFiles([]); setError(""); setMessage(""); loadFiles().catch((e) => setError(e instanceof Error ? e.message : "دریافت فایل‌ها انجام نشد.")); }, [loadFiles]);

  const visibleFiles = useMemo(() => files.filter((file) => filter === "all" || file.category === filter), [files, filter]);
  const activeSheet = preview?.kind === "xlsx" ? preview.sheets[preview.active] : null;
  const filteredRows = useMemo(() => {
    if (!activeSheet) return [];
    const dataRows = activeSheet.rows.slice(1);
    const query = previewSearch.trim().toLocaleLowerCase();
    return query ? dataRows.filter((row) => row.some((value) => value.toLocaleLowerCase().includes(query))) : dataRows;
  }, [activeSheet, previewSearch]);
  const maxColumns = activeSheet ? Math.max(0, ...activeSheet.rows.map((row) => row.length - 1)) : 0;

  async function uploadFile(file?: File) {
    if (!file) return;
    const validation = validateOrganizationFile(file);
    if (!validation.valid) { setError(validation.error); if (uploadRef.current) uploadRef.current.value = ""; return; }
    setBusy(true); setError(""); setMessage("");
    const mimeType = file.type || "application/octet-stream";
    try {
      const signed = await requestData({ action: "file-create-upload", entity: "organization_files", organizationId, fileName: sanitizeOrganizationFileName(file.name), mimeType, sizeBytes: file.size, category });
      const uploaded = await fetch(signed.data.uploadUrl, { method: "PUT", headers: { "content-type": mimeType }, body: file });
      if (!uploaded.ok) throw new Error("بارگذاری فایل در فضای ذخیره‌سازی ناموفق بود.");
      await requestData({ action: "file-finalize-upload", entity: "organization_files", organizationId, fileId: signed.data.fileId, objectPath: signed.data.objectPath, fileName: sanitizeOrganizationFileName(file.name), mimeType, sizeBytes: file.size, category });
      await loadFiles(); setMessage("فایل با موفقیت به پروفایل شرکت اضافه شد.");
    } catch (e) { setError(e instanceof Error ? e.message : "بارگذاری فایل انجام نشد."); }
    finally { setBusy(false); if (uploadRef.current) uploadRef.current.value = ""; }
  }

  async function signedDownload(file: CompanyFile) {
    const result = await requestData({ action: "file-download", entity: "organization_files", organizationId, id: file.id });
    return String(result.data?.signedUrl ?? "");
  }
  async function downloadFile(file: CompanyFile) {
    setBusyFileId(file.id); setError("");
    try { const url = await signedDownload(file); if (!url) throw new Error("لینک دانلود دریافت نشد."); const link = document.createElement("a"); link.href = url; link.download = file.display_name; link.rel = "noopener"; document.body.appendChild(link); link.click(); link.remove(); }
    catch (e) { setError(e instanceof Error ? e.message : "دانلود فایل انجام نشد."); }
    finally { setBusyFileId(null); }
  }
  async function previewFile(file: CompanyFile) {
    setBusyFileId(file.id); setError(""); setPreviewSearch("");
    try {
      const url = await signedDownload(file), response = await fetch(url);
      if (!response.ok) throw new Error("دریافت فایل برای پیش‌نمایش انجام نشد.");
      if (file.display_name.toLowerCase().endsWith(".json") || file.mime_type.includes("json")) {
        const parsed = JSON.parse(await response.text());
        setPreview({ kind: "json", name: file.display_name, content: safeJsonPreview(parsed) });
      } else if (file.display_name.toLowerCase().endsWith(".xlsx")) {
        const blob = await response.blob(), localFile = new File([blob], file.display_name, { type: MIME_XLSX });
        setPreview({ kind: "xlsx", name: file.display_name, sheets: await parseXlsx(localFile), active: 0 });
      } else {
        throw new Error("پیش‌نمایش داخلی برای این نوع فایل در دسترس نیست؛ از گزینه دانلود استفاده کنید.");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "پیش‌نمایش فایل انجام نشد."); }
    finally { setBusyFileId(null); }
  }
  async function renameFile(file: CompanyFile) {
    const next = window.prompt("نام جدید فایل را وارد کنید:", file.display_name);
    if (next === null) return;
    const displayName = sanitizeOrganizationFileName(next);
    if (!displayName || !displayName.includes(".")) { setError("نام فایل باید معتبر و دارای پسوند باشد."); return; }
    setBusyFileId(file.id); setError("");
    try { await requestData({ action: "file-rename", entity: "organization_files", organizationId, id: file.id, displayName }); await loadFiles(); setMessage("نام فایل تغییر کرد."); }
    catch (e) { setError(e instanceof Error ? e.message : "تغییر نام فایل انجام نشد."); }
    finally { setBusyFileId(null); }
  }
  async function deleteFile(file: CompanyFile) {
    if (!window.confirm("فایل «" + file.display_name + "» برای همیشه از فضای ذخیره‌سازی حذف شود؟")) return;
    setBusyFileId(file.id); setError("");
    try { await requestData({ action: "file-delete", entity: "organization_files", organizationId, id: file.id }); await loadFiles(); setMessage("فایل حذف شد."); }
    catch (e) { setError(e instanceof Error ? e.message : "حذف فایل انجام نشد."); }
    finally { setBusyFileId(null); }
  }

  return (
    <section style={{ display: "grid", gap: 14 }}>
      <div style={{ ...panel, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div><h3 style={{ margin: "0 0 5px", fontSize: "1rem" }}>مدیریت فایل‌های شرکت</h3><p style={{ margin: 0, color: "#88a6aa", fontSize: ".72rem", lineHeight: 1.8 }}>فایل‌ها در فضای خصوصی شرکت ذخیره می‌شوند و فقط از طریق نشست مجاز مدیریت قابل دسترسی هستند.</p></div>
        <span style={{ color: "#9cebf0", fontSize: ".74rem" }}>{files.length.toLocaleString("fa-IR")} فایل</span>
      </div>
      <div style={{ ...panel, display: "grid", gridTemplateColumns: "minmax(160px,1fr) minmax(180px,1.3fr) auto", gap: 10, alignItems: "end" }}>
        <label style={{ display: "grid", gap: 6, color: "#9cb7bb", fontSize: ".72rem" }}>دسته‌بندی فایل
          <select value={category} onChange={(e) => setCategory(e.target.value as CompanyFile["category"])} style={field}>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
        </label>
        <div style={{ color: "#789398", fontSize: ".7rem", lineHeight: 1.8 }}>حداکثر حجم هر فایل: ۵۰ مگابایت. فرمت‌های مجاز: Excel، JSON، PDF، Word، PowerPoint، CSV، TXT و تصاویر.</div>
        <button type="button" disabled={disabled || busy} onClick={() => uploadRef.current?.click()} style={action}>{busy ? "در حال انجام..." : "＋ افزودن فایل"}</button>
        <input ref={uploadRef} type="file" hidden accept=".json,.xlsx,.xls,.csv,.pdf,.docx,.doc,.pptx,.ppt,.txt,.png,.jpg,.jpeg,application/json,application/pdf" onChange={(e) => void uploadFile(e.target.files?.[0])} />
      </div>
      <div style={{ ...panel, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, color: "#9cb7bb", fontSize: ".72rem" }}>نمایش دسته
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} style={field}><option value="all">همه فایل‌ها</option>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
        </label>
        <button type="button" disabled={busy} style={action} onClick={() => loadFiles().catch((e) => setError(e instanceof Error ? e.message : "بروزرسانی فهرست انجام نشد."))}>بروزرسانی فهرست</button>
      </div>
      {error && <p role="alert" style={{ margin: 0, color: "#ff9f91", fontSize: ".74rem" }}>{error}</p>}
      {message && <p role="status" style={{ margin: 0, color: "#a9d8c5", fontSize: ".74rem" }}>{message}</p>}
      <div style={{ ...panel, overflowX: "auto", padding: 0 }}>
        <table style={{ width: "100%", minWidth: 760, borderCollapse: "collapse", fontSize: ".72rem" }}>
          <thead><tr style={{ background: "rgba(0,217,232,.06)", color: "#9cb7bb", textAlign: "right" }}>
            {["نام فایل", "دسته‌بندی", "حجم", "تاریخ بارگذاری", "عملیات"].map((item) => <th key={item} style={{ padding: "12px 10px", borderBottom: "1px solid rgba(139,234,240,.12)", whiteSpace: "nowrap" }}>{item}</th>)}
          </tr></thead>
          <tbody>
            {visibleFiles.map((file) => {
              const categoryLabel = categories.find((item) => item.value === file.category)?.label ?? "سایر";
              const isBusy = busyFileId === file.id;
              return <tr key={file.id}>
                <td style={{ padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.07)", color: "#e3f6f7", overflowWrap: "anywhere", maxWidth: 340 }}>▤ {file.display_name}<small style={{ display: "block", color: "#6f8e93", marginTop: 4 }}>{file.mime_type}</small></td>
                <td style={{ padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.07)", color: "#9cb7bb" }}>{categoryLabel}</td>
                <td style={{ padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.07)", color: "#9cb7bb", whiteSpace: "nowrap" }}>{formatSize(Number(file.size_bytes))}</td>
                <td style={{ padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.07)", color: "#9cb7bb", whiteSpace: "nowrap" }}>{formatDate(file.created_at)}</td>
                <td style={{ padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.07)" }}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button type="button" disabled={isBusy || busy} style={action} onClick={() => void previewFile(file)}>{isBusy ? "..." : "مشاهده"}</button>
                    <button type="button" disabled={isBusy || busy} style={action} onClick={() => void downloadFile(file)}>دانلود</button>
                    <button type="button" disabled={isBusy || busy} style={action} onClick={() => void renameFile(file)}>تغییر نام</button>
                    <button type="button" disabled={isBusy || busy} style={{ ...action, color: "#ffb5a8", borderColor: "rgba(255,130,113,.25)" }} onClick={() => void deleteFile(file)}>حذف</button>
                  </div>
                </td>
              </tr>;
            })}
            {visibleFiles.length === 0 && <tr><td colSpan={5} style={{ padding: 24, textAlign: "center", color: "#829da1" }}>برای این شرکت هنوز فایلی ثبت نشده است.</td></tr>}
          </tbody>
        </table>
      </div>
      {preview && (
        <div role="dialog" aria-modal="true" aria-label="پیش‌نمایش فایل" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.78)", display: "grid", placeItems: "center", padding: 18 }}>
          <section style={{ width: "min(1100px,96vw)", maxHeight: "90vh", overflow: "auto", background: "#0b1f25", border: "1px solid rgba(139,234,240,.2)", borderRadius: 14, padding: 16, display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><b style={{ color: "#eafbfc", overflowWrap: "anywhere" }}>{preview.name}</b><button type="button" style={action} onClick={() => setPreview(null)}>بستن پیش‌نمایش</button></div>
            {preview.kind === "json" ? <pre dir="ltr" style={{ margin: 0, padding: 14, background: "#061317", color: "#b9d8dc", borderRadius: 9, overflow: "auto", maxHeight: "75vh", fontSize: ".72rem", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{preview.content}</pre> : (
              <>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{preview.sheets.map((sheet, index) => <button key={sheet.name + index} type="button" style={{ ...action, background: preview.active === index ? "rgba(0,217,232,.2)" : "rgba(255,255,255,.025)" }} onClick={() => { setPreview({ ...preview, active: index }); setPreviewSearch(""); }}>{sheet.name}</button>)}</div>
                <input value={previewSearch} onChange={(e) => setPreviewSearch(e.target.value)} placeholder="جست‌وجو در شیت..." style={field} />
                {activeSheet && <div style={{ overflow: "auto", maxHeight: "68vh", border: "1px solid rgba(139,234,240,.12)", borderRadius: 9 }}>
                  <table style={{ borderCollapse: "collapse", minWidth: Math.max(600, maxColumns * 150 + 55), width: "100%", fontSize: ".7rem" }}>
                    <thead><tr>{Array.from({ length: maxColumns + 1 }, (_, index) => <th key={index} style={{ position: "sticky", top: 0, background: "#10272d", color: "#b8d5d8", padding: 9, textAlign: "right" }}>{index === 0 ? "ردیف" : activeSheet.rows[0]?.[index] || "ستون " + index}</th>)}</tr></thead>
                    <tbody>{filteredRows.map((row, index) => <tr key={row[0] + "-" + index}>{Array.from({ length: maxColumns + 1 }, (_, col) => <td key={col} style={{ padding: 9, color: "#d8e8e9", borderTop: "1px solid rgba(139,234,240,.07)", maxWidth: 300, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{col === 0 ? row[0] : (/password|رمز|secret|token|credential/i.test(activeSheet.rows[0]?.[col] ?? "") && row[col] ? "••••••••" : row[col] ?? "")}</td>)}</tr>)}</tbody>
                  </table>
                </div>}
              </>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
