import Link from "next/link";
import { requireManagementAdmin } from "@/lib/management-session";
import ManagementAccountMenu from "../account-menu";
import ManagementLogoutButton from "../logout-button";
import SecurityClient from "./security-client";
import styles from "../dashboard/dashboard.module.css";
export const dynamic = "force-dynamic";
export default async function ManagementSecurityPage(){const admin=await requireManagementAdmin("settings", true);if(!["hd","pwmgmt"].includes(admin.username.toLowerCase()))return <main className={styles.page} dir="rtl"><div className={styles.shell}><h1>دسترسی غیرمجاز</h1><Link href="/management/dashboard">بازگشت به داشبورد</Link></div></main>;return <main className={styles.page} dir="rtl"><div className={styles.shell}><header className={styles.header}><Link className={styles.brand} href="/management/dashboard"><span className={styles.brandIcon}>IT</span><span><b>مدیریت مرکزی</b><small>CENTRAL MANAGEMENT</small></span></Link><div className={styles.account}><ManagementAccountMenu username={admin.username}/><ManagementLogoutButton/></div></header><section className={styles.welcome}><div><span className={styles.eyebrow}>SECURITY / LOGIN PROTECTION</span><h1>امنیت ورود</h1><p>مدیریت IPهای مسدودشده به‌دلیل تلاش‌های ناموفق ورود.</p></div><div className={styles.secureBadge}><span>✓</span> دسترسی مدیر کل</div></section><SecurityClient/><footer className={styles.footer}><span>FAYYAZADEH · CENTRAL MANAGEMENT</span><span>مدیر فعال: {admin.username}</span></footer></div></main>}
