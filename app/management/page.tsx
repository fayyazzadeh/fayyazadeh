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
              <span className={styles.status}>در انتظار پیاده‌سازی</span>
            </article>)}
          </div>
        </section>

        <footer className={styles.footer}><span>Central Management</span><span>fayyazadeh.ir</span></footer>
      </div>
    </main>
  );
}
