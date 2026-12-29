"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import Link from "next/link";
import styles from "./management.module.css";

export default function ManagementPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <Link className={styles.back} href="/">← بازگشت به سایت اصلی</Link>
        <section className={styles.loginLayout}>
          <div className={styles.intro}>
            <span className={styles.eyebrow}>CENTRAL IT / SECURE ACCESS</span>
            <div className={styles.brandMark} aria-hidden="true">
              <span className={styles.brandCore}>IT</span>
              <i /><i /><i /><i />
            </div>
            <h1>مدیریت <span>مرکزی</span></h1>
            <p>دسترسی متمرکز و کنترل‌شده به اطلاعات سازمان‌ها، دارایی‌های فناوری اطلاعات، سرویس‌ها و سامانه مانیتورینگ.</p>
            <div className={styles.securityPoints}>
              <div><b>01</b><span>دسترسی فقط برای کاربران مجاز</span></div>
              <div><b>02</b><span>تفکیک اطلاعات هر سازمان</span></div>
              <div><b>03</b><span>ثبت و کنترل فعالیت‌های کاربران</span></div>
            </div>
          </div>

          <div className={styles.loginCard}>
            <div className={styles.cardIcon} aria-hidden="true">⌑</div>
            <span className={styles.kicker}>AUTHORIZED PERSONNEL ONLY</span>
            <h2>ورود به سامانه</h2>
            <p className={styles.loginDescription}>برای ادامه، نام کاربری و رمز عبور سازمانی خود را وارد کنید.</p>
            <form className={styles.form} onSubmit={handleSubmit}>
              <label htmlFor="management-username">نام کاربری</label>
              <input
                id="management-username"
                name="username"
                type="text"
                autoComplete="username"
                placeholder="نام کاربری را وارد کنید"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
              <label htmlFor="management-password">رمز عبور</label>
              <div className={styles.passwordWrap}>
                <input
                  id="management-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="رمز عبور را وارد کنید"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button type="button" className={styles.showPassword} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? "پنهان" : "نمایش"}
                </button>
              </div>
              <button className={styles.submit} type="submit" disabled={!username || !password}>
                ورود به مدیریت مرکزی <span>←</span>
              </button>
            </form>
            <div className={styles.notice}>
              <span>!</span>
              <p>ورود هنوز به سرویس احراز هویت متصل نشده است. تا زمان راه‌اندازی ورود امن، هیچ اطلاعات مدیریتی در این صفحه نمایش داده نمی‌شود.</p>
            </div>
            <div className={styles.cardFooter}><span>اتصال امن · دسترسی محدود</span><span>fayyazadeh.ir</span></div>
          </div>
        </section>
        <footer className={styles.footer}><span>Central Management</span><span>سامانه مدیریت زیرساخت و خدمات فناوری اطلاعات</span></footer>
      </div>
    </main>
  );
}
