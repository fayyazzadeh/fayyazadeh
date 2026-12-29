import Link from "next/link";
import { requireManagementAdmin } from "@/lib/management-session";
import ManagementAccountMenu from "../account-menu";
import ManagementLogoutButton from "../logout-button";
import styles from "./dashboard.module.css";

export const dynamic = "force-dynamic";

const panels = [
  {
    href: "/management/organizations",
    number: "01",
    title: "سازمان‌ها و شرکت‌ها",
    description: "تعریف و مدیریت شرکت‌ها، شعب، اطلاعات پایه و محدوده خدمات هر سازمان.",
    icon: "⌂",
    tag: "مدیریت سازمانی",
  },
  {
    href: "/management/users",
    number: "02",
    title: "کاربران و دسترسی‌ها",
    description: "مدیریت حساب‌ها، نقش‌ها، سطح دسترسی و مجوزهای کاربران سامانه.",
    icon: "◎",
    tag: "کنترل دسترسی",
  },
  {
    href: "/management/monitoring",
    number: "03",
    title: "سرویس مانیتورینگ",
    description: "مدیریت زیرساخت پایش، تجهیزات، وضعیت سرویس‌ها و اعلان‌های رخداد.",
    icon: "⌁",
    tag: "زیرساخت و پایش",
  },
  {
    href: "/management/portal",
    number: "04",
    title: "پرتال مشتریان",
    description: "مدیریت دسترسی مشتریان، درخواست‌های پشتیبانی و اطلاعات قابل مشاهده.",
    icon: "▣",
    tag: "خدمات مشتریان",
  },
  {
    href: "/management/settings",
    number: "05",
    title: "تنظیمات مرکزی",
    description: "تنظیمات عمومی سامانه، سیاست‌های امنیتی و پیکربندی ماژول‌ها.",
    icon: "⚙",
    tag: "پیکربندی سامانه",
  },
  {
    href: "/management/excel",
    number: "07",
    title: "مدیریت فایل‌های Excel",
    description: "بارگذاری، مشاهده شیت‌ها و جست‌وجو در فایل‌های ITAM و Service Access.",
    icon: "▤",
    tag: "مشاهده و جست‌وجوی فایل",
  },
  {
    href: "/management/audit",
    number: "06",
    title: "گزارش فعالیت‌ها",
    description: "مشاهده سوابق ورود، تغییر رمز عبور و رویدادهای ثبت‌شده مدیریتی.",
    icon: "≋",
    tag: "سوابق و ممیزی",
  },
];

export default async function ManagementDashboardPage() {
  const admin = await requireManagementAdmin();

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
            <span className={styles.panelCount}>{panels.filter(panel => admin.isSuperAdmin || admin.permissions.includes(({organizations:"organizations",users:"users",monitoring:"monitoring",portal:"portal",settings:"settings",excel:"excel",audit:"audit"} as Record<string,string>)[panel.href.split("/").pop() ?? ""])).length.toLocaleString("fa-IR")} پنل قابل دسترس</span>
          </div>
          <div className={styles.grid}>
            {panels.filter(panel => admin.isSuperAdmin || admin.permissions.includes(panel.href.split("/").pop() === "organizations" ? "organizations" : panel.href.split("/").pop() === "users" ? "users" : panel.href.split("/").pop() === "monitoring" ? "monitoring" : panel.href.split("/").pop() === "portal" ? "portal" : panel.href.split("/").pop() === "settings" ? "settings" : panel.href.split("/").pop() === "excel" ? "excel" : "audit")).map((panel) => (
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
        </section>

        <footer className={styles.footer}>
          <span>FAYYAZADEH · CENTRAL MANAGEMENT</span>
          <span>دسترسی مدیریتی محدود و ثبت رویدادهای امنیتی</span>
        </footer>
      </div>
    </main>
  );
}
