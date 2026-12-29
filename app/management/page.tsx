"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./management.module.css";

type AuthState = { authenticated?: boolean; username?: string; mustChangePassword?: boolean; setupRequired?: boolean };

const messages: Record<string, string> = {
  invalid_credentials: "نام کاربری یا رمز عبور صحیح نیست.",
  unauthorized: "نشست ورود معتبر نیست؛ دوباره وارد شوید.",
  password_too_short: "رمز عبور باید حداقل ۱۲ کاراکتر داشته باشد.",
  current_password_incorrect: "رمز عبور فعلی صحیح نیست.",
  setup_unavailable: "راه‌اندازی اولیه قبلاً انجام شده یا اعتبار راه‌اندازی منقضی شده است.",
  auth_service_unavailable: "ارتباط با سرویس احراز هویت برقرار نشد. کمی بعد دوباره تلاش کنید.",
  setup_not_configured: "راه‌اندازی اولیه هنوز پیکربندی نشده است.",
};

export default function ManagementPage() {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [hdPassword, setHdPassword] = useState("");
  const [hdConfirm, setHdConfirm] = useState("");
  const [pwmgmtPassword, setPwmgmtPassword] = useState("");
  const [pwmgmtConfirm, setPwmgmtConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function refresh() {
    try {
      const response = await fetch("/api/management/auth", { cache: "no-store" });
      const data = await response.json();
      setState(data);
      if (data.authenticated && !data.mustChangePassword) router.replace("/management/dashboard");
    } catch {
      setError("ارتباط با سرویس احراز هویت برقرار نشد.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function submit(action: string, values: Record<string, string>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/management/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ...values }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(messages[data.error] ?? "عملیات انجام نشد. دوباره تلاش کنید.");
        return;
      }
      if (action === "bootstrap") {
        setState({ setupRequired: false });
        setNotice("دو حساب مدیر با موفقیت ایجاد شدند. اکنون با یکی از نام‌های کاربری وارد شوید.");
        setHdPassword(""); setHdConfirm(""); setPwmgmtPassword(""); setPwmgmtConfirm("");
      } else if (action === "login") {
        setState({ authenticated: true, username: data.username, mustChangePassword: data.mustChangePassword });
        setPassword("");
        if (!data.mustChangePassword) router.replace("/management/dashboard");
      } else if (action === "change-password") {
        setState((old) => ({ ...old, mustChangePassword: false }));
        setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
        setNotice("رمز عبور با موفقیت تغییر کرد.");
        router.replace("/management/dashboard");
      } else if (action === "logout") {
        setState({ authenticated: false, setupRequired: false });
        setUsername(""); setPassword("");
        setNotice("از سامانه خارج شدید.");
      }
    } catch {
      setError("خطا در برقراری ارتباط با سرور.");
    } finally {
      setBusy(false);
    }
  }

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit("login", { username, password });
  }
  function handleBootstrap(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hdPassword !== hdConfirm || pwmgmtPassword !== pwmgmtConfirm) {
      setError("تکرار رمز عبور هر حساب باید با رمز عبور همان حساب یکسان باشد.");
      return;
    }
    if (hdPassword.length < 12 || pwmgmtPassword.length < 12) {
      setError(messages.password_too_short);
      return;
    }
    void submit("bootstrap", { hdPassword, pwmgmtPassword });
  }
  function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("رمز عبور جدید و تکرار آن یکسان نیستند.");
      return;
    }
    void submit("change-password", { currentPassword, newPassword });
  }

  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.shell}>
        <Link className={styles.back} href="/">← بازگشت به سایت اصلی</Link>
        <section className={styles.loginLayout}>
          <div className={styles.intro}>
            <span className={styles.eyebrow}>CENTRAL IT / SECURE ACCESS</span>
            <div className={styles.brandMark} aria-hidden="true"><span className={styles.brandCore}>IT</span><i /><i /><i /><i /></div>
            <h1>مدیریت <span>مرکزی</span></h1>
            <p>دسترسی متمرکز و کنترل‌شده به اطلاعات سازمان‌ها، دارایی‌های فناوری اطلاعات، سرویس‌ها و سامانه مانیتورینگ.</p>
            <div className={styles.securityPoints}>
              <div><b>01</b><span>دسترسی فقط برای کاربران مجاز</span></div>
              <div><b>02</b><span>دسترسی یکسان برای دو مدیر اصلی</span></div>
              <div><b>03</b><span>ثبت رویدادهای ورود و تغییر رمز</span></div>
            </div>
          </div>

          <div className={styles.loginCard}>
            <div className={styles.cardIcon} aria-hidden="true">⌑</div>
            <span className={styles.kicker}>AUTHORIZED PERSONNEL ONLY</span>
            {loading ? <><h2>در حال بررسی وضعیت دسترسی…</h2><p className={styles.loginDescription}>لطفاً منتظر بمانید.</p></> : state.setupRequired ? (
              <>
                <h2>راه‌اندازی اولیه مدیران</h2>
                <p className={styles.loginDescription}>برای هر حساب یک رمز عبور اولیه موقت و مستقل تعیین کنید. پس از اولین ورود، هر مدیر باید رمز خود را تغییر دهد. هر دو حساب دسترسی کامل مدیر ارشد خواهند داشت.</p>
                <form className={styles.form} onSubmit={handleBootstrap}>
                  <label htmlFor="hd-password">رمز عبور حساب hd</label>
                  <input id="hd-password" type="password" autoComplete="new-password" value={hdPassword} onChange={e => setHdPassword(e.target.value)} minLength={12} required />
                  <label htmlFor="hd-confirm">تکرار رمز عبور حساب hd</label>
                  <input id="hd-confirm" type="password" autoComplete="new-password" value={hdConfirm} onChange={e => setHdConfirm(e.target.value)} minLength={12} required />
                  <label htmlFor="pwmgmt-password">رمز عبور حساب pwmgmt</label>
                  <input id="pwmgmt-password" type="password" autoComplete="new-password" value={pwmgmtPassword} onChange={e => setPwmgmtPassword(e.target.value)} minLength={12} required />
                  <label htmlFor="pwmgmt-confirm">تکرار رمز عبور حساب pwmgmt</label>
                  <input id="pwmgmt-confirm" type="password" autoComplete="new-password" value={pwmgmtConfirm} onChange={e => setPwmgmtConfirm(e.target.value)} minLength={12} required />
                  <button className={styles.submit} type="submit" disabled={busy}>{busy ? "در حال ثبت…" : "ایجاد دو حساب مدیر"}</button>
                </form>
              </>
            ) : state.authenticated ? (
              <>
                <h2>{state.mustChangePassword ? "تغییر رمز عبور اولیه" : "ورود موفق"}</h2>
                <p className={styles.loginDescription}>کاربر: <strong>{state.username}</strong> · سطح دسترسی: مدیر ارشد</p>
                {state.mustChangePassword ? (
                  <form className={styles.form} onSubmit={handleChangePassword}>
                    <label htmlFor="current-password">رمز عبور فعلی</label>
                    <input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
                    <label htmlFor="new-password">رمز عبور جدید</label>
                    <input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={12} required />
                    <label htmlFor="confirm-password">تکرار رمز عبور جدید</label>
                    <input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} minLength={12} required />
                    <button className={styles.submit} type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ثبت رمز عبور جدید"}</button>
                  </form>
                ) : (
                  <>
                    <p className={styles.loginDescription}>احراز هویت انجام شده است. محیط مدیریتی و ماژول‌های سازمانی در مرحله بعد به این حساب متصل می‌شوند.</p>
                    <div className={styles.notice}><span>✓</span><p>نشست امن فعال است. این حساب و حساب مدیر اصلی دوم، سطح دسترسی یکسان دارند.</p></div>
                    <button className={styles.submit} type="button" onClick={() => void submit("logout", {})} disabled={busy}>خروج امن از سامانه</button>
                  </>
                )}
              </>
            ) : (
              <>
                <h2>ورود به سامانه</h2>
                <p className={styles.loginDescription}>برای ادامه، نام کاربری و رمز عبور سازمانی خود را وارد کنید.</p>
                <form className={styles.form} onSubmit={handleLogin}>
                  <label htmlFor="management-username">نام کاربری</label>
                  <input id="management-username" name="username" type="text" autoComplete="username" placeholder="نام کاربری را وارد کنید" value={username} onChange={e => setUsername(e.target.value)} required />
                  <label htmlFor="management-password">رمز عبور</label>
                  <div className={styles.passwordWrap}>
                    <input id="management-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="رمز عبور را وارد کنید" value={password} onChange={e => setPassword(e.target.value)} required />
                    <button type="button" className={styles.showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? "پنهان" : "نمایش"}</button>
                  </div>
                  <button className={styles.submit} type="submit" disabled={busy || !username || !password}>{busy ? "در حال ورود…" : "ورود به مدیریت مرکزی"} <span>←</span></button>
                </form>
              </>
            )}
            {error && <div className={styles.notice} role="alert"><span>!</span><p>{error}</p></div>}
            {notice && <div className={styles.notice} role="status"><span>✓</span><p>{notice}</p></div>}
            <div className={styles.cardFooter}><span>اتصال امن · دسترسی محدود</span><span>fayyazadeh.ir</span></div>
          </div>
        </section>
        <footer className={styles.footer}><span>Central Management</span><span>سامانه مدیریت زیرساخت و خدمات فناوری اطلاعات</span></footer>
      </div>
    </main>
  );
}
