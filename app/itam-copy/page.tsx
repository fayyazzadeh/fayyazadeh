import type { Metadata } from "next";
import AssetManagementCopyClient from "./itam-copy-client";

export const metadata: Metadata = {
  title: "مدیریت دارایی‌های IT – نسخه مستقل | رامین فیاض‌زاده",
  description: "نسخه مستقل سامانه مدیریت دارایی‌های IT برای توسعه یک سرویس جداگانه.",
  robots: { index: false, follow: false },
};

export default function ItamCopyPage() {
  return <AssetManagementCopyClient />;
}
