import Link from "next/link";
import { requireManagementAdmin } from "@/lib/management-session";
import ManagementLogoutButton from "../logout-button";
import ExcelPreviewClient from "./excel-preview-client";
import styles from "../dashboard/dashboard.module.css";

export const dynamic = "force-dynamic";

export default async function ManagementExcelPage() {
  const admin = await requireManagementAdmin("excel");
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.brand} href="/management/dashboard">
            <span className={styles.brandIcon}>IT</span>
            <span><b>مدیریت مرکزی</b><small>CENTRAL MANAGEMENT</small></span>
          </Link>
          <div className={styles.account}>
            <Link href="/management/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 14px", border: "1px solid rgba(0,217,232,.32)", borderRadius: 9, background: "rgba(0,217,232,.08)", color: "#8cecf0", textDecoration: "none", fontSize: ".76rem", whiteSpace: "nowrap" }}>← بازگشت به داشبورد</Link>
            <div className={styles.accountInfo}><span className={styles.onlineDot} /><span><b>{admin.username}</b><small>مدیر ارشد سامانه</small></span></div>
            <ManagementLogoutButton />
          </div>
        </header>
        <section className={styles.welcome}>
          <div><span className={styles.eyebrow}>MANAGEMENT MODULE / EXCEL</span><h1>مدیریت فایل‌های <em>Excel</em></h1><p>مشاهده ساختار و محتوای فایل‌های ITAM و Service Access همراه با جست‌وجو در شیت‌ها.</p></div>
          <div className={styles.secureBadge}><span>✓</span> نشست امن و احراز هویت‌شده</div>
        </section>
        <ExcelPreviewClient />
        <footer className={styles.footer}><span>FAYYAZADEH · CENTRAL MANAGEMENT</span><span>فایل‌ها فقط در مرورگر پردازش می‌شوند</span></footer>
      </div>
    </main>
  );
}
