"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Group = { id: string; title: string; description: string; items: string[] };
type Template = { title: string; intro: string; groups: Group[] };
const templates: Record<string, Template> = {
  "office-computer": { title: "چک‌لیست نصب و آماده‌سازی کامپیوتر اداری", intro: "مراحل آماده‌سازی، نصب، کنترل و تحویل سیستم‌های اداری.", groups: [
    {id:"hardware",title:"۱. بررسی سخت‌افزار",description:"وضعیت فیزیکی و مشخصات دستگاه را کنترل کنید.",items:["مدل دستگاه، پردازنده، RAM و فضای ذخیره‌سازی ثبت شد.","سلامت SSD یا HDD بررسی شد.","مانیتور، کیبورد، ماوس و کابل‌ها بررسی شدند.","شماره اموال یا شناسه دارایی ثبت شد.","وضعیت اطلاعات قبلی و نیاز به پشتیبان‌گیری بررسی شد."]},
    {id:"os",title:"۲. سیستم‌عامل",description:"نصب و تنظیمات پایه سیستم‌عامل.",items:["نسخه سیستم‌عامل متناسب با نیاز انتخاب شد.","سیستم‌عامل از منبع معتبر نصب شد.","نام کامپیوتر طبق الگوی سازمان تنظیم شد.","زبان، منطقه زمانی و صفحه‌کلید تنظیم شدند.","فعال‌سازی و به‌روزرسانی بررسی شد."]},
    {id:"drivers",title:"۳. درایورها و نرم‌افزارها",description:"نصب ابزارهای موردنیاز سازمان.",items:["درایورهای اصلی نصب شدند.","Device Manager بررسی شد.","نرم‌افزارهای عمومی موردنیاز نصب شدند.","نرم‌افزارهای تخصصی واحد نصب و آزمایش شدند.","نسخه و وضعیت مجوز نرم‌افزارهای مهم ثبت شد."]},
    {id:"network",title:"۴. شبکه",description:"اتصال و دسترسی‌های موردنیاز.",items:["اتصال کابلی یا بی‌سیم آزمایش شد.","IP و DNS بررسی شدند.","دسترسی به شبکه داخلی و اینترنت آزمایش شد.","چاپگر و پوشه‌های اشتراکی بررسی شدند."]},
    {id:"security",title:"۵. امنیت",description:"کنترل‌های پایه امنیتی.",items:["راهکار امنیتی و Firewall فعال هستند.","سطح دسترسی کاربر بررسی شد.","قفل صفحه و سیاست‌های امنیتی اعمال شدند.","به‌روزرسانی‌های امنیتی نصب شدند."]},
    {id:"handover",title:"۶. تست و تحویل",description:"کنترل نهایی پیش از تحویل.",items:["راه‌اندازی مجدد بدون خطا انجام شد.","برنامه‌ها و تجهیزات جانبی تست شدند.","مشخصات نهایی ثبت شد.","تحویل به کاربر انجام شد."]}
  ]},
  network: { title:"چک‌لیست شبکه", intro:"بررسی ساختار، تجهیزات، ارتباطات و مستندات شبکه.", groups:[
    {id:"design",title:"۱. ساختار و مستندات",description:"شناخت توپولوژی و محدوده شبکه.",items:["نقشه به‌روز شبکه در دسترس است.","رنج‌های IP و VLANها مستند شده‌اند.","مسیر ارتباط اینترنت و لینک‌های پشتیبان مشخص است.","نقاط اتصال و رک‌ها شناسایی شده‌اند."]},
    {id:"equipment",title:"۲. تجهیزات",description:"کنترل روتر، سوئیچ، اکسس‌پوینت و فایروال.",items:["مدل و سریال تجهیزات ثبت شده است.","وضعیت پاور و فن تجهیزات بررسی شد.","نسخه Firmware بررسی شد.","وضعیت پورت‌ها و خطاهای Interface کنترل شد.","نسخه پشتیبان تنظیمات تهیه شد."]},
    {id:"connectivity",title:"۳. ارتباطات",description:"آزمون ارتباطات داخلی و بیرونی.",items:["ارتباط Gateway بررسی شد.","ارتباط بین VLANها تست شد.","DNS و DHCP بررسی شدند.","لینک‌های WAN و اینترنت تست شدند.","Latency و Packet Loss اندازه‌گیری شد."]},
    {id:"security",title:"۴. امنیت شبکه",description:"کنترل دسترسی و سیاست‌ها.",items:["دسترسی مدیریتی محدود شده است.","رمزهای پیش‌فرض تغییر کرده‌اند.","قوانین فایروال بازبینی شده‌اند.","دسترسی پورت‌های بلااستفاده محدود شده است."]},
    {id:"monitoring",title:"۵. پایش و تحویل",description:"ثبت وضعیت و مستندسازی نهایی.",items:["مانیتورینگ تجهیزات فعال است.","هشدارهای قطعی و مصرف منابع تنظیم شده‌اند.","اطلاعات تماس مسئولان ثبت شده است.","نتایج آزمون و موارد باز مستند شده‌اند."]}
  ]},
  server: { title:"چک‌لیست سرور", intro:"کنترل سخت‌افزار، سیستم‌عامل، سرویس‌ها و پایداری سرور.", groups:[
    {id:"hardware",title:"۱. سخت‌افزار",description:"ارزیابی وضعیت فیزیکی و منابع.",items:["مدل، CPU و RAM ثبت شد.","وضعیت دیسک‌ها و RAID بررسی شد.","وضعیت پاور، فن و دما کنترل شد.","وضعیت UPS و برق اضطراری بررسی شد.","ظرفیت آزاد ذخیره‌سازی ثبت شد."]},
    {id:"os",title:"۲. سیستم‌عامل",description:"پیکربندی و سلامت سیستم‌عامل.",items:["نسخه و Build سیستم‌عامل ثبت شد.","به‌روزرسانی‌های ضروری نصب شدند.","زمان، منطقه زمانی و NTP تنظیم شد.","پارتیشن‌ها و فضای آزاد بررسی شدند.","لاگ‌های سیستمی بررسی شدند."]},
    {id:"services",title:"۳. سرویس‌ها",description:"کنترل سرویس‌های حیاتی.",items:["سرویس‌های ضروری در وضعیت Running هستند.","وابستگی سرویس‌ها بررسی شد.","پورت‌های در حال Listen بررسی شدند.","آزمون دسترسی از کلاینت انجام شد.","سرویس‌های غیرضروری غیرفعال شدند."]},
    {id:"backup",title:"۴. پشتیبان‌گیری",description:"قابلیت بازیابی اطلاعات.",items:["سیاست Backup مشخص و مستند است.","آخرین اجرای Backup موفق بوده است.","نسخه پشتیبان خارج از سرور اصلی نگهداری می‌شود.","آزمون Restore انجام شده است."]},
    {id:"security",title:"۵. امنیت و پایش",description:"سخت‌سازی و نظارت.",items:["دسترسی مدیریتی محدود شده است.","فایروال و ضدبدافزار فعال هستند.","گواهی‌ها و تاریخ انقضا بررسی شدند.","مانیتورینگ منابع و هشدارها فعال است.","مستندات و اطلاعات تماس به‌روز هستند."]}
  ]},
  "publish-services": { title:"چک‌لیست سرویس‌های Publish", intro:"کنترل پیش‌نیازها، انتشار و اعتبارسنجی سرویس‌های در دسترس.", groups:[
    {id:"precheck",title:"۱. پیش‌نیازهای انتشار",description:"آماده‌سازی سرویس پیش از انتشار.",items:["نسخه نهایی و تأییدشده آماده است.","وابستگی‌ها و متغیرهای محیطی بررسی شدند.","پورت‌ها و مسیرهای موردنیاز مشخص شدند.","نسخه پشتیبان یا Rollback Plan آماده است.","تست داخلی سرویس موفق بوده است."]},
    {id:"dns",title:"۲. دامنه و DNS",description:"بررسی نام و مسیر دسترسی.",items:["رکوردهای DNS صحیح هستند.","TTL متناسب تنظیم شده است.","مسیر NAT یا Reverse Proxy بررسی شد.","دسترسی از شبکه بیرونی آزمایش شد."]},
    {id:"tls",title:"۳. امنیت و گواهی",description:"کنترل HTTPS و دسترسی.",items:["گواهی SSL معتبر نصب شده است.","تاریخ انقضای گواهی ثبت شد.","HTTP به HTTPS هدایت می‌شود.","دسترسی مدیریتی از اینترنت محدود شده است.","هدرها و تنظیمات امنیتی بررسی شدند."]},
    {id:"release",title:"۴. انتشار",description:"اجرای فرایند انتشار.",items:["نسخه جدید منتشر شد.","سرویس پس از انتشار در وضعیت سالم است.","لاگ‌ها از نظر خطا بررسی شدند.","آزمون عملکرد و دسترسی انجام شد."]},
    {id:"monitor",title:"۵. پایش و تحویل",description:"کنترل پس از انتشار.",items:["مانیتورینگ و هشدار فعال است.","روش بازگشت به نسخه قبل مستند شد.","آدرس سرویس و مسئول آن ثبت شد.","نتیجه انتشار و موارد باز ثبت شدند."]}
  ]}
};

export default function ChecklistForm({ slug }: { slug: string }) {
  const template = templates[slug] ?? templates["office-computer"];
  const storageKey = "fayyazadeh:it-checklist:" + slug;
  const [checked, setChecked] = useState<Record<string,boolean>>({});
  const [date, setDate] = useState("");
  const [number, setNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [loaded, setLoaded] = useState(false);
  const total = useMemo(() => template.groups.reduce((n,g)=>n+g.items.length,0),[template]);
  const completed = Object.values(checked).filter(Boolean).length;
  useEffect(() => {
    try { const raw = localStorage.getItem(storageKey); if(raw){const v=JSON.parse(raw);setChecked(v.checked||{});setDate(v.date||"");setNumber(v.number||"");setNotes(v.notes||"");} } catch {}
    setLoaded(true);
  }, [storageKey]);
  useEffect(() => { if(loaded){try{localStorage.setItem(storageKey,JSON.stringify({checked,date,number,notes}));}catch{}} },[checked,date,number,notes,loaded,storageKey]);
  function reset(){if(!window.confirm("اطلاعات و تیک‌های این فرم پاک شود؟"))return;setChecked({});setDate("");setNumber("");setNotes("");}
  return <main className="wiki-shell checklist-shell it-checklist-form" dir="rtl">
    <header className="article-top checklist-top"><a className="wiki-brand" href="/">RF<span>.</span></a><Link href="/it-checklists">← بازگشت به فرم‌های فنی IT</Link><button type="button" onClick={()=>window.print()}>چاپ فرم</button></header>
    <section className="checklist-hero"><span className="wiki-kicker">IT OPERATIONS / CHECKLIST</span><h1>{template.title}</h1><p>{template.intro}</p></section>
    <section className="checklist-details"><h2>اطلاعات اجرای چک‌لیست</h2><div className="checklist-fields">
      <label>تاریخ اجرا<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>شماره پیگیری / شناسه<input type="number" value={number} onChange={e=>setNumber(e.target.value)} placeholder="شماره یا شناسه"/></label>
    </div></section>
    <section className="checklist-progress"><div><strong>پیشرفت چک‌لیست</strong><b>{total?Math.round(completed/total*100):0}٪</b></div><div className="checklist-progress-track"><span style={{width:(total?completed/total*100:0)+"%"}}/></div><small>{completed} از {total} فعالیت انجام شده · {loaded?"ذخیره خودکار در همین مرورگر فعال است":"در حال بارگذاری..."}</small></section>
    <div className="checklist-groups">{template.groups.map(group=>{const done=group.items.filter((_,i)=>checked[group.id+"-"+i]).length;return <section className="checklist-group" key={group.id}><div className="checklist-group-heading"><div><h2>{group.title}</h2><p>{group.description}</p></div><span>{done}/{group.items.length}</span></div><div className="checklist-items">{group.items.map((item,i)=>{const key=group.id+"-"+i;return <label className={"checklist-item"+(checked[key]?" is-checked":"")} key={key}><input type="checkbox" checked={!!checked[key]} onChange={e=>setChecked(v=>({...v,[key]:e.target.checked}))}/><span>{item}</span></label>})}</div></section>})}</div>
    <section className="checklist-details"><h2>توضیحات و موارد باقی‌مانده</h2><textarea className="it-checklist-notes" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="شرح اقدامات، ایرادها یا موارد نیازمند پیگیری..."/></section>
    <footer className="checklist-actions"><p>اطلاعات این فرم فقط در حافظه محلی همین مرورگر ذخیره می‌شود و به سرور ارسال نمی‌شود.</p><div><button type="button" onClick={()=>window.print()}>چاپ / ذخیره PDF</button><button type="button" className="secondary" onClick={reset}>شروع مجدد</button></div></footer>
  </main>;
}
