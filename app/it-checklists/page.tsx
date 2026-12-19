import type { Metadata } from "next";
import OfficeComputerChecklist from "./office-computer-checklist";
import "../wiki/wiki.css";

export const metadata: Metadata = {
  title: "چک‌لیست نصب و آماده‌سازی کامپیوتر اداری | رامین فیاض‌زاده",
  description: "فرم اصلی و قابل ذخیره چک‌لیست آماده‌سازی کامپیوتر اداری؛ شامل سخت‌افزار، ویندوز، درایورها، نرم‌افزار، شبکه، امنیت و تحویل.",
  alternates: { canonical: "/it-checklists" },
  openGraph: {
    type: "website",
    url: "https://fayyazzadeh.ir/it-checklists",
    title: "چک‌لیست نصب و آماده‌سازی کامپیوتر اداری",
    description: "فرم اصلی چک‌لیست آماده‌سازی و تحویل سیستم‌های اداری.",
    locale: "fa_IR",
  },
};

export default function ITChecklistsPage() {
  return <OfficeComputerChecklist />;
}
