import type { Metadata } from "next";
import Link from "next/link";
import styles from "./it-center.module.css";

export const metadata: Metadata = {
  title: "مرکز خدمات و مستندات IT | رامین فیاض‌زاده",
  description:
    "دسترسی یکپارچه به ابزارهای مدیریت دارایی، دانش‌نامه فنی و چک‌لیست‌های اجرایی فناوری اطلاعات.",
  alternates: { canonical: "/it-center" },
};

const services = [
  {
    number: "01",
    eyebrow: "IT ASSET MANAGEMENT",
    title: "مدیریت دارایی‌های IT",
    description:
      "ثبت شناسنامه سیستم‌های کامپیوتری، تجهیزات و چاپگرها و تهیه گزارش‌های قابل چاپ.",
    href: "/asset-management",
    action: "ورود به مدیریت دارایی",
  },
  {
    number: "02",
    eyebrow: "KNOWLEDGE BASE",
    title: "دانش‌نامه فنی",
    description:
      "مقالات و راهنماهای شبکه، سرور، زیرساخت، سیستم‌عامل‌ها و عیب‌یابی IT.",
    href: "/wiki",
    action: "مشاهده دانش‌نامه",
  },
  {
    number: "03",
    eyebrow: "IT CHECKLISTS",
    title: "چک‌لیست‌های اجرایی",
    description:
      "راهنماهای مرحله‌به‌مرحله برای نصب، آماده‌سازی، پشتیبانی و تحویل تجهیزات.",
    href: "/wiki/checklists",
    action: "مشاهده چک‌لیست‌ها",
  },
];

export default function ITCenterPage() {
  return (
    <main className={styles.shell}>
      <div className={styles.container}>
        <header className={styles.header}>
          <Link className={styles.brand} href="/">RF<span>.</span></Link>
          <Link className={styles.back} href="/">بازگشت به سایت اصلی</Link>
        </header>

        <section className={styles.hero}>
          <div className={styles.kicker}>IT SERVICES & DOCUMENTATION</div>
          <h1>مرکز خدمات و مستندات IT</h1>
          <p>
            درگاه یکپارچه ابزارها، خدمات و مستندات فناوری اطلاعات؛
            هر بخش مستقل است و از این صفحه می‌توانید وارد سرویس موردنظر شوید.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="services-title">
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.sectionKicker}>AVAILABLE SERVICES</span>
              <h2 id="services-title">خدمات و ابزارهای در دسترس</h2>
            </div>
            <span className={styles.count}>03 MODULES</span>
          </div>

          <div className={styles.grid}>
            {services.map((service) => (
              <Link className={styles.card} href={service.href} key={service.number}>
                <div className={styles.cardTop}>
                  <span className={styles.number}>{service.number}</span>
                  <span className={styles.arrow} aria-hidden="true">↗</span>
                </div>
                <span className={styles.eyebrow}>{service.eyebrow}</span>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                <span className={styles.action}>{service.action} ←</span>
              </Link>
            ))}
          </div>
        </section>

        <footer className={styles.footer}>
          <span>مرکز خدمات و مستندات IT</span>
          <span>رامین فیاض‌زاده · Network & Infrastructure</span>
        </footer>
      </div>
    </main>
  );
}
