import type { Metadata } from "next";
import Link from "next/link";
import styles from "./asset-management-hub.module.css";

export const metadata: Metadata = {
  title: "خدمات و مستندات IT | رامین فیاض‌زاده",
  description: "مرکز ابزارها، خدمات و مستندات فناوری اطلاعات، شبکه و زیرساخت.",
  alternates: { canonical: "/asset-management" },
  openGraph: {
    type: "website",
    url: "https://fayyazadeh.ir/asset-management",
    title: "خدمات و مستندات IT | رامین فیاض‌زاده",
    description: "مرکز ابزارها، خدمات و مستندات فناوری اطلاعات، شبکه و زیرساخت.",
    locale: "fa_IR",
  },
};

export default function ITServicesPage() {
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.back} href="/">← بازگشت به سایت اصلی</Link>
          <span className={styles.eyebrow}>IT SERVICES / TOOLS / DOCUMENTATION</span>
          <h1>مرکز خدمات و مستندات <span>IT</span></h1>
          <p>ابزارها، سامانه‌ها و مستندات کاربردی برای مدیریت، نگهداری و پشتیبانی زیرساخت فناوری اطلاعات.</p>
        </header>
        <section className={styles.section} aria-labelledby="tools-title">
          <div className={styles.sectionHead}>
            <div><span className={styles.kicker}>TOOLS & SYSTEMS</span><h2 id="tools-title">ابزارها و سامانه‌ها</h2></div>
            <span className={styles.count}>۵ بخش</span>
          </div>
          <div className={styles.cards}>
            <Link className={styles.featured} href="/itam">
              <div className={styles.number}>01</div>
              <div className={styles.cardBody}>
                <span className={styles.status}>قابل استفاده</span>
                <h3>مدیریت دارایی‌های IT</h3>
                <p>ثبت شناسنامه سخت‌افزاری کامپیوترها، مدیریت اطلاعات پرینتر و اسکنر، تهیه برگه‌های قابل چاپ و پشتیبان‌گیری از اطلاعات.</p>
                <span className={styles.action}>ورود به سامانه <b aria-hidden="true">←</b></span>
              </div>
              <div className={styles.icon} aria-hidden="true">▦</div>
            </Link>
            <Link className={styles.featured} href="/contracts">
              <div className={styles.number}>02</div>
              <div className={styles.cardBody}>
                <span className={styles.status}>در حال آماده‌سازی</span>
                <h3>نمونه قراردادها</h3>
                <p>دسترسی به نمونه قراردادهای خدمات IT، پشتیبانی شبکه و توافق‌نامه‌های فنی؛ همراه با فایل‌های قابل دریافت.</p>
                <span className={styles.action}>مشاهده نمونه قراردادها <b aria-hidden="true">←</b></span>
              </div>
              <div className={styles.icon} aria-hidden="true">▤</div>
            </Link>
            <Link className={styles.featured} href="/it-checklists">
              <div className={styles.number}>03</div>
              <div className={styles.cardBody}>
                <span className={styles.status}>در حال آماده‌سازی</span>
                <h3>چک‌لیست‌های IT</h3>
                <p>چک‌لیست‌های اجرایی برای تحویل تجهیزات، نصب و راه‌اندازی سیستم‌ها، نگهداری شبکه و کنترل‌های دوره‌ای IT.</p>
                <span className={styles.action}>مشاهده چک‌لیست‌ها <b aria-hidden="true">←</b></span>
              </div>
              <div className={styles.icon} aria-hidden="true">☷</div>
            </Link>
            <Link className={styles.featured} href="/service-access">
              <div className={styles.number}>04</div>
              <div className={styles.cardBody}>
                <span className={styles.status}>ابزار جدید</span>
                <h3>مدیریت سرویس‌ها و دسترسی‌ها</h3>
                <p>ثبت سرویس‌ها و پنل‌ها، مدیریت چند حساب کاربری برای هر سرویس، توضیحات مستقل و خروجی Excel با تمام شیت‌ها؛ همراه با پشتیبان JSON رمزگذاری‌شده.</p>
                <span className={styles.action}>ورود به فرم‌ها <b aria-hidden="true">←</b></span>
              </div>
              <div className={styles.icon} aria-hidden="true">🔐</div>
            </Link>
            <Link className={styles.featured} href="/itam-copy">
              <div className={styles.number}>05</div>
              <div className={styles.cardBody}>
                <span className={styles.status}>نسخه مستقل</span>
                <h3>مدیریت دارایی‌های IT – نسخه دوم</h3>
                <p>نسخه مستقل از سامانه مدیریت دارایی‌های IT برای راه‌اندازی و توسعه یک سرویس جداگانه، بدون تداخل با اطلاعات و نشست سامانه اصلی.</p>
                <span className={styles.action}>ورود به نسخه مستقل <b aria-hidden="true">←</b></span>
              </div>
              <div className={styles.icon} aria-hidden="true">▦</div>
            </Link>
          </div>
        </section>
        <section className={styles.bottom}>
          <div><span className={styles.kicker}>KNOWLEDGE BASE</span><h2>دانش‌نامه فنی</h2>
            <p>برای مطالعه راهنماها و مطالب فنی شبکه، سرور، سیستم‌عامل و عیب‌یابی IT به ویکی سایت مراجعه کن.</p></div>
          <Link href="/wiki" className={styles.wikiLink}>ورود به ویکی <span aria-hidden="true">←</span></Link>
        </section>
        <footer className={styles.footer}><span>IT Services & Documentation</span><span>fayyazadeh.ir</span></footer>
      </div>
    </main>
  );
}
