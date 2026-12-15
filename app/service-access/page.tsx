import type { Metadata } from "next";
import ServiceAccessClient from "./service-access-client";
export const metadata: Metadata = { title: "مدیریت سرویس‌ها و دسترسی‌ها | ITAM", description: "ثبت سرویس‌ها و حساب‌های کاربری سازمان در هشت دسته‌بندی.", robots: { index: false, follow: false } };
export default function ServiceAccessPage() { return <ServiceAccessClient />; }
