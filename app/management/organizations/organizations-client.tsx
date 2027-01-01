"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AssetManagementClient, { type AssetManagementInitialData } from "@/app/asset-management/asset-management-client";
import ServiceAccessClient, { type ServiceAccessInitialData } from "@/app/service-access/service-access-client";

type Row = Record<string, unknown> & { id: string };
type Field = { key: string; label: string; type?: "text" | "textarea" | "number" | "password" | "checkbox"; readOnly?: boolean };
type Organization = Row & { name: string; slug: string };

const fieldSets = {
  assets: [
    { key: "updatedAt", label: "آخرین به‌روزرسانی", readOnly: true },
    { key: "owner", label: "مسئول سیستم" },
    { key: "internalUserId", label: "شناسه کاربر داخلی" },
    { key: "deviceType", label: "نوع دستگاه" },
    { key: "hostname", label: "نام کامپیوتر" },
    { key: "motherboard", label: "مادربرد" },
    { key: "cpu", label: "پردازنده" },
    { key: "ram", label: "RAM" },
    { key: "storage", label: "حافظه ذخیره‌سازی" },
    { key: "gpu", label: "گرافیک" },
    { key: "peripherals", label: "تجهیزات جانبی" },
    { key: "monitor", label: "مانیتور" },
    { key: "notes", label: "IP / توضیحات", type: "textarea" },
    { key: "hasCriticalNotes", label: "دارای نکته مهم", type: "checkbox" },
    { key: "criticalNotes", label: "توجه کارشناس", type: "textarea" },
  ] satisfies Field[],
  printers: [
    { key: "updatedAt", label: "آخرین به‌روزرسانی", readOnly: true },
    { key: "registeredAt", label: "تاریخ ثبت", readOnly: true },
    { key: "name", label: "نام پرینتر" },
    { key: "model", label: "مدل" },
    { key: "cartridgeModel", label: "مدل کارتریج" },
    { key: "deviceType", label: "نوع دستگاه" },
    { key: "connection", label: "نوع اتصال" },
    { key: "networkAddress", label: "IP / آدرس شبکه" },
    { key: "hostComputer", label: "سیستم میزبان" },
    { key: "sharing", label: "اشتراک‌گذاری" },
    { key: "printing", label: "وضعیت چاپ" },
    { key: "scanning", label: "وضعیت اسکن" },
    { key: "notesEnabled", label: "دارای توضیحات", type: "checkbox" },
    { key: "notes", label: "توضیحات", type: "textarea" },
  ] satisfies Field[],
  sheets: [
    { key: "name", label: "نام شیت" },
  ] satisfies Field[],
  services: [
    { key: "name", label: "نام سرویس" },
    { key: "address", label: "نشانی / مسیر" },
    { key: "url", label: "URL" },
    { key: "ip", label: "IP" },
    { key: "owner", label: "مسئول سرویس" },
    { key: "notes", label: "توضیحات", type: "textarea" },
  ] satisfies Field[],
  accounts: [
    { key: "username", label: "نام کاربری" },
    { key: "password", label: "رمز عبور", type: "password" },
    { key: "role", label: "سطح دسترسی / نقش" },
    { key: "notes", label: "توضیحات", type: "textarea" },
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

const dbFieldNames: Record<string, Record<string, string>> = {
  assets: { internalUserId: "internal_user_id", deviceType: "device_type", hasCriticalNotes: "has_critical_notes", criticalNotes: "critical_notes", updatedAt: "updated_at" },
  printers: { cartridgeModel: "cartridge_model", deviceType: "device_type", networkAddress: "network_address", hostComputer: "host_computer", notesEnabled: "notes_enabled", updatedAt: "updated_at", registeredAt: "created_at" },
  sheets: { name: "title", sortOrder: "sort_order" },
  services: { sortOrder: "sort_order" },
  accounts: { sortOrder: "sort_order" },
};
function fromDatabase(entity: string, row: Row): Record<string, unknown> {
  const result: Record<string, unknown> = { ...row };
  for (const [clientKey, dbKey] of Object.entries(dbFieldNames[entity] ?? {})) {
    if (Object.prototype.hasOwnProperty.call(row, dbKey)) result[clientKey] = row[dbKey];
  }
  return result;
}
function toDatabase(entity: string, row: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...row };
  for (const [clientKey, dbKey] of Object.entries(dbFieldNames[entity] ?? {})) {
    if (Object.prototype.hasOwnProperty.call(result, clientKey)) {
      result[dbKey] = result[clientKey];
      delete result[clientKey];
    }
  }
  for (const field of ["updatedAt", "registeredAt"]) delete result[field];
  return result;
}
function RecordEditor({ title, entity, organizationId, rows, fields, labelField, extra, onReload }: {
  title: string; entity: string; organizationId: string; rows: Row[]; fields: Field[]; labelField: string;
  extra?: Record<string, unknown>; onReload: () => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => { setValues({}); setEditingId(null); setSearch(""); }, [entity, organizationId, extra?.service_id, extra?.sheet_id]);
  const emptyValues = () => Object.fromEntries(fields.filter((field) => !field.readOnly).map((field) => [field.key, field.type === "checkbox" ? false : field.type === "number" ? 0 : ""]));
  const visibleRows = rows.filter((row) => !search.trim() || fields.some((field) => String(fromDatabase(entity, row)[field.key] ?? "").toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())));

  function edit(row: Row) { setValues(fromDatabase(entity, row)); setEditingId(row.id); setError(""); }
  function addRow() { const initial = emptyValues(); if (["sheets", "services", "accounts"].includes(entity)) initial.sortOrder = rows.length; setValues(initial); setEditingId("__new__"); setError(""); }
  function cancelEdit() { setValues({}); setEditingId(null); setError(""); }

  async function saveRow(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId) return;
    setBusy(true); setError("");
    try {
      const payload = { ...toDatabase(entity, values), ...(editingId !== "__new__" ? { id: editingId } : {}), ...(extra ?? {}) };
      await requestData({ action: "save", entity, organizationId, payload });
      cancelEdit();
      await onReload();
    } catch (e) { setError(e instanceof Error ? e.message : "ذخیره اطلاعات انجام نشد"); }
    finally { setBusy(false); }
  }

  async function remove(row: Row) {
    if (!window.confirm("این ردیف حذف شود؟")) return;
    setBusy(true); setError("");
    try {
      await requestData({ action: "delete", entity, organizationId, id: row.id, ...(extra ?? {}) });
      if (editingId === row.id) cancelEdit();
      await onReload();
    } catch (e) { setError(e instanceof Error ? e.message : "حذف اطلاعات انجام نشد"); }
    finally { setBusy(false); }
  }

  function renderCell(field: Field, row: Row, isEditing: boolean) {
    const mappedRow = fromDatabase(entity, row);
    const value = isEditing ? values[field.key] : mappedRow[field.key];
    const cellInput: React.CSSProperties = { ...inputStyle, minWidth: field.type === "textarea" ? 190 : 135, padding: "7px 9px", fontSize: ".73rem", background: isEditing ? "#071419" : "transparent", borderColor: isEditing ? "rgba(0,217,232,.38)" : "transparent" };
    if (isEditing && !field.readOnly && field.type === "checkbox") return <input aria-label={field.label} type="checkbox" checked={Boolean(value)} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.checked }))} />;
    if (isEditing && !field.readOnly && field.type === "textarea") return <textarea aria-label={field.label} rows={2} style={cellInput} value={String(value ?? "")} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} />;
    if (isEditing && !field.readOnly) return <input aria-label={field.label} type={field.type === "password" ? "text" : field.type === "number" ? "number" : "text"} style={cellInput} value={String(value ?? "")} required={["name", "title"].includes(field.key) || (entity === "assets" && ["hostname", "deviceType"].includes(field.key))} onChange={(event) => setValues((current) => ({ ...current, [field.key]: field.type === "number" ? Number(event.target.value) : event.target.value }))} />;
    if (field.type === "checkbox") return <span>{value ? "✓" : "—"}</span>;
    if (field.type === "password") return <span dir="ltr" style={{ letterSpacing: ".12em" }}>{value ? "••••••••" : "—"}</span>;
    return <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{String(value ?? "") || "—"}</span>;
  }

  return (
    <section style={{ ...cardStyle, display: "grid", gap: 13 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h3 style={{ margin: 0, fontSize: "1rem" }}>{title}</h3><span style={{ color: "#729095", fontSize: ".72rem" }}>{rows.length.toLocaleString("fa-IR")} ردیف</span>
      </div>
      <div style={{ display: "flex", gap: 9, alignItems: "center", flexWrap: "wrap" }}>
        <input aria-label="جست‌وجو در جدول" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جست‌وجو در ستون‌های این شیت..." style={{ ...inputStyle, flex: "1 1 240px", maxWidth: 420 }} />
        <button type="button" disabled={busy || Boolean(editingId)} onClick={addRow} style={buttonStyle}>＋ افزودن ردیف</button>
      </div>
      {entity === "accounts" && <p style={{ margin: 0, color: "#e6c58d", fontSize: ".72rem", lineHeight: 1.9 }}>رمزها در حالت مشاهده پوشیده هستند؛ هنگام ویرایش در همان سلول قابل مشاهده و اصلاح‌اند.</p>}
      {error && <p role="alert" style={{ color: "#ff9f91", margin: 0, fontSize: ".75rem" }}>{error}</p>}
      <form onSubmit={saveRow}>
        <div style={{ overflow: "auto", maxHeight: "65vh", border: "1px solid rgba(139,234,240,.13)", borderRadius: 10 }}>
          <table style={{ width: "100%", minWidth: Math.max(760, fields.length * 155 + 110), borderCollapse: "separate", borderSpacing: 0, fontSize: ".72rem" }}>
            <thead style={{ position: "sticky", top: 0, zIndex: 1 }}>
              <tr>
                <th style={{ background: "#10272d", color: "#779398", padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.16)", textAlign: "center", whiteSpace: "nowrap" }}>ردیف</th>
                {fields.map((field) => <th key={field.key} style={{ background: "#10272d", color: "#b8d5d8", padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.16)", textAlign: "right", whiteSpace: "nowrap" }}>{field.label}</th>)}
                <th style={{ background: "#10272d", color: "#b8d5d8", padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.16)", whiteSpace: "nowrap" }}>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {editingId === "__new__" && <tr>
                <td style={{ padding: 9, color: "#729095", textAlign: "center", borderBottom: "1px solid rgba(139,234,240,.07)" }}>＋</td>
                {fields.map((field) => <td key={field.key} style={{ padding: 7, borderBottom: "1px solid rgba(139,234,240,.07)" }}>{renderCell(field, {} as Row, true)}</td>)}
                <td style={{ padding: 8, whiteSpace: "nowrap", borderBottom: "1px solid rgba(139,234,240,.07)" }}><button type="submit" disabled={busy} style={buttonStyle}>{busy ? "ذخیره..." : "ذخیره"}</button><button type="button" disabled={busy} onClick={cancelEdit} style={{ ...buttonStyle, marginInlineStart: 6 }}>لغو</button></td>
              </tr>}
              {visibleRows.map((row, index) => {
                const isEditing = editingId === row.id;
                return <tr key={row.id}>
                  <td style={{ padding: "9px 10px", color: "#729095", borderBottom: "1px solid rgba(139,234,240,.07)", textAlign: "center" }}>{(index + 1).toLocaleString("fa-IR")}</td>
                  {fields.map((field) => <td key={field.key} style={{ padding: isEditing ? 7 : "9px 10px", color: "#d8e8e9", borderBottom: "1px solid rgba(139,234,240,.07)", verticalAlign: "middle", maxWidth: 330 }}>{renderCell(field, row, isEditing)}</td>)}
                  <td style={{ padding: 8, whiteSpace: "nowrap", borderBottom: "1px solid rgba(139,234,240,.07)" }}>
                    {isEditing ? <><button type="submit" disabled={busy} style={buttonStyle}>{busy ? "ذخیره..." : "ذخیره"}</button><button type="button" disabled={busy} onClick={cancelEdit} style={{ ...buttonStyle, marginInlineStart: 6 }}>لغو</button></> : <><button type="button" disabled={busy || Boolean(editingId)} onClick={() => edit(row)} style={buttonStyle}>ویرایش</button><button type="button" disabled={busy || Boolean(editingId)} onClick={() => remove(row)} style={{ ...buttonStyle, marginInlineStart: 6, borderColor: "rgba(255,130,113,.25)", color: "#ffb5a8" }}>حذف</button></>}
                  </td>
                </tr>;
              })}
              {visibleRows.length === 0 && editingId !== "__new__" && <tr><td colSpan={fields.length + 2} style={{ padding: 20, textAlign: "center", color: "#91a9ad" }}>{search ? "موردی مطابق جست‌وجو پیدا نشد." : "هنوز ردیفی ثبت نشده است."}</td></tr>}
            </tbody>
          </table>
        </div>
      </form>
    </section>
  );
}

export default function OrganizationsClient() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selected, setSelected] = useState<Organization | null>(null);
  const [tab, setTab] = useState<"itam" | "access">("itam");
  const [assets, setAssets] = useState<Row[]>([]);
  const [printers, setPrinters] = useState<Row[]>([]);
  const [sheets, setSheets] = useState<Row[]>([]);
  const [services, setServices] = useState<Row[]>([]);
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [itamInitial, setItamInitial] = useState<AssetManagementInitialData | null>(null);
  const [accessInitial, setAccessInitial] = useState<ServiceAccessInitialData | null>(null);
  const [itamDraft, setItamDraft] = useState<AssetManagementInitialData | null>(null);
  const [accessDraft, setAccessDraft] = useState<ServiceAccessInitialData | null>(null);
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [workspaceOrganizationId, setWorkspaceOrganizationId] = useState("");
  const [selectedSheetId, setSelectedSheetId] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
    const assetRows = (a.data ?? []) as Row[];
    const printerRows = (p.data ?? []) as Row[];
    const sheetRows = (s.data ?? []) as Row[];
    const serviceRows = (v.data ?? []) as Row[];
    const accountGroups: { serviceId: string; rows: Row[] }[] = [];
    for (let index = 0; index < serviceRows.length; index += 8) {
      const batch = await Promise.all(serviceRows.slice(index, index + 8).map(async (service) => {
        const result = await requestData({ action: "list", entity: "accounts", organizationId, serviceId: service.id });
        return { serviceId: service.id, rows: (result.data ?? []) as Row[] };
      }));
      accountGroups.push(...batch);
    }
    const accountsByService = new Map(accountGroups.map((group) => [group.serviceId, group.rows]));
    const mappedSheets = sheetRows.map((row) => ({ id: row.id, name: String(fromDatabase("sheets", row).name ?? ""), hint: "" }));
    const mappedServices = serviceRows.map((row) => fromDatabase("services", row));
    const mappedAccessData = Object.fromEntries(mappedSheets.map((sheet) => [sheet.id, serviceRows
      .filter((service) => service.sheet_id === sheet.id)
      .map((service) => {
        const mapped = fromDatabase("services", service);
        return {
          id: service.id,
          name: String(mapped.name ?? ""),
          address: String(mapped.address ?? ""),
          url: String(mapped.url ?? ""),
          ip: String(mapped.ip ?? ""),
          owner: String(mapped.owner ?? ""),
          notes: String(mapped.notes ?? ""),
          accounts: (accountsByService.get(service.id) ?? []).map((account) => {
            const item = fromDatabase("accounts", account);
            return { id: account.id, username: String(item.username ?? ""), password: String(item.password ?? ""), role: String(item.role ?? ""), notes: String(item.notes ?? "") };
          }),
        };
      })]));
    const nextItam: AssetManagementInitialData = {
      assets: assetRows.map((row) => fromDatabase("assets", row) as AssetManagementInitialData["assets"][number]),
      printers: printerRows.map((row) => fromDatabase("printers", row) as AssetManagementInitialData["printers"][number]),
      companyName: organizations.find((org) => org.id === organizationId)?.name ?? selected?.name ?? "",
    };
    const nextAccess: ServiceAccessInitialData = { sheets: mappedSheets, data: mappedAccessData, companyName: nextItam.companyName };
    setAssets(assetRows); setPrinters(printerRows); setSheets(sheetRows); setServices(mappedServices as Row[]);
    setItamInitial(nextItam); setItamDraft(nextItam);
    setAccessInitial(nextAccess); setAccessDraft(nextAccess);
    setWorkspaceOrganizationId(organizationId);
  }, [organizations, selected?.name]);
  const loadAccounts = useCallback(async (organizationId: string, serviceId: string) => {
    const result = await requestData({ action: "list", entity: "accounts", organizationId, serviceId }); setAccounts(result.data ?? []);
  }, []);

  useEffect(() => { loadOrganizations().catch((e) => setError(e instanceof Error ? e.message : "خطا در دریافت شرکت‌ها")).finally(() => setLoading(false)); }, [loadOrganizations]);
  useEffect(() => {
    setItamInitial(null); setItamDraft(null); setAccessInitial(null); setAccessDraft(null); setWorkspaceOrganizationId("");
    if (selected) loadCompanyData(selected.id).catch((e) => setError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات شرکت"));
  }, [selected?.id, loadCompanyData]);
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

  async function syncCollection(entity: string, before: Row[], after: Row[], extraFor?: (row: Row) => Record<string, unknown>) {
    const nextIds = new Set(after.map((row) => row.id));
    const removed = before.filter((row) => !nextIds.has(row.id));
    for (let index = 0; index < removed.length; index += 8) {
      await Promise.all(removed.slice(index, index + 8).map((row) => requestData({
        action: "delete", entity, organizationId: selected?.id, id: row.id, ...(extraFor?.(row) ?? {}),
      })));
    }
    for (let index = 0; index < after.length; index += 8) {
      await Promise.all(after.slice(index, index + 8).map((row) => requestData({
        action: "save", entity, organizationId: selected?.id,
        payload: { ...toDatabase(entity, row), ...(extraFor?.(row) ?? {}) },
      })));
    }
  }

  async function saveItamWorkspace() {
    if (!selected || !itamDraft || !itamInitial) return;
    setSavingWorkspace(true); setError("");
    try {
      await syncCollection("assets", itamInitial.assets as Row[], itamDraft.assets as Row[]);
      await syncCollection("printers", itamInitial.printers as Row[], itamDraft.printers as Row[]);
      await loadCompanyData(selected.id);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "ذخیره اطلاعات ITAM انجام نشد."); }
    finally { setSavingWorkspace(false); }
  }

  async function saveRows(entity: string, rows: Row[], extraFor?: (row: Row) => Record<string, unknown>) {
    for (let index = 0; index < rows.length; index += 8) {
      await Promise.all(rows.slice(index, index + 8).map((row) => requestData({
        action: "save", entity, organizationId: selected?.id,
        payload: { ...toDatabase(entity, row), ...(extraFor?.(row) ?? {}) },
      })));
    }
  }

  async function deleteMissingRows(entity: string, before: Row[], after: Row[], extraFor?: (row: Row) => Record<string, unknown>) {
    const nextIds = new Set(after.map((row) => row.id));
    const removed = before.filter((row) => !nextIds.has(row.id));
    for (let index = 0; index < removed.length; index += 8) {
      await Promise.all(removed.slice(index, index + 8).map((row) => requestData({
        action: "delete", entity, organizationId: selected?.id, id: row.id, ...(extraFor?.(row) ?? {}),
      })));
    }
  }

  async function saveAccessWorkspace() {
    if (!selected || !accessDraft || !accessInitial) return;
    setSavingWorkspace(true); setError("");
    try {
      const oldSheets = accessInitial.sheets.map((sheet, index) => ({ id: sheet.id, title: sheet.name, sortOrder: index }));
      const newSheets = accessDraft.sheets.map((sheet, index) => ({ id: sheet.id, title: sheet.name, sortOrder: index }));
      const flatten = (data: ServiceAccessInitialData) => data.sheets.flatMap((sheet) =>
        (data.data[sheet.id] ?? []).flatMap((service, serviceIndex) => [
          { id: service.id, sheet_id: sheet.id, name: service.name, address: service.address, url: service.url, ip: service.ip, owner: service.owner, notes: service.notes, sortOrder: serviceIndex },
          ...service.accounts.map((account, accountIndex) => ({
            id: account.id, service_id: service.id, username: account.username, password: account.password,
            role: account.role, notes: account.notes, sortOrder: accountIndex,
          })),
        ]));
      const oldRows = flatten(accessInitial);
      const newRows = flatten(accessDraft);
      const oldServices = oldRows.filter((row) => "sheet_id" in row) as Row[];
      const newServices = newRows.filter((row) => "sheet_id" in row) as Row[];
      const oldAccounts = oldRows.filter((row) => "service_id" in row) as Row[];
      const newAccounts = newRows.filter((row) => "service_id" in row) as Row[];

      await saveRows("sheets", newSheets as Row[]);
      await saveRows("services", newServices, (row) => ({ sheet_id: row.sheet_id }));
      await deleteMissingRows("accounts", oldAccounts, newAccounts, (row) => ({ service_id: row.service_id }));
      await saveRows("accounts", newAccounts, (row) => ({ service_id: row.service_id }));
      await deleteMissingRows("services", oldServices, newServices, (row) => ({ sheet_id: row.sheet_id }));
      await deleteMissingRows("sheets", oldSheets as Row[], newSheets as Row[]);
      await loadCompanyData(selected.id);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "ذخیره اطلاعات Service Access انجام نشد."); }
    finally { setSavingWorkspace(false); }
  }

  async function exportEncryptedBackup() {
    if (!selected) return;
    if (!window.confirm("این فایل شامل اطلاعات ITAM و رمزهای Service Access شرکت است و فقط با رمز پشتیبان قابل بازگشایی خواهد بود. ادامه می‌دهید؟")) return;
    const passphrase = window.prompt("برای رمزنگاری فایل پشتیبان، یک رمز حداقل ۱۲ کاراکتری وارد کنید:");
    if (!passphrase || passphrase.length < 12) { setError("رمز پشتیبان باید حداقل ۱۲ کاراکتر باشد."); return; }
    setError("");
    try {
      const accountGroups: Row[][] = [];
      for (let index = 0; index < services.length; index += 8) {
        const batch = await Promise.all(services.slice(index, index + 8).map(async (service) => {
          const result = await requestData({ action: "list", entity: "accounts", organizationId: selected.id, serviceId: service.id });
          return (result.data ?? []) as Row[];
        }));
        accountGroups.push(...batch);
      }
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
    const passphrase = window.prompt("رمز فایل پشتیبان را وارد کنید:");
    if (!passphrase) return;
    setBusy(true); setError("");
    try {
      const envelope = JSON.parse(await file.text());
      if (envelope.format !== "fayyazadeh-encrypted-backup" || envelope.version !== 1) throw new Error("ساختار فایل پشتیبان معتبر نیست.");
      const key = await deriveBackupKey(passphrase, decodeBase64(envelope.salt));
      const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toArrayBuffer(decodeBase64(envelope.iv)) }, key, toArrayBuffer(decodeBase64(envelope.ciphertext)));
      const backup = JSON.parse(new TextDecoder().decode(clear));
      if (backup.format !== "fayyazadeh-management-backup" || backup.organization?.id !== selected.id) throw new Error("این فایل متعلق به شرکت انتخاب‌شده نیست.");
      for (const entity of ["assets", "printers", "sheets"] as const) {
        for (const row of backup[entity] ?? []) await requestData({ action: "save", entity, organizationId: selected.id, payload: row });
      }
      for (const row of backup.services ?? []) await requestData({ action: "save", entity: "services", organizationId: selected.id, payload: row });
      for (const row of backup.accounts ?? []) await requestData({ action: "save", entity: "accounts", organizationId: selected.id, payload: row });
      await loadCompanyData(selected.id);
      if (selectedServiceId) await loadAccounts(selected.id, selectedServiceId);
    } catch (e) { setError(e instanceof Error ? e.message : "بازیابی فایل انجام نشد؛ رمز یا محتوای فایل را بررسی کنید."); }
    finally { setBusy(false); if (restoreInputRef.current) restoreInputRef.current.value = ""; }
  }

  const tabButton = (value: "itam" | "access", label: string) => (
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
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" disabled={busy} onClick={exportEncryptedBackup} style={buttonStyle}>خروجی پشتیبان رمزنگاری‌شده</button><button type="button" disabled={busy} onClick={() => restoreInputRef.current?.click()} style={buttonStyle}>بازیابی JSON</button>{tabButton("itam", "ITAM و تجهیزات")}{tabButton("access", "Service Access")}<input ref={restoreInputRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void restoreEncryptedBackup(file); }} /></div>
          </div>
          {tab === "itam" ? (
            itamInitial && workspaceOrganizationId === selected.id ? <div style={{ display: "grid", gap: 12 }}>
              <button type="button" disabled={savingWorkspace || !itamDraft} onClick={saveItamWorkspace} style={buttonStyle}>{savingWorkspace ? "در حال ذخیره..." : "ذخیره تغییرات ITAM در پروفایل شرکت"}</button>
              <AssetManagementClient key={selected.id} embedded initialData={itamInitial} onDataChange={setItamDraft} />
            </div> : <p style={{ color: "#91a9ad" }}>در حال دریافت اطلاعات ITAM شرکت...</p>
          ) : (
            accessInitial && workspaceOrganizationId === selected.id ? <div style={{ display: "grid", gap: 12 }}>
              <button type="button" disabled={savingWorkspace || !accessDraft} onClick={saveAccessWorkspace} style={buttonStyle}>{savingWorkspace ? "در حال ذخیره..." : "ذخیره تغییرات Service Access در پروفایل شرکت"}</button>
              <ServiceAccessClient key={selected.id} embedded initialData={accessInitial} onDataChange={setAccessDraft} />
            </div> : <p style={{ color: "#91a9ad" }}>در حال دریافت اطلاعات Service Access شرکت...</p>
          )}
        </section>
      )}
    </div>
  );
}
