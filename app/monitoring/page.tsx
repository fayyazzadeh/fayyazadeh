import type { Metadata } from "next";
import Link from "next/link";
import styles from "./monitoring.module.css";

export const metadata: Metadata = {
  title: "مانیتورینگ زیرساخت | رامین فیاض‌زاده",
  description: "نمای مرکزی پایش وضعیت ارتباطات، سرورها و تجهیزات شبکه سازمان‌ها.",
  alternates: { canonical: "/monitoring" },
};

const checks = [
  { title: "ارتباط اینترنت", detail: "پایش دسترس‌پذیری لینک‌های ارتباطی و قطعی اینترنت" },
  { title: "روتر و تجهیزات شبکه", detail: "کنترل دسترسی، وضعیت لینک‌ها و تغییرات IP" },
  { title: "سرورها و ماشین‌های مجازی", detail: "بررسی دسترس‌پذیری سرورها و سرویس‌های زیرساختی" },
  { title: "منابع و سلامت تجهیزات", detail: "پایش پردازنده، حافظه، فضای ذخیره‌سازی و هشدارها" },
];

export default function MonitoringPage() {
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <Link className={styles.back} href="/">← بازگشت به سایت اصلی</Link>
        <header className={styles.header}>
          <span className={styles.eyebrow}>INFRASTRUCTURE / NETWORK OPERATIONS</span>
          <h1>مرکز <span>مانیتورینگ</span></h1>
          <p>نمای متمرکز وضعیت شبکه، اینترنت، سرورها و تجهیزات زیرساختی سازمان‌های تحت پشتیبانی.</p>
        </header>

        <section className={styles.statusPanel}>
          <div className={styles.statusTop}>
            <div><span className={styles.kicker}>MONITORING OVERVIEW</span><h2>وضعیت کلی زیرساخت</h2></div>
            <span className={styles.disconnected}><i /> هنوز متصل نشده</span>
          </div>
          <p className={styles.explain}>این صفحه در حال حاضر پوسته اولیه داشبورد است. تا پیش از اتصال سامانه پایش و دریافت داده واقعی، هیچ وضعیت یا عددی به‌عنوان اطلاعات زنده نمایش داده نمی‌شود.</p>
          <div className={styles.metrics}>
            {["سازمان‌های تحت پایش","تجهیزات ثبت‌شده","هشدارهای فعال","رخدادهای امروز"].map((label,i)=><div className={styles.metric} key={label}>
              <span>{label}</span><strong>—</strong><small>{i===0?"پس از تعریف سازمان‌ها":"پس از اتصال منبع داده"}</small>
            </div>)}
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}><div><span className={styles.kicker}>MONITORED SYSTEMS</span><h2>حوزه‌های قابل پایش</h2></div></div>
          <div className={styles.grid}>
            {checks.map((item,i)=><article className={styles.card} key={item.title}>
              <span className={styles.cardNumber}>0{i+1}</span><h3>{item.title}</h3><p>{item.detail}</p><span className={styles.waiting}>در انتظار اتصال</span>
            </article>)}
          </div>
        </section>

        <section className={styles.events}>
          <div><span className={styles.kicker}>EVENT LOG</span><h2>آخرین رخدادها</h2><p>پس از اتصال عامل‌ها و تجهیزات، قطعی‌ها، تغییر وضعیت‌ها و هشدارها در این بخش ثبت می‌شوند.</p></div>
          <div className={styles.empty}><span>◎</span><strong>هنوز داده‌ای دریافت نشده است</strong><small>رخداد واقعی پس از راه‌اندازی سرویس مانیتورینگ نمایش داده می‌شود.</small></div>
        </section>
        <footer className={styles.footer}><span>Infrastructure Monitoring</span><span>fayyazadeh.ir</span></footer>
      </div>
    </main>
  );
}
