"use client";

import { ChangeEvent, useMemo, useRef, useState } from "react";

type ParsedSheet = { name: string; rows: string[][] };
type ParsedWorkbook = { sheets: ParsedSheet[]; kind: "ITAM" | "Service Access" | "ترکیبی / نامشخص" };

const panel: React.CSSProperties = { border: "1px solid rgba(139,234,240,.14)", borderRadius: 14, background: "rgba(11,31,37,.88)", padding: 18 };
const field: React.CSSProperties = { width: "100%", minWidth: 0, padding: "11px 13px", borderRadius: 9, border: "1px solid rgba(139,234,240,.2)", background: "#09191e", color: "#eafbfc", font: "inherit", fontSize: ".8rem", outline: "none" };
const action: React.CSSProperties = { border: "1px solid rgba(0,217,232,.3)", borderRadius: 9, background: "rgba(0,217,232,.09)", color: "#a9f3f5", padding: "9px 13px", font: "inherit", fontSize: ".76rem", cursor: "pointer" };

function readZipEntries(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("ساختار فایل Excel معتبر نیست.");
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const entries = new Map<string, { method: number; compressedSize: number; localOffset: number }>();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("فهرست داخلی فایل Excel قابل خواندن نیست.");
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    entries.set(name, { method, compressedSize, localOffset });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return async (name: string): Promise<string | null> => {
    const entry = entries.get(name);
    if (!entry) return null;
    const offset = entry.localOffset;
    if (view.getUint32(offset, true) !== 0x04034b50) throw new Error("یکی از بخش‌های فایل Excel خراب است.");
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const start = offset + 30 + nameLength + extraLength;
    const compressed = bytes.slice(start, start + entry.compressedSize);
    let output: ArrayBuffer;
    if (entry.method === 0) {
      output = compressed.slice().buffer;
    } else if (entry.method === 8) {
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      output = await new Response(stream).arrayBuffer();
    } else {
      throw new Error("روش فشرده‌سازی این فایل پشتیبانی نمی‌شود.");
    }
    return new TextDecoder("utf-8").decode(output);
  };
}

function xmlDocument(source: string, label: string) {
  const doc = new DOMParser().parseFromString(source, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("ساختار XML مربوط به " + label + " معتبر نیست.");
  return doc;
}

function columnIndex(reference: string) {
  const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? "A";
  let value = 0;
  for (const char of letters) value = value * 26 + char.charCodeAt(0) - 64;
  return value - 1;
}

function normalizeTarget(target: string) {
  const parts: string[] = [];
  for (const part of (target.startsWith("/") ? target.slice(1) : "xl/" + target).split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

async function parseWorkbook(file: File): Promise<ParsedWorkbook> {
  const readEntry = readZipEntries(await file.arrayBuffer());
  const workbookXml = await readEntry("xl/workbook.xml");
  const relsXml = await readEntry("xl/_rels/workbook.xml.rels");
  if (!workbookXml || !relsXml) throw new Error("این فایل، یک فایل Excel استاندارد با پسوند xlsx نیست.");
  const workbook = xmlDocument(workbookXml, "فهرست شیت‌ها");
  const rels = xmlDocument(relsXml, "ارتباط شیت‌ها");
  const relationships = new Map<string, string>();
  rels.querySelectorAll("Relationship").forEach((item) => relationships.set(item.getAttribute("Id") ?? "", item.getAttribute("Target") ?? ""));
  const sharedXml = await readEntry("xl/sharedStrings.xml");
  const shared = sharedXml ? Array.from(xmlDocument(sharedXml, "متن‌های مشترک").querySelectorAll("si")).map((item) => Array.from(item.querySelectorAll("t")).map((t) => t.textContent ?? "").join("")) : [];
  const sheets: ParsedSheet[] = [];
  for (const sheetNode of Array.from(workbook.querySelectorAll("sheets > sheet"))) {
    const name = sheetNode.getAttribute("name") ?? "Sheet";
    const relationId = sheetNode.getAttribute("r:id") ?? sheetNode.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? "";
    const target = relationships.get(relationId);
    if (!target) continue;
    const sheetXml = await readEntry(normalizeTarget(target));
    if (!sheetXml) continue;
    const doc = xmlDocument(sheetXml, name);
    const rows: string[][] = [];
    for (const rowNode of Array.from(doc.querySelectorAll("sheetData > row"))) {
      const rowNumber = Number(rowNode.getAttribute("r") ?? rows.length + 1);
      const cells = Array.from(rowNode.querySelectorAll(":scope > c"));
      const row: string[] = [];
      for (const cell of cells) {
        const index = columnIndex(cell.getAttribute("r") ?? "A");
        const type = cell.getAttribute("t");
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
  const allText = [file.name, ...sheets.map((sheet) => sheet.name), ...sheets.flatMap((sheet) => sheet.rows.slice(0, 5).flat())].join(" ").toLowerCase();
  const hasItam = /itam|asset|سخت.?افزار|کامپیوتر|پرینتر|سیستم/.test(allText);
  const hasAccess = /service.?access|access|سرویس|نام.?کاربری|رمز.?عبور/.test(allText);
  const kind = hasItam && !hasAccess ? "ITAM" : hasAccess && !hasItam ? "Service Access" : "ترکیبی / نامشخص";
  return { sheets, kind };
}

export default function ExcelPreviewClient() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [fileName, setFileName] = useState("");
  const [activeSheet, setActiveSheet] = useState(0);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const sheet = workbook?.sheets[activeSheet] ?? null;
  const filteredRows = useMemo(() => {
    if (!sheet) return [];
    const dataRows = sheet.rows.slice(1);
    const query = search.trim().toLocaleLowerCase();
    return query ? dataRows.filter((row) => row.some((value) => value.toLocaleLowerCase().includes(query))) : dataRows;
  }, [sheet, search]);
  const maxColumns = sheet ? Math.max(0, ...sheet.rows.map((row) => row.length - 1)) : 0;

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setError(""); setWorkbook(null); setSearch(""); setActiveSheet(0);
    try {
      if (!file.name.toLowerCase().endsWith(".xlsx")) throw new Error("فعلاً فقط فایل‌های Excel با پسوند .xlsx پشتیبانی می‌شوند.");
      const parsed = await parseWorkbook(file);
      setWorkbook(parsed); setFileName(file.name);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "خواندن فایل Excel انجام نشد.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  function clearFile() {
    setWorkbook(null); setFileName(""); setSearch(""); setActiveSheet(0); setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div dir="rtl" style={{ display: "grid", gap: 16 }}>
      <section style={panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, flexWrap: "wrap" }}>
          <div><h2 style={{ margin: "0 0 7px", fontSize: "1rem" }}>بارگذاری و مشاهده فایل Excel</h2><p style={{ margin: 0, color: "#91a9ad", fontSize: ".76rem", lineHeight: 1.9 }}>فایل ITAM یا Service Access را انتخاب کنید تا شیت‌ها و اطلاعات آن در همین صفحه نمایش داده شود.</p></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} style={action}>{busy ? "در حال خواندن فایل..." : "انتخاب فایل Excel"}</button>
            {workbook && <button type="button" onClick={clearFile} style={{ ...action, borderColor: "rgba(255,130,113,.3)", color: "#ffb5a8" }}>بستن فایل</button>}
            <input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={handleFile} />
          </div>
        </div>
        <div style={{ marginTop: 14, padding: "10px 12px", borderRadius: 9, border: "1px solid rgba(68,214,160,.18)", background: "rgba(68,214,160,.045)", color: "#a9d8c5", fontSize: ".72rem", lineHeight: 1.9 }}>
          پردازش فایل به‌صورت محلی در مرورگر انجام می‌شود؛ محتوای فایل به سرور ارسال نمی‌شود و در پایگاه داده ذخیره نخواهد شد.
        </div>
        {error && <p role="alert" style={{ color: "#ff9f91", fontSize: ".76rem", margin: "12px 0 0" }}>{error}</p>}
      </section>

      {workbook && (
        <>
          <section style={{ ...panel, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0 }}><small style={{ color: "#729095", fontSize: ".68rem" }}>فایل انتخاب‌شده</small><b style={{ display: "block", color: "#eafbfc", fontSize: ".84rem", overflowWrap: "anywhere", marginTop: 4 }}>{fileName}</b></div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span style={{ border: "1px solid rgba(0,217,232,.25)", borderRadius: 20, padding: "6px 10px", color: "#9cebf0", fontSize: ".7rem" }}>{workbook.kind}</span>
              <span style={{ border: "1px solid rgba(139,234,240,.14)", borderRadius: 20, padding: "6px 10px", color: "#a8bdc0", fontSize: ".7rem" }}>{workbook.sheets.length} شیت</span>
            </div>
          </section>

          <section style={{ ...panel, display: "grid", gap: 13 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0, fontSize: ".92rem" }}>شیت‌های فایل</h3><span style={{ color: "#729095", fontSize: ".7rem" }}>برای مشاهده، شیت موردنظر را انتخاب کنید</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {workbook.sheets.map((item, index) => <button key={item.name + index} type="button" onClick={() => { setActiveSheet(index); setSearch(""); }} style={{ ...action, background: activeSheet === index ? "rgba(0,217,232,.19)" : "rgba(255,255,255,.025)", borderColor: activeSheet === index ? "rgba(0,217,232,.55)" : "rgba(139,234,240,.14)" }}>{item.name}</button>)}
            </div>
            <label style={{ display: "grid", gap: 7, color: "#9cb7bb", fontSize: ".73rem" }}>جست‌وجو در تمام ستون‌های شیت فعال
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="عبارت موردنظر را وارد کنید..." style={field} />
            </label>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", color: "#789398", fontSize: ".7rem" }}>
              <span>تعداد ردیف‌ها: {Math.max(0, (sheet?.rows.length ?? 0) - 1).toLocaleString("fa-IR")}</span><span>نتیجه جست‌وجو: {filteredRows.length.toLocaleString("fa-IR")}</span>
            </div>
            {sheet && sheet.rows.length > 0 ? (
              <div style={{ overflow: "auto", maxHeight: "65vh", border: "1px solid rgba(139,234,240,.13)", borderRadius: 10 }}>
                <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, minWidth: Math.max(620, maxColumns * 150 + 55), fontSize: ".72rem" }}>
                  <thead style={{ position: "sticky", top: 0, zIndex: 1 }}>
                    <tr>
                      <th style={{ background: "#10272d", color: "#779398", padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.16)", textAlign: "center", whiteSpace: "nowrap" }}>ردیف</th>
                      {Array.from({ length: maxColumns }, (_, index) => <th key={index} style={{ background: "#10272d", color: "#b8d5d8", padding: "11px 10px", borderBottom: "1px solid rgba(139,234,240,.16)", textAlign: "right", whiteSpace: "nowrap" }}>{sheet.rows[0]?.[index + 1] || "ستون " + (index + 1)}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row, index) => <tr key={row[0] + "-" + index}>
                      <td style={{ padding: "9px 10px", color: "#729095", borderBottom: "1px solid rgba(139,234,240,.07)", textAlign: "center" }}>{row[0]}</td>
                      {Array.from({ length: maxColumns }, (_, col) => <td key={col} style={{ padding: "9px 10px", color: "#d8e8e9", borderBottom: "1px solid rgba(139,234,240,.07)", whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxWidth: 320 }}>{row[col + 1] ?? ""}</td>)}
                    </tr>)}
                    {filteredRows.length === 0 && <tr><td colSpan={maxColumns + 1} style={{ padding: 20, textAlign: "center", color: "#91a9ad" }}>{search ? "موردی مطابق جست‌وجو پیدا نشد." : "این شیت فقط ردیف عنوان دارد."}</td></tr>}
                  </tbody>
                </table>
              </div>
            ) : <p style={{ color: "#91a9ad", fontSize: ".76rem", margin: 0 }}>این شیت خالی است.</p>}
            {search && <button type="button" onClick={() => setSearch("")} style={{ ...action, justifySelf: "start" }}>پاک کردن جست‌وجو و نمایش همه ردیف‌ها</button>}
          </section>
        </>
      )}
    </div>
  );
}
