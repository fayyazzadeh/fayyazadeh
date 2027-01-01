import type { Metadata } from "next";
import Link from "next/link";
import styles from "./portal.module.css";

export const metadata: Metadata = {
  title: "پرتال مشتریان | رامین فیاض‌زاده",
  description: "درگاه اختصاصی مشتریان برای پیگیری خدمات و درخواست‌های پشتیبانی فناوری اطلاعات.",
  alternates: { canonical: "/portal" },
};

const areas = [
  { icon: "01", title: "درخواست‌های پشتیبانی", text: "ثبت درخواست جدید و پیگیری روند رسیدگی به تیکت‌ها." },
  { icon: "02", title: "دارایی‌های فناوری اطلاعات", text: "مشاهده فهرست تجهیزات و شناسنامه دارایی‌های ثبت‌شده سازمان." },
  { icon: "03", title: "سرویس‌ها و دسترسی‌ها", text: "مشاهده سرویس‌های تحت پشتیبانی و وضعیت دسترسی‌های سازمان." },
  { icon: "04", title: "گزارش‌ها و مستندات", text: "دسترسی به گزارش خدمات، مستندات فنی و سوابق پشتیبانی." },
];

export default function CustomerPortalPage() {
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <Link className={styles.back} href="/">← بازگشت به سایت اصلی</Link>
        <header className={styles.header}>
          <span className={styles.eyebrow}>CUSTOMER PORTAL / CLIENT SERVICES</span>
          <h1>پرتال <span>مشتریان</span></h1>
          <p>درگاه یکپارچه ارتباط با واحد فناوری اطلاعات؛ برای ثبت درخواست، پیگیری خدمات و دسترسی به اطلاعات اختصاصی هر سازمان.</p>
        </header>

        <section className={styles.intro}>
          <div>
            <span className={styles.kicker}>CLIENT WORKSPACE</span>
            <h2>همه خدمات IT، در یک پنل اختصاصی</h2>
            <p>هر سازمان پس از دریافت حساب کاربری، فقط به اطلاعات، تجهیزات، درخواست‌ها و گزارش‌های مربوط به خود دسترسی خواهد داشت.</p>
            <div className={styles.note}><span className={styles.noteDot} /> راه‌اندازی مرحله‌ای — اتصال حساب‌های مشتریان در مرحله بعد انجام می‌شود.</div>
          </div>
          <div className={styles.accessCard}>
            <div className={styles.accessIcon}>⌑</div>
            <span className={styles.kicker}>SECURE CLIENT ACCESS</span>
            <h3>ورود به فضای اختصاصی سازمان</h3>
            <p>ورود امن پس از فعال‌سازی سامانه احراز هویت در دسترس قرار می‌گیرد.</p>
            <span className={styles.pending}>سامانه ورود هنوز فعال نشده است</span>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <div><span className={styles.kicker}>PORTAL MODULES</span><h2>امکانات پرتال</h2></div>
            <span className={styles.count}>۴ ماژول اصلی</span>
          </div>
          <div className={styles.grid}>
            {areas.map((item) => <article className={styles.card} key={item.icon}>
              <span className={styles.number}>{item.icon}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>)}
          </div>
        </section>

        <footer className={styles.footer}><span>Customer Portal</span><span>fayyazadeh.ir</span></footer>
      </div>
    </main>
  );
}
