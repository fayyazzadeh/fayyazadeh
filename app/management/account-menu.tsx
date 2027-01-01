"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./account-menu.module.css";

export default function ManagementAccountMenu({ username }: { username: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={styles.root}>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <span className={styles.avatar}>{username.slice(0, 1).toUpperCase()}</span>
        <span className={styles.identity}>
          <b>{username}</b>
          <small>مدیر کل سامانه</small>
        </span>
        <span className={styles.chevron} aria-hidden="true">{open ? "⌃" : "⌄"}</span>
      </button>
      {open && (
        <>
          <button className={styles.backdrop} aria-label="بستن منوی حساب" onClick={() => setOpen(false)} />
          <nav className={styles.menu} role="menu" aria-label="منوی حساب کاربری">
            <div className={styles.menuHeader}>
              <b>حساب کاربری</b>
              <small>وضعیت: فعال · سطح دسترسی: مدیر کل</small>
            </div>
            <Link role="menuitem" href="/management/account?view=profile" onClick={() => setOpen(false)}>
              <span>◉</span><span><b>پروفایل</b><small>اطلاعات حساب کاربری</small></span>
            </Link>
            <Link role="menuitem" href="/management/account?view=permissions" onClick={() => setOpen(false)}>
              <span>▤</span><span><b>دسترسی‌ها</b><small>نقش و مجوزهای حساب</small></span>
            </Link>
            <Link role="menuitem" href="/management/account?view=password" onClick={() => setOpen(false)}>
              <span>⌑</span><span><b>تغییر پسورد</b><small>به‌روزرسانی رمز عبور</small></span>
            </Link>
            <Link role="menuitem" href="/management/users" onClick={() => setOpen(false)}>
              <span>◎</span><span><b>اعضا</b><small>مدیریت کاربران سامانه</small></span>
            </Link>
          </nav>
        </>
      )}
    </div>
  );
}
