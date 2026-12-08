"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { chunkAssets, companyInventoryTitle } from "@/lib/asset-management.mjs";
import styles from "./asset-management.module.css";

type CriticalNote = { id: string; date: string; text: string };

type Asset = {
  id: string;
  updatedAt: string;
  owner: string;
  hostname: string;
  motherboard: string;
  cpu: string;
  ram: string;
  storage: string;
  gpu: string;
  peripherals: string;
  monitor: string;
  notes: string;
  criticalNotes: CriticalNote[];
};

type AssetField = Exclude<keyof Asset, "id" | "criticalNotes">;
type Printer = { id:string; updatedAt:string; registeredAt:string; name:string; model:string; deviceType:string; connection:string; networkAddress:string; hostComputer:string; sharing:string; printing:string; scanning:string; notes:string };
type PrinterField = Exclude<keyof Printer,"id">;

const STORAGE_KEY = "fayyazzadeh.asset-management.v1";
const COMPANY_STORAGE_KEY = "fayyazzadeh.asset-management.company.v1";
const PRINTER_STORAGE_KEY = "fayyazzadeh.asset-management.printers.v1";

const fields: { key: AssetField; label: string; placeholder: string }[] = [
  { key: "updatedAt", label: "تاریخ بروزرسانی", placeholder: "۱۴۰۵/۰۹/۱۵" },
  { key: "owner", label: "مالک سیستم", placeholder: "نام کاربر / واحد" },
  { key: "hostname", label: "نام کامپیوتر", placeholder: "مثلاً OFFICE-PC-01" },
  { key: "motherboard", label: "مدل مادربورد", placeholder: "برند و مدل مادربورد" },
  { key: "cpu", label: "پردازنده", placeholder: "مدل کامل CPU" },
  { key: "ram", label: "رم", placeholder: "مثلاً 8GB 1600MHz" },
  { key: "storage", label: "هارد", placeholder: "مثلاً 256GB SSD + 3TB HDD + 3TB HDD" },
  { key: "gpu", label: "کارت گرافیک", placeholder: "مدل کارت گرافیک یا Onboard" },
  { key: "peripherals", label: "مدل ماوس و کیبورد", placeholder: "مدل + سیمی / بی‌سیم" },
  { key: "monitor", label: "مدل مانیتور", placeholder: "برند و مدل / اندازه" },
  { key: "notes", label: "توضیحات", placeholder: "توضیحات عادی، حداکثر دو خط" },
];

const printerFields: {key:PrinterField;label:string;placeholder:string}[] = [
 {key:"updatedAt",label:"تاریخ بروزرسانی",placeholder:"۱۴۰۵/۰۹/۱۵"},
 {key:"registeredAt",label:"تاریخ ثبت یا بررسی",placeholder:"۱۴۰۵/۰۹/۱۵"},
 {key:"name",label:"نام دستگاه",placeholder:"مثلاً Printer-01"},
 {key:"model",label:"برند و مدل",placeholder:"HP LaserJet Pro MFP M225dn"},
 {key:"deviceType",label:"نوع دستگاه",placeholder:"پرینتر، اسکنر، چندکاره"},
 {key:"connection",label:"نوع اتصال",placeholder:"شبکه، Wi-Fi، USB"},
 {key:"networkAddress",label:"IP یا نام شبکه",placeholder:"برای دستگاه‌های شبکه‌ای"},
 {key:"hostComputer",label:"سیستم میزبان",placeholder:"نام کامپیوتری که دستگاه به آن متصل است"},
 {key:"sharing",label:"وضعیت اشتراک‌گذاری",placeholder:"فعال یا غیرفعال"},
 {key:"printing",label:"قابلیت چاپ",placeholder:"فعال یا غیرفعال"},
 {key:"scanning",label:"قابلیت اسکن",placeholder:"فعال یا غیرفعال"},
 {key:"notes",label:"توضیحات",placeholder:"مشکلات، درایورها و موارد خاص"},
];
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
    hostname: "",
    motherboard: "",
    cpu: "",
    ram: "",
    storage: "",
    gpu: "",
    peripherals: "",
    monitor: "",
    notes: "",
    criticalNotes: [],
  };
}

function normalizeAsset(item: Partial<Asset>): Asset {
  const base = { ...newAsset(), ...item, id: String(item.id || newAsset().id) } as Asset;
  const legacyLines = (base.notes || "").split(/\r?\n/);
  const extracted: CriticalNote[] = [];
  const regularLines = legacyLines.filter((line) => {
    const match = line.match(/^\[نکته حیاتی - ([^\]]+)\]\s*(.*)$/);
    if (!match) return true;
    extracted.push({ id: `legacy-${extracted.length}-${base.id}`, date: match[1], text: match[2] });
    return false;
  });
  return { ...base, notes: regularLines.join("\n"), criticalNotes: Array.isArray(item.criticalNotes) ? item.criticalNotes : extracted };
}

function newPrinter(): Printer {
 return {id:typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():`printer-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,updatedAt:todayJalali(),registeredAt:todayJalali(),name:"",model:"",deviceType:"پرینتر",connection:"USB",networkAddress:"",hostComputer:"",sharing:"غیرفعال",printing:"فعال",scanning:"غیرفعال",notes:""};
}
function downloadJson(data: Asset[], printers:Printer[], companyName: string) {
  const blob = new Blob([JSON.stringify({ version: 4, companyName, assets: data, printers }, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "asset-management-backup.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function AssetManagementClient() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [companyName, setCompanyName] = useState("");
  const [printers,setPrinters]=useState<Printer[]>([]);
  const [activePrinterId,setActivePrinterId]=useState("");
  const [activeTab,setActiveTab]=useState<"systems"|"printers">("systems");
  const [activeId, setActiveId] = useState("");
  const [criticalNoteDraft, setCriticalNoteDraft] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setCompanyName(localStorage.getItem(COMPANY_STORAGE_KEY) ?? "");
      const printerRaw=localStorage.getItem(PRINTER_STORAGE_KEY);
      if(printerRaw){const saved=JSON.parse(printerRaw);if(Array.isArray(saved)){setPrinters(saved);setActivePrinterId(saved[0]?.id??"");}}
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setAssets(parsed.map((item: Partial<Asset>) => normalizeAsset(item)));
          setActiveId(parsed[0]?.id ?? "");
        }
      }
    } catch {
      // Ignore invalid local browser data; the user can restore a JSON backup.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(assets));
      localStorage.setItem(PRINTER_STORAGE_KEY,JSON.stringify(printers));
    }
  }, [assets, printers, ready]);

  useEffect(() => {
    if (ready) localStorage.setItem(COMPANY_STORAGE_KEY, companyName);
  }, [companyName, ready]);

  const active = assets.find((asset) => asset.id === activeId) ?? null;
  const activePrinter=printers.find(p=>p.id===activePrinterId)??null;
  const pages = useMemo(() => chunkAssets(assets, 6), [assets]);
  const printerPages=useMemo(()=>chunkAssets(printers,6),[printers]);
  const printPageCount = pages.length + printerPages.length;

  function addAsset() {
    if (!companyName.trim()) return;
    const asset = newAsset();
    setAssets((current) => [...current, asset]);
    setActiveId(asset.id);
  }

  function addPrinter(){if(!companyName.trim())return;const p=newPrinter();setPrinters(v=>[...v,p]);setActivePrinterId(p.id);setActiveTab("printers");}
  function updatePrinterField(key:PrinterField,value:string){setPrinters(v=>v.map(p=>p.id===activePrinterId?{...p,[key]:value}:p));}
  function removePrinter(id:string){const p=printers.find(x=>x.id===id);if(!p||!window.confirm(`اطلاعات «${p.name||p.model||"این چاپگر"}» حذف شود؟`))return;const left=printers.filter(x=>x.id!==id);setPrinters(left);if(activePrinterId===id)setActivePrinterId(left[0]?.id??"");}
  function updateField(key: AssetField, value: string) {
    setAssets((current) =>
      current.map((asset) =>
        asset.id === activeId ? { ...asset, [key]: value } : asset,
      ),
    );
  }

  function removeAsset(id: string) {
    const target = assets.find((asset) => asset.id === id);
    if (!target || !window.confirm(`اطلاعات «${target.hostname || target.owner || "این سیستم"}» حذف شود؟`)) return;
    const remaining = assets.filter((asset) => asset.id !== id);
    setAssets(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? "");
  }

  function addCriticalNote() {
    if (!active || !criticalNoteDraft.trim()) return;
    const note: CriticalNote = {
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `critical-${Date.now()}`,
      date: todayJalali(),
      text: criticalNoteDraft.trim(),
    };
    setAssets((current) => current.map((asset) => asset.id === activeId ? { ...asset, criticalNotes: [...(asset.criticalNotes || []), note] } : asset));
    setCriticalNoteDraft("");
  }

  function updateCriticalNote(noteId: string, text: string) {
    if (!active) return;
    setAssets((current) => current.map((asset) => asset.id === activeId ? { ...asset, criticalNotes: (asset.criticalNotes || []).map((note) => note.id === noteId ? { ...note, text } : note) } : asset));
  }

  function removeCriticalNote(noteId: string) {
    if (!active) return;
    setAssets((current) => current.map((asset) => asset.id === activeId ? { ...asset, criticalNotes: (asset.criticalNotes || []).filter((note) => note.id !== noteId) } : asset));
  }
  function resetInventory() {
    if (!window.confirm("تمام اطلاعات شرکت، سیستم‌ها و چاپگرهای ذخیره‌شده در این مرورگر پاک شود؟ قبل از ادامه، در صورت نیاز خروجی پشتیبان JSON بگیر.")) return;
    setAssets([]);
    setPrinters([]);
    setCompanyName("");
    setActiveId("");
    setActivePrinterId("");
    setActiveTab("systems");
  }

  function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = Array.isArray(parsed) ? parsed : parsed.assets;
        if (!Array.isArray(incoming)) throw new Error("Invalid backup");
        const normalized = incoming.map((item: Partial<Asset>) => normalizeAsset(item));
        if (!window.confirm("اطلاعات فعلی با اطلاعات فایل پشتیبان جایگزین شود؟")) return;
        setAssets(normalized);
        const incomingPrinters=!Array.isArray(parsed)&&Array.isArray(parsed.printers)?parsed.printers.map((item:Partial<Printer>)=>({...newPrinter(),...item,id:String(item.id||newPrinter().id)})):[];
        setPrinters(incomingPrinters);
        setActivePrinterId(incomingPrinters[0]?.id??"");
        if (!Array.isArray(parsed) && typeof parsed.companyName === "string") setCompanyName(parsed.companyName);
        setActiveId(normalized[0]?.id ?? "");
      } catch {
        window.alert("فایل پشتیبان معتبر نیست.");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file, "utf-8");
  }

  return (
    <main className={styles.app}>
      <div className={styles.top}>
        <a className={styles.back} href="/">← بازگشت به سایت</a>
        <span className={styles.eyebrow}>IT OPERATIONS / INVENTORY</span>
        <h1>مدیریت دارایی‌های IT</h1>
        <p>ثبت مشخصات سخت‌افزاری سیستم‌ها و تهیه برگه شناسنامه فنی قابل چاپ</p>
      </div>

      <section className={styles.companyPanel} aria-label="مشخصات شرکت">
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
      </section>

      <section className={styles.toolbar} aria-label="عملیات">
        <button type="button" className={styles.primary} onClick={addAsset} disabled={!companyName.trim()}>＋ افزودن سیستم</button>
        <button type="button" className={styles.primary} onClick={addPrinter} disabled={!companyName.trim()}>＋ افزودن چاپگر</button>
        <button type="button" onClick={() => window.print()} disabled={!assets.length && !printers.length}>چاپ همه دارایی‌ها (سیستم‌ها و چاپگرها)</button>
        <button type="button" onClick={() => downloadJson(assets, printers, companyName)} disabled={!assets.length&&!printers.length}>خروجی پشتیبان JSON</button>
        <label className={styles.importButton}>بازیابی پشتیبان
          <input type="file" accept=".json,application/json" onChange={importBackup} />
        </label>
        <button type="button" onClick={resetInventory} disabled={!companyName && !assets.length && !printers.length}>بازنشانی</button>
        <span className={styles.counter}>{activeTab==="systems"?assets.length:printers.length} {activeTab==="systems"?"سیستم":"چاپگر"} ثبت‌شده</span>
      </section>

      <div className={styles.privacy}>
        اطلاعات فقط در حافظه همین مرورگر ذخیره می‌شود و به سرور ارسال نمی‌شود.
        برای نگهداری یا انتقال اطلاعات، مرتباً خروجی پشتیبان JSON بگیرید.
      </div>

      <nav className={styles.tabs}><button type="button" className={activeTab==="systems"?styles.activeTab:""} onClick={()=>setActiveTab("systems")}>سیستم‌های کامپیوتری ({assets.length})</button><button type="button" className={activeTab==="printers"?styles.activeTab:""} onClick={()=>setActiveTab("printers")}>پرینتر و اسکنر ({printers.length})</button></nav>
      <div className={styles.workspace}>
        <aside className={styles.sidebar}>
          <h2>{activeTab==="systems"?"فهرست سیستم‌ها":"فهرست چاپگرها"}</h2>
          {activeTab==="printers"&&<>{printers.length===0&&<p className={styles.empty}>هنوز چاپگری ثبت نشده است.</p>}{printers.map((p,i)=><div className={styles.assetRow} key={p.id}><button type="button" className={activePrinterId===p.id?styles.selected:""} onClick={()=>setActivePrinterId(p.id)}><span>{String(i+1).padStart(2,"0")}</span><span>{p.name||p.model||"چاپگر بدون نام"}</span></button><button type="button" className={styles.remove} aria-label="حذف چاپگر" onClick={()=>removePrinter(p.id)}>×</button></div>)}</>}
          {activeTab==="systems"&&assets.length === 0 && <p className={styles.empty}>هنوز سیستمی ثبت نشده است.</p>}
          {activeTab==="systems"&&assets.map((asset, index) => (
            <div className={styles.assetRow} key={asset.id}>
              <button
                type="button"
                className={activeId === asset.id ? styles.selected : ""}
                onClick={() => setActiveId(asset.id)}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <span>{asset.hostname || asset.owner || "سیستم بدون نام"}</span>
              </button>
              <button type="button" className={styles.remove} aria-label="حذف سیستم" onClick={() => removeAsset(asset.id)}>×</button>
            </div>
          ))}
        </aside>

        <section className={styles.editor}>
          {activeTab==="printers" ? (activePrinter ? <><div className={styles.editorHead}><div><span className={styles.eyebrow}>PRINTER / SCANNER PROFILE</span><h2>{activePrinter.name||activePrinter.model||"مشخصات چاپگر"}</h2></div><button type="button" className={styles.removeLarge} onClick={()=>removePrinter(activePrinter.id)}>حذف این چاپگر</button></div><div className={styles.formGrid}>{printerFields.map(field=><label key={field.key} className={field.key==="notes"?styles.full:""}><span>{field.label}</span>{field.key==="notes"?<textarea value={activePrinter[field.key]} placeholder={field.placeholder} maxLength={240} rows={2} onChange={e=>updatePrinterField(field.key,e.target.value)}/>:["deviceType","connection","sharing","printing","scanning"].includes(field.key)?<select value={activePrinter[field.key]} onChange={e=>updatePrinterField(field.key,e.target.value)}>{(field.key==="deviceType"?["پرینتر","اسکنر","چندکاره"]:field.key==="connection"?["شبکه","Wi-Fi","USB"]:["فعال","غیرفعال"]).map(v=><option key={v}>{v}</option>)}</select>:<input value={activePrinter[field.key]} placeholder={field.placeholder} onChange={e=>updatePrinterField(field.key,e.target.value)}/>}</label>)}</div></>:<div className={styles.welcome}><div className={styles.welcomeIcon}>▤</div><h2>شناسنامه چاپگرها را ثبت کن</h2><p>برای شروع، اولین چاپگر یا اسکنر را اضافه کن.</p><button type="button" className={styles.primary} onClick={addPrinter} disabled={!companyName.trim()}>افزودن اولین چاپگر</button></div>) : active ? (
            <>
              <div className={styles.editorHead}>
                <div>
                  <span className={styles.eyebrow}>ASSET PROFILE</span>
                  <h2>{active.hostname || active.owner || "مشخصات سیستم"}</h2>
                </div>
                <button type="button" className={styles.removeLarge} onClick={() => removeAsset(active.id)}>حذف این سیستم</button>
              </div>
              <div className={styles.formGrid}>
                {fields.map((field) => (
                  field.key === "gpu" ? (
                    <div className={styles.gpuField} key={field.key}>
                      <span>{field.label}</span>
                      <label className={styles.gpuToggle}>
                        <input
                          type="checkbox"
                          checked={active.gpu.trim().toLowerCase() === "onboard"}
                          onChange={(event) => updateField("gpu", event.target.checked ? "Onboard" : "")}
                        />
                        <span>Onboard (گرافیک مجتمع)</span>
                      </label>
                      {active.gpu.trim().toLowerCase() !== "onboard" && (
                        <input
                          aria-label="مدل کارت گرافیک"
                          value={active.gpu}
                          placeholder="مدل کارت گرافیک را وارد کن"
                          onChange={(event) => updateField("gpu", event.target.value)}
                        />
                      )}
                    </div>
                  ) : (
                    <label key={field.key} className={field.key === "notes" ? styles.full : ""}>
                      <span>{field.label}</span>
                      {field.key === "notes" ? (
                        <textarea
                          value={active[field.key]}
                          placeholder={field.placeholder}
                          maxLength={240}
                          rows={2}
                          onChange={(event) => updateField(field.key, event.target.value)}
                        />
                      ) : (
                        <input
                          value={active[field.key]}
                          placeholder={field.placeholder}
                          onChange={(event) => updateField(field.key, event.target.value)}
                        />
                      )}
                    </label>
                  )
                ))}
              </div>
              <section className={styles.criticalPanel} aria-label="نکات حیاتی سیستم">
                <h3>نکات حیاتی</h3>
                <p>موارد مهم و هشدارهای مربوط به این سیستم را جدا از توضیحات عادی ثبت کن.</p>
                <textarea value={criticalNoteDraft} onChange={(event) => setCriticalNoteDraft(event.target.value)} placeholder="مثلاً: این سیستم میزبان نرم‌افزار حسابداری است؛ قبل از هر تغییر از پایگاه داده پشتیبان تهیه شود." rows={3} maxLength={1200} />
                <button type="button" className={styles.primary} onClick={addCriticalNote} disabled={!criticalNoteDraft.trim()}>＋ ثبت نکته حیاتی</button>
                {(active.criticalNotes || []).length > 0 ? (
                  <ul>{active.criticalNotes.map((note) => <li key={note.id}><div><time>{note.date}</time><textarea aria-label="ویرایش نکته حیاتی" value={note.text} rows={2} maxLength={1200} onChange={(event) => updateCriticalNote(note.id, event.target.value)} /></div><button type="button" aria-label="حذف نکته حیاتی" onClick={() => removeCriticalNote(note.id)}>حذف</button></li>)}</ul>
                ) : <span className={styles.noCriticalNotes}>هنوز نکته حیاتی ثبت نشده است.</span>}
              </section>
            </>
          ) : (
            <div className={styles.welcome}>
              <div className={styles.welcomeIcon}>▦</div>
              <h2>شناسنامه سیستم‌ها را ثبت کن</h2>
              <p>{companyName.trim() ? "برای شروع، سیستم اول را اضافه کن. اطلاعات هر سیستم جداگانه ذخیره می‌شود." : "اول نام شرکت را در کادر بالای صفحه وارد کن؛ بعد می‌توانی سیستم‌ها را اضافه کنی."}</p>
              <button type="button" className={styles.primary} onClick={addAsset} disabled={!companyName.trim()}>افزودن اولین سیستم</button>
            </div>
          )}
        </section>
      </div>

      <div className={styles.printRoot}>
        {pages.map((page, pageIndex) => (
          <section className={styles.printPage} key={`system-${pageIndex}`}>
            <header className={styles.printHeader}>
              <strong>{companyInventoryTitle(companyName)}</strong>
              <span>Asset Management</span>
              <span>صفحه {pageIndex + 1} از {printPageCount}</span>
            </header>
            <div className={styles.printGrid}>
              {page.map((asset, index) => (
                <article className={styles.printCard} key={asset.id}>
                  <div className={styles.companyWatermark} aria-hidden="true">{companyName.trim()}</div>
                  <div className={styles.cardHead}>
                    <strong>سیستم {String(pageIndex * 6 + index + 1).padStart(2, "0")}</strong>
                    <span>{asset.updatedAt || "—"}</span>
                  </div>
                  {fields.filter((field) => field.key !== "updatedAt").map((field) => (
                    <div className={field.key === "notes" ? styles.printNotes : styles.printField} key={field.key}>
                      <b>{field.label}:</b>
                      <span>{asset[field.key] || "—"}</span>
                    </div>
                  ))}
                  <div className={styles.printCriticalNotes}><b>نکات حیاتی:</b>{(asset.criticalNotes || []).length ? <ul>{asset.criticalNotes.map((note) => <li key={note.id}><span>{note.date} — {note.text}</span></li>)}</ul> : <span>—</span>}</div>
                  <div className={styles.handwrittenLine} aria-label="فضای خالی برای یادداشت دستی" />
                </article>
              ))}
            </div>
          </section>
        ))}
        {printerPages.map((page,pageIndex)=><section className={styles.printPage} key={`printer-${pageIndex}`}><header className={styles.printHeader}><strong>{companyInventoryTitle(companyName)} · تجهیزات چاپ و اسکن</strong><span>Asset Management</span><span>صفحه {pages.length + pageIndex + 1} از {printPageCount}</span></header><div className={styles.printGrid}>{page.map((p,i)=><article className={styles.printCard} key={p.id}><div className={styles.companyWatermark} aria-hidden="true">{companyName.trim()}</div><div className={styles.cardHead}><strong>چاپگر {String(pageIndex*6+i+1).padStart(2,"0")}</strong><span>{p.updatedAt||"—"}</span></div><div className={styles.printField}><b>تاریخ ثبت یا بررسی:</b><span>{p.registeredAt||"—"}</span></div>{printerFields.filter(f=>f.key!=="updatedAt"&&f.key!=="registeredAt").map(f=><div className={f.key==="notes"?styles.printNotes:styles.printField} key={f.key}><b>{f.label}:</b><span>{p[f.key]||"—"}</span></div>)}<div className={styles.handwrittenLine} aria-label="فضای خالی برای یادداشت دستی"/></article>)}</div></section>)}
      </div>

      <footer className={styles.footer}>
        <span>Asset Management · fayyazzadeh.ir</span>
        <span>{ready ? "ذخیره خودکار فعال است" : "در حال بارگذاری اطلاعات..."}</span>
      </footer>
    </main>
  );
}
