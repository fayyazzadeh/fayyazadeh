import type { Metadata } from "next";
import ITChecklistsHub from "./checklists-hub";
import styles from "./it-checklists-hub.module.css";

export const metadata: Metadata = {
  title: "فرم‌های فنی IT | رامین فیاض‌زاده",
  description: "مرکز چک‌لیست‌های اجرایی نصب کامپیوتر، شبکه، سرور و سرویس‌های Publish.",
  alternates: { canonical: "/it-checklists" },
};

export default function ITChecklistsPage() {
  return <ITChecklistsHub styles={styles} />;
}
