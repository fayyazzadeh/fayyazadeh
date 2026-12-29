import type { Metadata } from "next";
import Link from "next/link";
import styles from "./management.module.css";

export const metadata: Metadata = {
  title: "مدیریت مرکزی | رامین فیاض‌زاده",
  description: "نمای مدیریتی سامانه خدمات فناوری اطلاعات و زیرساخت سازمان‌ها.",
  alternates: { canonical: "/management" },
  robots: { index: false, follow: false },
};

const modules = [
  { id: "01", title: "مدیریت سازمان‌ها", text: "تعریف مشتریان، اطلاعات پایه، محدوده خدمات و وضعیت قراردادها." },
  { id: "02", title: "کاربران و سطوح دسترسی", text: "تعریف کاربران، نقش‌ها و مجوزهای دسترسی در هر سازمان." },
  { id: "03", title: "دارایی‌ها و تجهیزات", text: "مدیریت موجودی تجهیزات و اطلاعات دارایی‌های فناوری اطلاعات." },
  { id: "04", title: "سرویس‌ها و دسترسی‌ها", text: "مدیریت سرویس‌های سازمانی و حساب‌های کاربری مرتبط." },
  { id: "05", title: "پرتال مشتریان", text: "مدیریت فضای اختصاصی مشتریان و درخواست‌های پشتیبانی." },
  { id: "06", title: "مانیتورینگ مرکزی", text: "دسترسی به وضعیت زیرساخت و رخدادهای تمام سازمان‌ها." },
];

export default function ManagementPage() {
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <Link className={styles.back} href="/">← بازگشت به سایت اصلی</Link>
        <header className={styles.header}>
          <span className={styles.eyebrow}>CENTRAL IT / ADMINISTRATION</span>
          <h1>مدیریت <span>مرکزی</span></h1>
          <p>مرکز مدیریت مشتریان، کاربران، دارایی‌ها، سرویس‌ها و عملیات فناوری اطلاعات در یک ساختار یکپارچه.</p>
        </header>

        <section className={styles.warning}>
          <span className={styles.warningIcon}>!</span>
          <div><strong>محیط اولیه — هنوز برای استفاده عملیاتی فعال نیست</strong><p>این صفحه فعلاً فقط ساختار رابط مدیریتی را نمایش می‌دهد. پیش از ورود اطلاعات واقعی یا استفاده مدیریتی، باید احراز هویت، کنترل نقش‌ها و ثبت رویدادهای امنیتی پیاده‌سازی و آزمایش شوند.</p></div>
        </section>

        <section className={styles.overview}>
          <div className={styles.overviewHead}><div><span className={styles.kicker}>ADMIN WORKSPACE</span><h2>نمای کلی سامانه</h2></div><span className={styles.setup}>در مرحله طراحی</span></div>
          <div className={styles.stats}>
            {["سازمان‌های تعریف‌شده","کاربران سامانه","دارایی‌های ثبت‌شده","درخواست‌های باز"].map(label=><div className={styles.stat} key={label}><span>{label}</span><strong>—</strong><small>پس از راه‌اندازی پایگاه داده</small></div>)}
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}><div><span className={styles.kicker}>MANAGEMENT MODULES</span><h2>بخش‌های مدیریتی</h2></div><span className={styles.count}>۶ حوزه</span></div>
          <div className={styles.grid}>
            {modules.map(item=><article className={styles.card} key={item.id}>
              <span className={styles.number}>{item.id}</span><h3>{item.title}</h3><p>{item.text}</p>
              {item.id === "05" ? <Link className={styles.status} href="/portal">ورود به پرتال مشتریان ←</Link> : item.id === "06" ? <Link className={styles.status} href="#monitoring">مشاهده داشبورد مانیتورینگ ↓</Link> : <span className={styles.status}>در انتظار پیاده‌سازی</span>}
            </article>)}
          </div>
        </section>

        <section id="monitoring" className={styles.section}>
          <div className={styles.sectionHead}><div><span className={styles.kicker}>INFRASTRUCTURE MONITORING</span><h2>مرکز مانیتورینگ</h2></div><span className={styles.count}>بخش داخلی مدیریت مرکزی</span></div>
          <div className={styles.overview}>
            <div className={styles.overviewHead}><div><span className={styles.kicker}>MONITORING OVERVIEW</span><h2>وضعیت کلی زیرساخت</h2></div><span className={styles.setup}>در انتظار اتصال</span></div>
            <p style={{color:"#a8bec1",fontSize:".84rem",lineHeight:1.9}}>این داشبورد داخل مدیریت مرکزی قرار دارد. تا زمان اتصال سرویس پایش و دریافت داده واقعی، هیچ عدد یا وضعیت زنده‌ای نمایش داده نمی‌شود.</p>
            <div className={styles.stats}>
              {["سازمان‌های تحت پایش","تجهیزات ثبت‌شده","هشدارهای فعال","رخدادهای امروز"].map(label=><div className={styles.stat} key={label}><span>{label}</span><strong>—</strong><small>پس از اتصال منبع داده</small></div>)}
            </div>
          </div>
          <div className={styles.grid} style={{marginTop:16}}>
            {[
              ["01","ارتباط اینترنت","پایش دسترس‌پذیری لینک‌ها و قطعی اینترنت"],
              ["02","روتر و تجهیزات شبکه","کنترل دسترسی، وضعیت لینک‌ها و تغییرات IP"],
              ["03","سرورها و ماشین‌های مجازی","بررسی دسترس‌پذیری سرورها و سرویس‌های زیرساختی"],
              ["04","منابع و سلامت تجهیزات","پایش پردازنده، حافظه و فضای ذخیره‌سازی"]
            ].map(([id,title,description])=><article className={styles.card} key={id}>
              <span className={styles.number}>{id}</span><h3>{title}</h3><p>{description}</p><span className={styles.status}>در انتظار اتصال سرویس</span>
            </article>)}
          </div>
          <div className={styles.warning} style={{marginTop:16}}>
            <span className={styles.warningIcon}>i</span>
            <div><strong>آخرین رخدادها</strong><p>پس از اتصال سامانه مانیتورینگ، قطعی‌ها، تغییر وضعیت تجهیزات و هشدارها در همین بخش نمایش داده می‌شوند.</p></div>
          </div>
        </section>

        <footer className={styles.footer}><span>Central Management</span><span>fayyazadeh.ir</span></footer>
      </div>
    </main>
  );
}
