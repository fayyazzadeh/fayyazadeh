"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import OrganizationFileManager from "./organization-file-manager";
import { decodeOrganizationBackup } from "@/lib/organization-backup.mjs";

type Row = Record<string, unknown> & { id: string };
type Field = { key: string; label: string; type?: "text" | "textarea" | "number" | "password" | "checkbox" };
type Organization = Row & { name: string; slug: string };

const fieldSets = {
  assets: [
    { key: "hostname", label: "نام کامپیوتر" }, { key: "owner", label: "مسئول سیستم" },
    { key: "internal_user_id", label: "شناسه کاربر داخلی" }, { key: "device_type", label: "نوع دستگاه (PC / Laptop / All In One)" },
    { key: "motherboard", label: "مادربرد" }, { key: "cpu", label: "پردازنده" }, { key: "ram", label: "RAM" },
    { key: "storage", label: "حافظه ذخیره‌سازی" }, { key: "gpu", label: "گرافیک" }, { key: "peripherals", label: "تجهیزات جانبی" },
    { key: "monitor", label: "مانیتور" }, { key: "critical_notes", label: "توجه کارشناس", type: "textarea" },
    { key: "has_critical_notes", label: "دارای نکته مهم", type: "checkbox" }, { key: "notes", label: "توضیحات", type: "textarea" },
  ] satisfies Field[],
  printers: [
    { key: "name", label: "نام پرینتر" }, { key: "model", label: "مدل" }, { key: "cartridge_model", label: "مدل کارتریج" }, { key: "device_type", label: "نوع دستگاه" },
    { key: "connection", label: "نوع اتصال" }, { key: "network_address", label: "IP / آدرس شبکه" },
    { key: "host_computer", label: "سیستم میزبان" }, { key: "sharing", label: "اشتراک‌گذاری" },
    { key: "printing", label: "وضعیت چاپ" }, { key: "scanning", label: "وضعیت اسکن" },
    { key: "notes_enabled", label: "دارای توضیحات", type: "checkbox" }, { key: "notes", label: "توضیحات", type: "textarea" },
  ] satisfies Field[],
  sheets: [{ key: "title", label: "عنوان شیت" }, { key: "sort_order", label: "ترتیب", type: "number" }] satisfies Field[],
  services: [
    { key: "name", label: "نام سرویس" }, { key: "address", label: "نشانی / مسیر" }, { key: "url", label: "URL" },
    { key: "ip", label: "IP" }, { key: "owner", label: "مسئول سرویس" }, { key: "notes", label: "توضیحات", type: "textarea" },
    { key: "sort_order", label: "ترتیب", type: "number" },
  ] satisfies Field[],
  accounts: [
    { key: "username", label: "نام کاربری" }, { key: "password", label: "رمز عبور", type: "password" },
    { key: "role", label: "سطح دسترسی / نقش" }, { key: "notes", label: "توضیحات", type: "textarea" },
    { key: "sort_order", label: "ترتیب", type: "number" },
  ] satisfies Field[],
};

const inputStyle: React.CSSProperties = { width: "100%", minWidth: 0, padding: "10px 12px", borderRadius: 9, border: "1px solid rgba(139,234,240,.18)", background: "#09191e", color: "#eafbfc", font: "inherit", fontSize: ".8rem", outline: "none" };
const buttonStyle: React.CSSProperties = { border: "1px solid rgba(0,217,232,.28)", borderRadius: 9, background: "rgba(0,217,232,.09)", color: "#a9f3f5", padding: "9px 13px", font: "inherit", fontSize: ".76rem", cursor: "pointer" };
const cardStyle: React.CSSProperties = { border: "1px solid rgba(139,234,240,.14)", borderRadius: 13, background: "rgba(11,31,37,.88)", padding: 16 };
const normalizeCompanyCode = (value: string) => value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))).replace(/\D/g, "").slice(0, 4);

async function requestData(body: Record<string, unknown>) {
  const response = await fetch("/api/management/data", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "خطا در ارتباط با پایگاه داده");
  return result;
}


function toArrayBuffer(bytes: Uint8Array): ArrayBuffer { const copy = new Uint8Array(bytes.byteLength); copy.set(bytes); return copy.buffer; }
function encodeBase64(bytes: Uint8Array) { let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary); }
function decodeBase64(value: string) { return Uint8Array.from(atob(value), (char) => char.charCodeAt(0)); }
async function deriveBackupKey(passphrase: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: toArrayBuffer(salt), iterations: 310000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

function RecordEditor({ title, entity, organizationId, rows, fields, labelField, extra, onReload }: {
  title: string; entity: string; organizationId: string; rows: Row[]; fields: Field[]; labelField: string;
  extra?: Record<string, unknown>; onReload: () => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setValues({}); setEditingId(null); }, [entity, organizationId, extra?.service_id, extra?.sheet_id]);
  const setField = (key: string, value: unknown) => setValues((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await requestData({ action: "save", entity, organizationId, payload: { ...values, ...(editingId ? { id: editingId } : {}), ...(extra ?? {}) } });
      setValues({}); setEditingId(null); await onReload();
    } catch (e) { setError(e instanceof Error ? e.message : "ذخیره اطلاعات انجام نشد"); }
    finally { setBusy(false); }
  }

  function edit(row: Row) {
    const next: Record<string, unknown> = {};
    for (const field of fields) next[field.key] = row[field.key] ?? (field.type === "checkbox" ? false : "");
    setValues(next); setEditingId(row.id);
  }

  async function remove(row: Row) {
    if (!window.confirm("این رکورد حذف شود؟")) return;
    setBusy(true); setError("");
    try {
      await requestData({ action: "delete", entity, organizationId, id: row.id, ...(extra ?? {}) });
      if (editingId === row.id) { setValues({}); setEditingId(null); }
      await onReload();
    } catch (e) { setError(e instanceof Error ? e.message : "حذف اطلاعات انجام نشد"); }
    finally { setBusy(false); }
  }

  return (
    <section style={{ ...cardStyle, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h3 style={{ margin: 0, fontSize: "1rem" }}>{title}</h3><span style={{ color: "#729095", fontSize: ".72rem" }}>{rows.length} رکورد</span>
      </div>
      <form onSubmit={submit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>
        {fields.map((field) => (
          <label key={field.key} style={{ display: "grid", gap: 6, color: "#9cb7bb", fontSize: ".73rem" }}>
            {field.type === "checkbox" ? (
              <span style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40 }}><input type="checkbox" checked={Boolean(values[field.key])} onChange={(e) => setField(field.key, e.target.checked)} />{field.label}</span>
            ) : field.type === "textarea" ? (
              <>{field.label}<textarea rows={2} style={inputStyle} value={String(values[field.key] ?? "")} onChange={(e) => setField(field.key, e.target.value)} /></>
            ) : (
              <>{field.label}<input required={["name", "title"].includes(field.key) || (entity === "assets" && ["hostname", "device_type"].includes(field.key))} type={field.type === "number" ? "number" : field.type === "password" ? "password" : "text"} style={inputStyle} value={String(values[field.key] ?? "")} onChange={(e) => setField(field.key, field.type === "number" ? Number(e.target.value) : e.target.value)} /></>
            )}
          </label>
        ))}
        <div style={{ display: "flex", alignItems: "end", gap: 8 }}>
          <button type="submit" disabled={busy} style={buttonStyle}>{busy ? "در حال ذخیره..." : editingId ? "ذخیره تغییرات" : "ثبت اطلاعات"}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setValues({}); }} style={{ ...buttonStyle, borderColor: "rgba(255,255,255,.15)", color: "#a8bdc0" }}>لغو ویرایش</button>}
        </div>
      </form>
      {entity === "accounts" && <p style={{ margin: 0, color: "#e6c58d", fontSize: ".72rem", lineHeight: 1.9 }}>رمز عبور در پایگاه داده به‌صورت رمزنگاری‌شده نگهداری می‌شود. در فهرست فقط مدیر احراز هویت‌شده امکان مشاهده آن را دارد.</p>}
      {error && <p role="alert" style={{ color: "#ff9f91", margin: 0, fontSize: ".75rem" }}>{error}</p>}
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((row) => (
          <div key={row.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "10px 12px", borderRadius: 9, background: "rgba(255,255,255,.025)", border: "1px solid rgba(139,234,240,.08)" }}>
            <div style={{ minWidth: 0 }}>
              <b style={{ display: "block", color: "#e3f6f7", fontSize: ".8rem", overflowWrap: "anywhere" }}>{String(row[labelField] ?? "بدون عنوان")}</b>
              <small style={{ color: "#779398", fontSize: ".68rem" }}>{fields.filter((f) => f.key !== labelField && row[f.key] && f.type !== "password").slice(0, 3).map((f) => f.label + ": " + String(row[f.key])).join(" · ")}</small>
            </div>
            <div style={{ display: "flex", gap: 7 }}>
              <button type="button" style={buttonStyle} onClick={() => edit(row)}>ویرایش</button>
              <button type="button" style={{ ...buttonStyle, borderColor: "rgba(255,130,113,.25)", color: "#ffb5a8" }} disabled={busy} onClick={() => remove(row)}>حذف</button>
            </div>
          </div>
        ))}
        {rows.length === 0 && <p style={{ color: "#779398", fontSize: ".76rem", margin: 0 }}>هنوز رکوردی ثبت نشده است.</p>}
      </div>
    </section>
  );
}

export default function OrganizationsClient() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selected, setSelected] = useState<Organization | null>(null);
  const [tab, setTab] = useState<"itam" | "access" | "files">("itam");
  const [assets, setAssets] = useState<Row[]>([]);
  const [printers, setPrinters] = useState<Row[]>([]);
  const [sheets, setSheets] = useState<Row[]>([]);
  const [services, setServices] = useState<Row[]>([]);
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [selectedSheetId, setSelectedSheetId] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const loadOrganizations = useCallback(async () => {
    const result = await requestData({ action: "list", entity: "organizations" });
    const sorted = (result.data ?? []).slice().sort((a: Organization, b: Organization) => Number(a.company_code || 0) - Number(b.company_code || 0));
    setOrganizations(sorted);
  }, []);
  const loadCompanyData = useCallback(async (organizationId: string) => {
    const [a, p, s, v] = await Promise.all([
      requestData({ action: "list", entity: "assets", organizationId }),
      requestData({ action: "list", entity: "printers", organizationId }),
      requestData({ action: "list", entity: "sheets", organizationId }),
      requestData({ action: "list", entity: "services", organizationId }),
    ]);
    setAssets(a.data ?? []); setPrinters(p.data ?? []); setSheets(s.data ?? []); setServices(v.data ?? []);
  }, []);
  const loadAccounts = useCallback(async (organizationId: string, serviceId: string) => {
    const result = await requestData({ action: "list", entity: "accounts", organizationId, serviceId }); setAccounts(result.data ?? []);
  }, []);

  useEffect(() => { loadOrganizations().catch((e) => setError(e instanceof Error ? e.message : "خطا در دریافت شرکت‌ها")).finally(() => setLoading(false)); }, [loadOrganizations]);
  useEffect(() => { if (selected) loadCompanyData(selected.id).catch((e) => setError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات شرکت")); }, [selected?.id, loadCompanyData]);
  useEffect(() => {
    if (!selected || !selectedServiceId) { setAccounts([]); return; }
    loadAccounts(selected.id, selectedServiceId).catch((e) => setError(e instanceof Error ? e.message : "خطا در دریافت حساب‌ها"));
  }, [selected?.id, selectedServiceId, loadAccounts]);

  const visibleServices = useMemo(() => services.filter((service) => !selectedSheetId || service.sheet_id === selectedSheetId), [services, selectedSheetId]);

  async function createOrganization(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const normalizedCode = normalizeCompanyCode(newCode).padStart(4, "0");
      if (!/^[0-9]{4}$/.test(normalizedCode) || normalizedCode === "0000") throw new Error("شناسه شرکت باید عددی بین ۰۰۰۱ تا ۹۹۹۹ باشد.");
      if (organizations.some((org) => org.company_code === normalizedCode)) throw new Error("این شناسه قبلاً برای شرکت دیگری ثبت شده است.");
      const result = await requestData({ action: "save", entity: "organizations", payload: { name: newName, company_code: normalizedCode } });
      await loadOrganizations(); setSelected(result.data); setNewName(""); setNewCode("");
    } catch (e) { setError(e instanceof Error ? e.message : "ثبت شرکت انجام نشد"); }
    finally { setBusy(false); }
  }
  async function deleteOrganization(org: Organization) {
    if (!window.confirm("با حذف «" + org.name + "»، تمام اطلاعات ITAM و Service Access آن نیز حذف می‌شود. ادامه می‌دهید؟")) return;
    setBusy(true); setError("");
    try {
      await requestData({ action: "delete", entity: "organizations", id: org.id });
      if (selected?.id === org.id) setSelected(null); await loadOrganizations();
    } catch (e) { setError(e instanceof Error ? e.message : "حذف شرکت انجام نشد"); }
    finally { setBusy(false); }
  }
  async function reload() {
    if (selected) await loadCompanyData(selected.id);
    if (selected && selectedServiceId) await loadAccounts(selected.id, selectedServiceId);
  }
  async function exportEncryptedBackup() {
    if (!selected) return;
    if (!window.confirm("این فایل شامل اطلاعات ITAM و رمزهای Service Access شرکت است و فقط با رمز پشتیبان قابل بازگشایی خواهد بود. ادامه می‌دهید؟")) return;
    const passphrase = window.prompt("برای رمزنگاری فایل پشتیبان، یک رمز حداقل ۱۲ کاراکتری وارد کنید:");
    if (!passphrase || passphrase.length < 12) { setError("رمز پشتیبان باید حداقل ۱۲ کاراکتر باشد."); return; }
    setError("");
    try {
      const accountGroups = await Promise.all(services.map(async (service) => {
        const result = await requestData({ action: "list", entity: "accounts", organizationId: selected.id, serviceId: service.id });
        return result.data ?? [];
      }));
      const backup = { format: "fayyazadeh-management-backup", version: 1, exportedAt: new Date().toISOString(), organization: selected, assets, printers, sheets, services, accounts: accountGroups.flat() };
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveBackupKey(passphrase, salt);
      const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: toArrayBuffer(iv) }, key, toArrayBuffer(new TextEncoder().encode(JSON.stringify(backup))));
      const file = { format: "fayyazadeh-encrypted-backup", version: 1, algorithm: "AES-256-GCM", kdf: "PBKDF2-SHA256", iterations: 310000, salt: encodeBase64(salt), iv: encodeBase64(iv), ciphertext: encodeBase64(new Uint8Array(encrypted)) };
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
      const href = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = href; link.download = selected.name.replace(/[^\w\u0600-\u06FF-]+/g, "_") + "_management_backup_" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(href);
    } catch (e) { setError(e instanceof Error ? e.message : "تهیه فایل پشتیبان انجام نشد"); }
  }

  async function restoreEncryptedBackup(file: File) {
    if (!selected) return;
    setError(""); setNotice("");
    let raw: any;
    try { raw = JSON.parse(await file.text()); }
    catch { setError("فایل JSON قابل‌خواندن نیست."); if (restoreInputRef.current) restoreInputRef.current.value = ""; return; }
    const encrypted = raw?.format === "SECURE-ARCHIVE-V1" || raw?.format === "fayyazadeh-encrypted-backup";
    let passphrase = "";
    if (encrypted) {
      const entered = window.prompt("رمز فایل پشتیبان را وارد کنید:");
      if (entered === null || !entered) { if (restoreInputRef.current) restoreInputRef.current.value = ""; return; }
      passphrase = entered;
    } else if (!window.confirm("این فایل بدون رمزگذاری است و ممکن است شامل نام‌های کاربری و رمزهای عبور خوانا باشد. فقط در صورت اعتماد به فایل ادامه دهید. بازیابی شود؟")) {
      if (restoreInputRef.current) restoreInputRef.current.value = "";
      return;
    }
    if (!window.confirm("اطلاعات فایل به پروفایل «" + selected.name + "» وارد می‌شود. رکوردهای دارای شناسه یکسان به‌روزرسانی می‌شوند؛ رکوردهای فعلی که در فایل نیستند حذف نخواهند شد. ادامه می‌دهید؟")) {
      if (restoreInputRef.current) restoreInputRef.current.value = "";
      return;
    }
    setBusy(true);
    try {
      const backup = await decodeOrganizationBackup(raw, passphrase);
      if (backup.kind === "management" && backup.organization?.id !== selected.id) throw new Error("این فایل پشتیبان متعلق به شرکت انتخاب‌شده نیست.");
      if (backup.companyName && backup.companyName.trim() !== selected.name.trim()) {
        if (!window.confirm("نام شرکت داخل فایل («" + backup.companyName + "») با شرکت انتخاب‌شده («" + selected.name + "») یکسان نیست. با وجود این اختلاف، اطلاعات وارد شود؟")) return;
      }
      if (backup.kind === "itam") {
        for (const row of backup.assets) await requestData({ action: "save", entity: "assets", organizationId: selected.id, payload: row });
        for (const row of backup.printers) await requestData({ action: "save", entity: "printers", organizationId: selected.id, payload: row });
      } else if (backup.kind === "service-access") {
        for (const row of backup.sheets) await requestData({ action: "save", entity: "sheets", organizationId: selected.id, payload: row });
        for (const row of backup.services) await requestData({ action: "save", entity: "services", organizationId: selected.id, payload: row });
        for (const row of backup.accounts) await requestData({ action: "save", entity: "accounts", organizationId: selected.id, payload: row });
      } else {
        for (const row of backup.assets) await requestData({ action: "save", entity: "assets", organizationId: selected.id, payload: row });
        for (const row of backup.printers) await requestData({ action: "save", entity: "printers", organizationId: selected.id, payload: row });
        for (const row of backup.sheets) await requestData({ action: "save", entity: "sheets", organizationId: selected.id, payload: row });
        for (const row of backup.services) await requestData({ action: "save", entity: "services", organizationId: selected.id, payload: row });
        for (const row of backup.accounts) await requestData({ action: "save", entity: "accounts", organizationId: selected.id, payload: row });
      }
      await loadCompanyData(selected.id);
      setSelectedSheetId(""); setSelectedServiceId(""); setAccounts([]);
      setNotice("فایل پشتیبان با موفقیت در پروفایل شرکت بازیابی شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "بازیابی فایل انجام نشد؛ رمز یا محتوای فایل را بررسی کنید.");
    } finally {
      setBusy(false);
      if (restoreInputRef.current) restoreInputRef.current.value = "";
    }
  }

  const tabButton = (value: "itam" | "access" | "files", label: string) => (
    <button type="button" onClick={() => setTab(value)} style={{ ...buttonStyle, background: tab === value ? "rgba(0,217,232,.17)" : "rgba(255,255,255,.025)", borderColor: tab === value ? "rgba(0,217,232,.5)" : "rgba(139,234,240,.14)" }}>{label}</button>
  );

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section style={cardStyle}>
        <h2 style={{ margin: "0 0 12px", fontSize: "1.1rem" }}>تعریف شرکت / سازمان</h2>
        <form onSubmit={createOrganization} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>
          <label style={{ display: "grid", gap: 6, color: "#9cb7bb", fontSize: ".73rem" }}>نام شرکت<input required style={inputStyle} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="مثلاً نوراتک" /></label>
          <label style={{ display: "grid", gap: 6, color: "#9cb7bb", fontSize: ".73rem" }}>شناسه شرکت (۴ رقمی)<input required inputMode="numeric" maxLength={4} pattern="[0-9]{1,4}" style={inputStyle} value={newCode} onChange={(e) => setNewCode(normalizeCompanyCode(e.target.value))} onBlur={() => { if (newCode) setNewCode(newCode.padStart(4, "0")); }} placeholder="مثلاً ۰۰۱۸" /></label>
          <div style={{ display: "flex", alignItems: "end" }}><button disabled={busy} type="submit" style={buttonStyle}>{busy ? "در حال ثبت..." : "افزودن شرکت"}</button></div>
        </form>
      </section>
      {error && <p role="alert" style={{ color: "#ff9f91", margin: 0, fontSize: ".78rem" }}>{error}</p>}
      {notice && <p role="status" style={{ color: "#a9d8c5", margin: 0, fontSize: ".78rem" }}>{notice}</p>}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(5,minmax(0,1fr))", gap: 12 }}>
        {loading ? <p style={{ color: "#91a9ad" }}>در حال دریافت فهرست شرکت‌ها...</p> : organizations.map((org) => (
          <div key={org.id} style={{ ...cardStyle, borderColor: selected?.id === org.id ? "rgba(0,217,232,.55)" : "rgba(139,234,240,.14)" }}>
            <button type="button" onClick={() => { setSelected(org); setSelectedSheetId(""); setSelectedServiceId(""); setTab("itam"); }} style={{ display: "block", width: "100%", border: 0, background: "transparent", color: "#eafbfc", textAlign: "right", cursor: "pointer", font: "inherit" }}>
              <b style={{ display: "block", fontSize: ".95rem" }}>{org.name}</b><small style={{ color: "#779398", fontVariantNumeric: "tabular-nums" }}>{String(org.company_code ?? "بدون کد")}</small>
            </button>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
              <small style={{ color: "#729095" }}>{selected?.id === org.id ? "شرکت انتخاب‌شده" : "برای مدیریت انتخاب کنید"}</small>
              <button type="button" disabled={busy} onClick={() => deleteOrganization(org)} style={{ ...buttonStyle, padding: "6px 9px", borderColor: "rgba(255,130,113,.25)", color: "#ffb5a8" }}>حذف شرکت</button>
            </div>
          </div>
        ))}
        {!loading && organizations.length === 0 && <p style={{ color: "#91a9ad" }}>هنوز شرکتی تعریف نشده است.</p>}
      </section>
      {selected && (
        <section style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div><small style={{ color: "#00cbd8" }}>ORGANIZATION WORKSPACE</small><h2 style={{ margin: "4px 0", fontSize: "1.25rem" }}>{selected.name}</h2></div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" disabled={busy} onClick={exportEncryptedBackup} style={buttonStyle}>خروجی پشتیبان رمزنگاری‌شده</button><button type="button" disabled={busy} onClick={() => restoreInputRef.current?.click()} style={buttonStyle}>بازیابی JSON</button>{tabButton("itam", "ITAM و تجهیزات")}{tabButton("access", "Service Access")}{tabButton("files", "مدیریت فایل‌ها")}<input ref={restoreInputRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void restoreEncryptedBackup(file); }} /></div>
          </div>
          {tab === "itam" ? (
            <div style={{ display: "grid", gap: 14 }}>
              <RecordEditor title="سیستم‌ها و تجهیزات ITAM" entity="assets" organizationId={selected.id} rows={assets} fields={fieldSets.assets} labelField="hostname" onReload={reload} />
              <RecordEditor title="پرینترها و اسکنرها" entity="printers" organizationId={selected.id} rows={printers} fields={fieldSets.printers} labelField="name" onReload={reload} />
            </div>
          ) : tab === "access" ? (
            <div style={{ display: "grid", gap: 14 }}>
              <RecordEditor title="شیت‌های Service Access" entity="sheets" organizationId={selected.id} rows={sheets} fields={fieldSets.sheets} labelField="title" onReload={reload} />
              <section style={cardStyle}>
                <h3 style={{ margin: "0 0 10px", fontSize: ".95rem" }}>انتخاب شیت و سرویس</h3>
                <select style={inputStyle} value={selectedSheetId} onChange={(e) => { setSelectedSheetId(e.target.value); setSelectedServiceId(""); }}>
                  <option value="">همه شیت‌ها</option>{sheets.map((sheet) => <option key={sheet.id} value={sheet.id}>{String(sheet.title)}</option>)}
                </select>
                <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
                  {visibleServices.map((service) => <button key={service.id} type="button" onClick={() => setSelectedServiceId(service.id)} style={{ ...buttonStyle, textAlign: "right", background: selectedServiceId === service.id ? "rgba(0,217,232,.17)" : "rgba(255,255,255,.025)" }}>{String(service.name)} <small style={{ color: "#779398" }}>{String(service.url ?? service.ip ?? "")}</small></button>)}
                </div>
              </section>
              {selectedSheetId && <RecordEditor title="سرویس‌های شیت انتخاب‌شده" entity="services" organizationId={selected.id} rows={services.filter((service) => service.sheet_id === selectedSheetId)} fields={fieldSets.services} labelField="name" extra={{ sheet_id: selectedSheetId }} onReload={reload} />}
              {selectedServiceId && <RecordEditor title="حساب‌های کاربری سرویس انتخاب‌شده" entity="accounts" organizationId={selected.id} rows={accounts} fields={fieldSets.accounts} labelField="username" extra={{ service_id: selectedServiceId }} onReload={reload} />}
              {!selectedSheetId && <p style={{ color: "#8da7ab", fontSize: ".76rem" }}>برای افزودن سرویس، ابتدا یک شیت انتخاب کنید.</p>}
              {selectedSheetId && !selectedServiceId && <p style={{ color: "#8da7ab", fontSize: ".76rem" }}>برای مدیریت حساب‌ها، یک سرویس از فهرست بالا انتخاب کنید.</p>}
            </div>
          ) : <OrganizationFileManager organizationId={selected.id} disabled={busy} />}
        </section>
      )}
    </div>
  );
}
