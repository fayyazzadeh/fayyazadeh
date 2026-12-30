import Link from "next/link";
import { requireManagementAdmin } from "@/lib/management-session";
import ManagementLogoutButton from "../logout-button";
import OrganizationsClient from "./organizations-client";
import styles from "../dashboard/dashboard.module.css";

export const dynamic = "force-dynamic";

export default async function OrganizationsPage() {
  const admin = await requireManagementAdmin("organizations");
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.brand} href="/management/dashboard">
            <span className={styles.brandIcon}>IT</span>
            <span><b>مدیریت مرکزی</b><small>CENTRAL MANAGEMENT</small></span>
          </Link>
          <div className={styles.account}>
            <Link href="/management/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 14px", border: "1px solid rgba(0,217,232,.32)", borderRadius: 9, background: "rgba(0,217,232,.08)", color: "#8cecf0", textDecoration: "none", fontSize: ".76rem", whiteSpace: "nowrap" }}>
              <span aria-hidden="true">→</span> بازگشت به صفحه اصلی پنل
            </Link>
            <div className={styles.accountInfo}><span className={styles.onlineDot} /><span><b>{admin.username}</b><small>مدیر ارشد سامانه</small></span></div>
            <ManagementLogoutButton />
          </div>
        </header>
        <section className={styles.welcome}>
          <div>
            <span className={styles.eyebrow}>ORGANIZATIONS / ITAM / SERVICE ACCESS</span>
            <h1>مدیریت <em>شرکت‌ها و اطلاعات فناوری اطلاعات</em></h1>
            <p>اطلاعات هر شرکت به‌صورت مستقل ذخیره می‌شود؛ تجهیزات، پرینترها، شیت‌ها، سرویس‌ها و حساب‌های دسترسی از همین بخش مدیریت می‌شوند.</p>
          </div>
          <div className={styles.secureBadge}><span>✓</span> نشست امن و احراز هویت‌شده</div>
        </section>
        <OrganizationsClient />
        <footer className={styles.footer}><span>FAYYAZADEH · CENTRAL MANAGEMENT</span><span>کاربر فعال: {admin.username}</span></footer>
      </div>
    </main>
  );
}
