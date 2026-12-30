import Link from "next/link";
import { requireManagementAdmin, type ManagementModuleKey } from "@/lib/management-session";
import ManagementAccountMenu from "../account-menu";
import ManagementLogoutButton from "../logout-button";
import styles from "./dashboard.module.css";

export const dynamic = "force-dynamic";

const panels: Array<{ href: string; permission: ManagementModuleKey; number: string; title: string; description: string; icon: string; tag: string }> = [
  {
    href: "/management/organizations",
    permission: "organizations",
    number: "01",
    title: "سازمان‌ها و شرکت‌ها",
    description: "تعریف و مدیریت شرکت‌ها، شعب، اطلاعات پایه و محدوده خدمات هر سازمان.",
    icon: "⌂",
    tag: "مدیریت سازمانی",
  },
  {
    href: "/management/users",
    permission: "users",
    number: "02",
    title: "کاربران و دسترسی‌ها",
    description: "مدیریت حساب‌ها، نقش‌ها، سطح دسترسی و مجوزهای کاربران سامانه.",
    icon: "◎",
    tag: "کنترل دسترسی",
  },
  {
    href: "/management/monitoring",
    permission: "monitoring",
    number: "03",
    title: "سرویس مانیتورینگ",
    description: "مدیریت زیرساخت پایش، تجهیزات، وضعیت سرویس‌ها و اعلان‌های رخداد.",
    icon: "⌁",
    tag: "زیرساخت و پایش",
  },
  {
    href: "/management/portal",
    permission: "portal",
    number: "04",
    title: "پرتال مشتریان",
    description: "مدیریت دسترسی مشتریان، درخواست‌های پشتیبانی و اطلاعات قابل مشاهده.",
    icon: "▣",
    tag: "خدمات مشتریان",
  },
  {
    href: "/management/settings",
    permission: "settings",
    number: "05",
    title: "تنظیمات مرکزی",
    description: "تنظیمات عمومی سامانه، سیاست‌های امنیتی و پیکربندی ماژول‌ها.",
    icon: "⚙",
    tag: "پیکربندی سامانه",
  },
  {
    href: "/management/excel",
    permission: "excel",
    number: "07",
    title: "مدیریت فایل‌های Excel",
    description: "بارگذاری، مشاهده شیت‌ها و جست‌وجو در فایل‌های ITAM و Service Access.",
    icon: "▤",
    tag: "مشاهده و جست‌وجوی فایل",
  },
  {
    href: "/management/audit",
    permission: "audit",
    number: "06",
    title: "گزارش فعالیت‌ها",
    description: "مشاهده سوابق ورود، تغییر رمز عبور و رویدادهای ثبت‌شده مدیریتی.",
    icon: "≋",
    tag: "سوابق و ممیزی",
  },
];

export default async function ManagementDashboardPage() {
  const admin = await requireManagementAdmin();
  const visiblePanels = panels.filter(panel => admin.isSuperAdmin || admin.permissions.includes(panel.permission));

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
          <div>
            <span className={styles.eyebrow}>CENTRAL CONTROL CENTER / OVERVIEW</span>
            <h1>داشبورد <em>مدیریت مرکزی</em></h1>
            <p>از این بخش می‌توانید پنل‌های مدیریتی سازمان‌ها و خدمات فناوری اطلاعات را کنترل کنید.</p>
          </div>
          <div className={styles.secureBadge}><span>✓</span> نشست امن و احراز هویت‌شده</div>
        </section>

        <section className={styles.panelSection} aria-labelledby="panels-title">
          <div className={styles.sectionHeading}>
            <div><span className={styles.sectionEyebrow}>MANAGEMENT MODULES</span><h2 id="panels-title">پنل‌های مدیریتی</h2></div>
            <span className={styles.panelCount}>{visiblePanels.length.toLocaleString("fa-IR")} پنل قابل دسترس</span>
          </div>
          {visiblePanels.length === 0 ? (
            <p style={{ padding: "20px 22px", border: "1px solid rgba(139,234,240,.14)", borderRadius: 12, color: "#9bb4b8", fontSize: ".82rem", lineHeight: 2 }}>
              در حال حاضر هیچ بخشی برای این حساب فعال نشده است. برای دریافت دسترسی با مدیر سامانه تماس بگیرید.
            </p>
          ) : (
            <div className={styles.grid}>
              {visiblePanels.map((panel) => (
                <Link className={styles.panel} href={panel.href} key={panel.href}>
                  <div className={styles.panelTop}>
                    <span className={styles.panelIcon}>{panel.icon}</span>
                    <span className={styles.panelNumber}>{panel.number}</span>
                  </div>
                  <span className={styles.panelTag}>{panel.tag}</span>
                  <h3>{panel.title}</h3>
                  <p>{panel.description}</p>
                  <span className={styles.panelAction}>ورود به پنل <b>←</b></span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <footer className={styles.footer}>
          <span>FAYYAZADEH · CENTRAL MANAGEMENT</span>
          <span>دسترسی مدیریتی محدود و ثبت رویدادهای امنیتی</span>
        </footer>
      </div>
    </main>
  );
}
