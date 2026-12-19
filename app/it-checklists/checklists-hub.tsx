"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

const forms = [
  { id: "office-computer", title: "چک‌لیست نصب و آماده‌سازی کامپیوتر اداری", desc: "آماده‌سازی سخت‌افزار، نصب سیستم‌عامل، نرم‌افزارها، شبکه و تحویل به کاربر.", groups: 7, tasks: 42, tag: "WORKSTATION", icon: "▣" },
  { id: "network", title: "چک‌لیست شبکه", desc: "بررسی تجهیزات شبکه، ارتباطات، پیکربندی، مستندسازی و آزمون نهایی.", groups: 6, tasks: 30, tag: "NETWORK", icon: "⌘" },
  { id: "server", title: "چک‌لیست سرور", desc: "کنترل سخت‌افزار، سیستم‌عامل، سرویس‌ها، ذخیره‌سازی، پشتیبان‌گیری و امنیت.", groups: 6, tasks: 32, tag: "SERVER", icon: "▤" },
  { id: "publish-services", title: "چک‌لیست سرویس‌های Publish", desc: "کنترل پیش‌نیازها، انتشار سرویس، DNS، گواهی، دسترسی و پایش پس از انتشار.", groups: 5, tasks: 25, tag: "PUBLISH", icon: "⇧" },
];

export default function ITChecklistsPage() {
  const [query, setQuery] = useState("");
  const [showManager, setShowManager] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customForms, setCustomForms] = useState<{id:string;title:string;desc:string;groups:number;tasks:number;tag:string;icon:string}[]>([]);
  const allForms = useMemo(() => [...forms, ...customForms], [customForms]);
  const filtered = allForms.filter((form) => (form.title + " " + form.desc).toLowerCase().includes(query.toLowerCase()));
  function addForm() {
    const title = customTitle.trim();
    if (!title) return;
    const id = "custom-" + Date.now().toString(36);
    const next = [...customForms, { id, title, desc: "فرم سفارشی؛ برای افزودن بخش‌ها و فعالیت‌ها وارد فرم شوید.", groups: 0, tasks: 0, tag: "CUSTOM", icon: "＋" }];
    setCustomForms(next);
    try { localStorage.setItem("it-checklists-custom", JSON.stringify(next)); } catch {}
    setCustomTitle("");
  }
  return <main className="wiki-shell checklist-shell it-checklists-hub" dir="rtl">
    <header className="article-top checklist-top">
      <a className="wiki-brand" href="/" aria-label="بازگشت به صفحه اصلی سایت">RF<span>.</span></a>
      <span className="it-hub-eyebrow">IT OPERATIONS / CHECKLIST CENTER</span>
      <button className="it-manager-trigger" type="button" onClick={() => setShowManager((v) => !v)} aria-label="مدیریت فرم‌ها">⚙</button>
    </header>
    <section className="it-hub-hero">
      <span className="wiki-kicker">IT FORMS & RUNBOOKS</span>
      <h1>فرم‌های فنی <span>IT</span></h1>
      <p>چک‌لیست‌های اجرایی را انتخاب کنید، مراحل را ثبت کنید و گزارش نهایی را چاپ یا به PDF تبدیل کنید.</p>
      <div className="it-hub-stats"><span><b>{allForms.length}</b> فرم</span><span><b>مستقل</b> و قابل چاپ</span><span><b>ذخیره محلی</b> در مرورگر</span></div>
    </section>
    {showManager && <section className="it-manager-panel">
      <div><strong>مدیریت نمایشی فرم‌ها</strong><p>ایجاد فرم سفارشی در این پیش‌نمایش فقط در همین مرورگر ذخیره می‌شود و برای سایر بازدیدکنندگان قابل مشاهده نیست.</p></div>
      <div className="it-manager-create"><input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="عنوان فرم جدید" /><button type="button" onClick={addForm}>ساخت فرم</button></div>
    </section>}
    <section className="it-hub-toolbar">
      <label className="it-hub-search"><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جست‌وجو در فرم‌ها..." /></label>
      <span>{filtered.length} فرم نمایش داده می‌شود</span>
    </section>
    <section className="it-form-grid">
      {filtered.map((form, index) => <Link className="it-form-card" href={form.id.startsWith("custom-") ? "/it-checklists/office-computer" : "/it-checklists/" + form.id} key={form.id}>
        <div className="it-form-card-top"><span className="it-form-icon">{form.icon}</span><span className="it-form-number">{String(index + 1).padStart(2, "0")}</span></div>
        <span className="it-form-tag">{form.tag}</span>
        <h2>{form.title}</h2><p>{form.desc}</p>
        <div className="it-form-card-foot"><span>{form.groups || "قابل تنظیم"} بخش · {form.tasks || "فعالیت‌های"} فعالیت</span><b>ورود به فرم <span>←</span></b></div>
      </Link>)}
      {!filtered.length && <div className="wiki-empty">فرمی با این عنوان پیدا نشد.</div>}
    </section>
    <section className="it-hub-print"><div><strong>گزارش تجمیعی چک‌لیست‌ها</strong><p>نمای کلی فرم‌های موجود را برای بایگانی یا ارائه چاپ کنید.</p></div><button type="button" onClick={() => window.print()}>چاپ فهرست فرم‌ها</button></section>
    <footer className="checklist-actions"><p>اطلاعات تکمیل فرم‌ها در مرورگر همین دستگاه ذخیره می‌شود و به سرور ارسال نمی‌شود.</p></footer>
  </main>;
}
