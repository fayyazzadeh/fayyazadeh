"use client";

import { useState, type FormEvent } from "react";
import styles from "./account.module.css";

export default function AccountPasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword.length < 12) {
      setError("رمز عبور جدید باید حداقل ۱۲ کاراکتر داشته باشد.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("رمز عبور جدید و تکرار آن یکسان نیستند.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/management/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "change-password", currentPassword, newPassword }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages: Record<string, string> = {
          current_password_incorrect: "رمز عبور فعلی صحیح نیست.",
          password_too_short: "رمز عبور جدید باید حداقل ۱۲ کاراکتر باشد.",
          unauthorized: "نشست معتبر نیست؛ دوباره وارد شوید.",
        };
        setError(messages[data.error] ?? "تغییر رمز عبور انجام نشد.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("رمز عبور با موفقیت تغییر کرد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label htmlFor="account-current-password">رمز عبور فعلی</label>
      <input id="account-current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required />
      <label htmlFor="account-new-password">رمز عبور جدید</label>
      <input id="account-new-password" type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={event => setNewPassword(event.target.value)} required />
      <label htmlFor="account-confirm-password">تکرار رمز عبور جدید</label>
      <input id="account-confirm-password" type="password" autoComplete="new-password" minLength={12} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required />
      <p className={styles.hint}>حداقل طول رمز عبور ۱۲ کاراکتر است. رمز جدید را با رمز حساب دیگر یکسان انتخاب نکنید.</p>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {success && <p className={styles.success} role="status">{success}</p>}
      <button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ثبت رمز عبور جدید"}</button>
    </form>
  );
}
