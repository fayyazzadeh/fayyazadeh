import Link from "next/link";
import { notFound } from "next/navigation";
import { requireManagementAdmin } from "@/lib/management-session";
import AccountPasswordForm from "./password-form";
import styles from "./account.module.css";

export const dynamic = "force-dynamic";

const views = {
  profile: { title: "پروفایل حساب کاربری", description: "اطلاعات حسابی که در حال حاضر با آن وارد مدیریت مرکزی شده‌اید." },
  permissions: { title: "دسترسی‌ها و مجوزها", description: "سطح دسترسی فعلی و محدوده اختیارات حساب کاربری." },
  password: { title: "تغییر پسورد", description: "برای تغییر رمز عبور، رمز فعلی را وارد و سپس رمز جدید را ثبت کنید." },
} as const;

export default async function ManagementAccountPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const admin = await requireManagementAdmin();
  const { view = "profile" } = await searchParams;
  if (!(view in views)) notFound();
  const selected = views[view as keyof typeof views];

  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <header className={styles.top}>
          <Link className={styles.brand} href="/management/dashboard">مدیریت مرکزی · حساب کاربری</Link>
          <Link className={styles.back} href="/management/dashboard">بازگشت به داشبورد ←</Link>
        </header>
        <section className={styles.card}>
          <span className={styles.eyebrow}>ACCOUNT CENTER / {view.toUpperCase()}</span>
          <h1>{selected.title}</h1>
          <p className={styles.description}>{selected.description}</p>
          {view === "profile" && (
            <div className={styles.details}>
              <div className={styles.detail}><small>نام کاربری</small><b>{admin.username}</b></div>
              <div className={styles.detail}><small>نقش حساب</small><b>مدیر کل سامانه</b></div>
              <div className={styles.detail}><small>وضعیت حساب</small><b>فعال</b></div>
              <div className={styles.detail}><small>نوع احراز هویت</small><b>نام کاربری و رمز عبور</b></div>
            </div>
          )}
          {view === "permissions" && (
            <ul className={styles.list}>
              <li>مدیریت کامل سازمان‌ها و شرکت‌ها</li>
              <li>مدیریت کاربران و سطح دسترسی آن‌ها</li>
              <li>دسترسی به ITAM و Service Access</li>
              <li>مدیریت سرویس مانیتورینگ و پرتال مشتریان</li>
              <li>مشاهده گزارش فعالیت‌ها و تنظیمات مرکزی</li>
              <li>هر دو حساب hd و pwmgmt دارای سطح دسترسی مدیر کل یکسان هستند.</li>
            </ul>
          )}
          {view === "password" && <AccountPasswordForm />}
        </section>
        <footer className={styles.footer}>FAYYAZADEH · CENTRAL MANAGEMENT · حساب فعال: {admin.username}</footer>
      </div>
    </main>
  );
}
