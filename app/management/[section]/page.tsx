import Link from "next/link";
import { notFound } from "next/navigation";
import { requireManagementAdmin } from "@/lib/management-session";
import ManagementLogoutButton from "../logout-button";
import ManagementAccountMenu from "../account-menu";
import styles from "../dashboard/dashboard.module.css";

export const dynamic = "force-dynamic";

const sections: Record<string, { title: string; description: string; number: string }> = {
  organizations: { title: "مدیریت سازمان‌ها و شرکت‌ها", description: "در این پنل اطلاعات پایه شرکت‌ها، شعب و محدوده خدمات هر سازمان مدیریت خواهد شد.", number: "01" },
  users: { title: "مدیریت کاربران و دسترسی‌ها", description: "در این پنل حساب‌های کاربری، نقش‌ها و مجوزهای دسترسی مدیریت خواهند شد.", number: "02" },
  monitoring: { title: "مدیریت سرویس مانیتورینگ", description: "در این پنل زیرساخت پایش، تجهیزات، سرویس‌ها و اعلان‌های رخداد مدیریت خواهند شد.", number: "03" },
  portal: { title: "مدیریت پرتال مشتریان", description: "در این پنل دسترسی مشتریان، درخواست‌های پشتیبانی و اطلاعات قابل مشاهده مدیریت خواهند شد.", number: "04" },
  settings: { title: "تنظیمات مرکزی سامانه", description: "در این پنل تنظیمات عمومی، سیاست‌های امنیتی و پیکربندی ماژول‌ها قرار می‌گیرد.", number: "05" },
  audit: { title: "گزارش فعالیت‌ها و سوابق", description: "در این پنل سوابق ورود، تغییر رمز عبور و رویدادهای مدیریتی نمایش داده خواهند شد.", number: "06" },
};

export default async function ManagementSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = sections[section];
  if (!item) notFound();
  const admin = await requireManagementAdmin(section as "organizations" | "users" | "monitoring" | "portal" | "settings" | "audit");

  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.brand} href="/management/dashboard">
            <span className={styles.brandIcon}>IT</span>
            <span><b>مدیریت مرکزی</b><small>CENTRAL MANAGEMENT</small></span>
          </Link>
          <div className={styles.account}>
            <Link
              href="/management/dashboard"
              style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 14px", border: "1px solid rgba(0,217,232,.32)", borderRadius: 9, background: "rgba(0,217,232,.08)", color: "#8cecf0", textDecoration: "none", fontSize: ".76rem", whiteSpace: "nowrap" }}
            >
              <span aria-hidden="true">→</span>
              بازگشت به صفحه اصلی پنل
            </Link>
            <ManagementAccountMenu username={admin.username} />
            <ManagementLogoutButton />
          </div>
        </header>
        <section className={styles.welcome}>
          <div><span className={styles.eyebrow}>MANAGEMENT MODULE / {item.number}</span><h1>{item.title}</h1><p>{item.description}</p></div>
          <div className={styles.secureBadge}><span>✓</span> نشست امن و احراز هویت‌شده</div>
        </section>
        <section className={styles.panel} style={{ maxWidth: 760, minHeight: 190 }}>
          <span className={styles.panelTag}>MODULE INITIALIZATION</span>
          <h3>پنل با موفقیت ایجاد شد</h3>
          <p>ساختار دسترسی و مسیر اختصاصی این بخش آماده است. امکانات عملیاتی و اتصال اطلاعات این ماژول در مرحله توسعه مربوط به آن اضافه می‌شود.</p>
          <Link className={styles.panelAction} href="/management/dashboard">بازگشت به داشبورد <b>←</b></Link>
        </section>
        <footer className={styles.footer}><span>FAYYAZADEH · CENTRAL MANAGEMENT</span><span>کاربر فعال: {admin.username}</span></footer>
      </div>
    </main>
  );
}
