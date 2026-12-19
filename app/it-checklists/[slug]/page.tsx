import type { Metadata } from "next";
import ChecklistForm from "../checklist-form";
import "../..//wiki/wiki.css";

const titles: Record<string,string> = {
  "office-computer": "چک‌لیست نصب و آماده‌سازی کامپیوتر اداری",
  network: "چک‌لیست شبکه",
  server: "چک‌لیست سرور",
  "publish-services": "چک‌لیست سرویس‌های Publish",
};

export function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return params.then(({slug}) => ({ title: (titles[slug] || "چک‌لیست فنی IT") + " | رامین فیاض‌زاده" }));
}

export default async function ChecklistDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!titles[slug]) return <main dir="rtl" style={{padding:40}}>این فرم پیدا نشد.</main>;
  return <ChecklistForm slug={slug} />;
}
