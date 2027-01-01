import Link from "next/link";
import { requireManagementAdmin } from "@/lib/management-session";
import ManagementAccountMenu from "../account-menu";
import ManagementLogoutButton from "../logout-button";
import UsersClient from "./users-client";
import styles from "../dashboard/dashboard.module.css";

export const dynamic = "force-dynamic";

export default async function ManagementUsersPage() {
  const admin = await requireManagementAdmin("users");
  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.brand} href="/management/dashboard">
            <span className={styles.brandIcon}>IT</span>
            <span><b>مدیریت مرکزی</b><small>CENTRAL MANAGEMENT</small></span>
          </Link>
          <div className={styles.account}>
            <ManagementAccountMenu username={admin.username} />
            <ManagementLogoutButton />
          </div>
        </header>
        <section className={styles.welcome}>
          <div><span className={styles.eyebrow}>MANAGEMENT MODULE / 02</span><h1>مدیریت اعضا و کاربران</h1><p>مشاهده اعضا و مدیریت دسترسی‌ها؛ عملیات مدیریتی حساب‌ها مختص مدیر کل است.</p></div>
          <div className={styles.secureBadge}><span>✓</span> نشست امن و احراز هویت‌شده</div>
        </section>
        <UsersClient />
        <footer className={styles.footer}><span>FAYYAZADEH · CENTRAL MANAGEMENT</span><span>کاربر فعال: {admin.username}</span></footer>
      </div>
    </main>
  );
}
