import type { Metadata } from "next";
import OfficeComputerChecklist from "../../../it-checklists/office-computer-checklist";
import "../../wiki.css";

export const metadata: Metadata = {
  title: "چک‌لیست نصب و آماده‌سازی کامپیوتر اداری | دانش‌نامه فنی",
  description: "این صفحه همان فرم اصلی چک‌لیست IT است و محتوای خود را از مسیر اصلی /it-checklists دریافت می‌کند.",
  alternates: { canonical: "/it-checklists" },
  openGraph: {
    type: "article",
    url: "https://fayyazzadeh.ir/it-checklists",
    title: "چک‌لیست نصب و آماده‌سازی کامپیوتر اداری",
    description: "فرم اصلی و قابل ذخیره آماده‌سازی و تحویل سیستم‌های اداری.",
    locale: "fa_IR",
  },
};

export default function OfficeComputerSetupPage() {
  return <OfficeComputerChecklist />;
}
