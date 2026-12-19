"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
const forms = [
 {id:"office-computer",title:"چک‌لیست نصب و آماده‌سازی کامپیوتر اداری",desc:"آماده‌سازی سخت‌افزار، نصب سیستم‌عامل، نرم‌افزارها، شبکه و تحویل به کاربر.",tag:"WORKSTATION",icon:"▣"},
 {id:"network",title:"چک‌لیست شبکه",desc:"بررسی تجهیزات شبکه، ارتباطات، پیکربندی، مستندسازی و آزمون نهایی.",tag:"NETWORK",icon:"⌘"},
 {id:"server",title:"چک‌لیست سرور",desc:"کنترل سخت‌افزار، سیستم‌عامل، سرویس‌ها، ذخیره‌سازی، پشتیبان‌گیری و امنیت.",tag:"SERVER",icon:"▤"},
 {id:"publish-services",title:"چک‌لیست سرویس‌های Publish",desc:"کنترل پیش‌نیازها، انتشار سرویس، DNS، گواهی، دسترسی و پایش پس از انتشار.",tag:"PUBLISH",icon:"⇧"}
];
type HubStyles=Record<string,string>;
export default function ITChecklistsHub({styles}:{styles:HubStyles}){
 const [query,setQuery]=useState("");const [showManager,setShowManager]=useState(false);const [customTitle,setCustomTitle]=useState("");
 const [customForms,setCustomForms]=useState<{id:string;title:string;desc:string;tag:string;icon:string}[]>([]);
 const allForms=useMemo(()=>[...forms,...customForms],[customForms]);
 const filtered=allForms.filter(f=>(f.title+" "+f.desc).toLowerCase().includes(query.toLowerCase()));
 function addForm(){const title=customTitle.trim();if(!title)return;const next=[...customForms,{id:"custom-"+Date.now().toString(36),title,desc:"فرم سفارشی؛ ساختار و فعالیت‌های آن در مرحله مدیریت قابل تنظیم است.",tag:"CUSTOM",icon:"＋"}];setCustomForms(next);try{localStorage.setItem("it-checklists-custom",JSON.stringify(next));}catch{}setCustomTitle("");}
 return <main className={styles.page} dir="rtl"><div className={styles.shell}>
  <header className={styles.header}><Link className={styles.back} href="/asset-management">← بازگشت به مرکز خدمات و مستندات IT</Link><span className={styles.eyebrow}>IT OPERATIONS / CHECKLISTS / RUNBOOKS</span><h1>فرم‌های فنی <span>IT</span></h1><p>چک‌لیست‌های اجرایی برای نصب، راه‌اندازی، نگهداری و کنترل زیرساخت فناوری اطلاعات.</p></header>
  <section className={styles.section}><div className={styles.sectionHead}><div><span className={styles.kicker}>CHECKLIST LIBRARY</span><h2>فهرست چک‌لیست‌ها</h2></div><span className={styles.count}>{filtered.length} فرم</span></div>
   <div className={styles.tools}><label className={styles.search}><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جست‌وجو در عنوان و توضیحات فرم‌ها..."/></label><button type="button" className={styles.manage} onClick={()=>setShowManager(v=>!v)}>مدیریت فرم‌ها</button></div>
   {showManager&&<div className={styles.manager}><div><strong>ساخت فرم جدید</strong><p>در این نسخه آزمایشی، فرم سفارشی فقط در همین مرورگر ذخیره می‌شود.</p></div><div className={styles.create}><input value={customTitle} onChange={e=>setCustomTitle(e.target.value)} placeholder="عنوان فرم جدید"/><button type="button" onClick={addForm}>ایجاد فرم</button></div></div>}
   <div className={styles.cards}>{filtered.map((form,index)=><Link className={styles.featured} href={form.id.startsWith("custom-")?"/it-checklists/office-computer":"/it-checklists/"+form.id} key={form.id}><div className={styles.number}>{String(index+1).padStart(2,"0")}</div><div className={styles.cardBody}><span className={styles.status}>{form.tag}</span><h3>{form.title}</h3><p>{form.desc}</p><span className={styles.action}>ورود به چک‌لیست <b aria-hidden="true">←</b></span></div><div className={styles.icon} aria-hidden="true">{form.icon}</div></Link>)}{!filtered.length&&<div className={styles.empty}>فرمی با این عنوان پیدا نشد.</div>}</div>
  </section>
  <section className={styles.bottom}><div><span className={styles.kicker}>PRINT & DOCUMENTATION</span><h2>چاپ فهرست چک‌لیست‌ها</h2><p>فهرست فرم‌های موجود را برای بایگانی یا ارائه چاپ کنید. هر چک‌لیست نیز به‌صورت مستقل قابلیت چاپ دارد.</p></div><button type="button" className={styles.wikiLink} onClick={()=>window.print()}>چاپ فهرست <span aria-hidden="true">←</span></button></section>
  <footer className={styles.footer}><span>IT Checklists & Runbooks</span><span>fayyazadeh.ir</span></footer>
 </div></main>;
}