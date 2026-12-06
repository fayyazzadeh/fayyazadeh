"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { chunkAssets, companyInventoryTitle } from "@/lib/asset-management.mjs";
import styles from "./asset-management.module.css";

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
};

type AssetField = Exclude<keyof Asset, "id">;

const STORAGE_KEY = "fayyazzadeh.asset-management.v1";
const COMPANY_STORAGE_KEY = "fayyazzadeh.asset-management.company.v1";

const fields: { key: AssetField; label: string; placeholder: string }[] = [
  { key: "updatedAt", label: "تاریخ بروزرسانی", placeholder: "۱۴۰۵/۰۹/۱۵" },
  { key: "owner", label: "نام سیستم یا مالک سیستم", placeholder: "نام کاربر / واحد" },
  { key: "hostname", label: "نام کامپیوتر", placeholder: "مثلاً OFFICE-PC-01" },
  { key: "motherboard", label: "مدل مادربورد", placeholder: "برند و مدل مادربورد" },
  { key: "cpu", label: "پردازنده", placeholder: "مدل کامل CPU" },
  { key: "ram", label: "رم", placeholder: "مثلاً 8GB 1600MHz" },
  { key: "storage", label: "هارد و فضای ذخیره‌سازی", placeholder: "مثلاً 256GB SSD + 3TB HDD + 3TB HDD" },
  { key: "gpu", label: "کارت گرافیک", placeholder: "مدل کارت گرافیک یا Onboard" },
  { key: "peripherals", label: "مدل ماوس و کیبورد", placeholder: "مدل + سیمی / بی‌سیم" },
  { key: "monitor", label: "مدل مانیتور", placeholder: "برند و مدل / اندازه" },
  { key: "notes", label: "توضیحات", placeholder: "حداکثر دو خط توضیح کوتاه" },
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
  };
}

function downloadJson(data: Asset[], companyName: string) {
  const blob = new Blob([JSON.stringify({ version: 2, companyName, assets: data }, null, 2)], {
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
  const [activeId, setActiveId] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setCompanyName(localStorage.getItem(COMPANY_STORAGE_KEY) ?? "");
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setAssets(parsed);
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
    }
  }, [assets, ready]);

  useEffect(() => {
    if (ready) localStorage.setItem(COMPANY_STORAGE_KEY, companyName);
  }, [companyName, ready]);

  const active = assets.find((asset) => asset.id === activeId) ?? null;
  const pages = useMemo(() => chunkAssets(assets, 8), [assets]);

  function addAsset() {
    if (!companyName.trim()) return;
    const asset = newAsset();
    setAssets((current) => [...current, asset]);
    setActiveId(asset.id);
  }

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

  function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = Array.isArray(parsed) ? parsed : parsed.assets;
        if (!Array.isArray(incoming)) throw new Error("Invalid backup");
        const normalized = incoming.map((item: Partial<Asset>) => ({
          ...newAsset(),
          ...item,
          id: String(item.id || newAsset().id),
        })) as Asset[];
        if (!window.confirm("اطلاعات فعلی با اطلاعات فایل پشتیبان جایگزین شود؟")) return;
        setAssets(normalized);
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
        <button type="button" onClick={() => window.print()} disabled={!assets.length}>چاپ همه سیستم‌ها</button>
        <button type="button" onClick={() => downloadJson(assets, companyName)} disabled={!assets.length}>خروجی پشتیبان JSON</button>
        <label className={styles.importButton}>بازیابی پشتیبان
          <input type="file" accept=".json,application/json" onChange={importBackup} />
        </label>
        <span className={styles.counter}>{assets.length} سیستم ثبت‌شده</span>
      </section>

      <div className={styles.privacy}>
        اطلاعات فقط در حافظه همین مرورگر ذخیره می‌شود و به سرور ارسال نمی‌شود.
        برای نگهداری یا انتقال اطلاعات، مرتباً خروجی پشتیبان JSON بگیرید.
      </div>

      <div className={styles.workspace}>
        <aside className={styles.sidebar}>
          <h2>فهرست سیستم‌ها</h2>
          {assets.length === 0 && <p className={styles.empty}>هنوز سیستمی ثبت نشده است.</p>}
          {assets.map((asset, index) => (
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
          {active ? (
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
                ))}
              </div>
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
          <section className={styles.printPage} key={pageIndex}>
            <header className={styles.printHeader}>
              <strong>{companyInventoryTitle(companyName)}</strong>
              <span>Asset Management</span>
              <span>صفحه {pageIndex + 1} از {pages.length}</span>
            </header>
            <div className={styles.printGrid}>
              {page.map((asset, index) => (
                <article className={styles.printCard} key={asset.id}>
                  <div className={styles.companyWatermark} aria-hidden="true">{companyName.trim()}</div>
                  <div className={styles.cardHead}>
                    <strong>سیستم {String(pageIndex * 8 + index + 1).padStart(2, "0")}</strong>
                    <span>{asset.updatedAt || "—"}</span>
                  </div>
                  {fields.filter((field) => field.key !== "updatedAt").map((field) => (
                    <div className={field.key === "notes" ? styles.printNotes : styles.printField} key={field.key}>
                      <b>{field.label}:</b>
                      <span>{asset[field.key] || "—"}</span>
                    </div>
                  ))}
                  <div className={styles.handwrittenLine} aria-label="فضای خالی برای یادداشت دستی" />
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      <footer className={styles.footer}>
        <span>Asset Management · fayyazzadeh.ir</span>
        <span>{ready ? "ذخیره خودکار فعال است" : "در حال بارگذاری اطلاعات..."}</span>
      </footer>
    </main>
  );
}
