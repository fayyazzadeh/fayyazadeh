import type { Metadata } from "next";
import Link from "next/link";
import styles from "../asset-management/asset-management-hub.module.css";

export const metadata: Metadata = {
  title: "چک‌لیست‌های IT | رامین فیاض‌زاده",
  description: "چک‌لیست‌های اجرایی نصب، تحویل تجهیزات، نگهداری شبکه و عملیات فناوری اطلاعات.",
  robots: { index: false, follow: false },
};

export default function ComingSoonPage() {
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.back} href="/asset-management">← بازگشت به خدمات و مستندات IT</Link>
          <span className={styles.eyebrow}>IT CHECKLISTS</span>
          <h1>چک‌لیست‌های IT</h1>
          <p>چک‌لیست‌های اجرایی نصب، تحویل تجهیزات، نگهداری شبکه و عملیات فناوری اطلاعات.</p>
        </header>
        <section className={styles.bottom}>
          <div>
            <span className={styles.kicker}>COMING SOON</span>
            <h2>این بخش در حال آماده‌سازی است</h2>
            <p>ساختار این بخش ایجاد شده است. محتوا و فایل‌های مربوط پس از بازبینی در همین صفحه قرار می‌گیرند.</p>
          </div>
          <Link href="/asset-management" className={styles.wikiLink}>بازگشت به مرکز خدمات <span aria-hidden="true">←</span></Link>
        </section>
        <footer className={styles.footer}><span>IT Services & Documentation</span><span>fayyazadeh.ir</span></footer>
      </div>
    </main>
  );
}
