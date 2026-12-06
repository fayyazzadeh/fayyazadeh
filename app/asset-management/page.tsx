import type { Metadata } from "next";
import AssetManagementClient from "./asset-management-client";

export const metadata: Metadata = {
  title: "مدیریت دارایی‌های IT | رامین فیاض‌زاده",
  description: "ثبت شناسنامه سخت‌افزاری سیستم‌های کامپیوتری و چاپ برگه‌های Asset Management.",
  robots: { index: false, follow: false },
};

export default function AssetManagementPage() {
  return <AssetManagementClient />;
}
