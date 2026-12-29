"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "./users.module.css";

type Member = { id: string; username: string; role: string; is_active: boolean; must_change_password: boolean; created_at: string; module_permissions: string[] };
type ApiResult = { error?: string; users?: Member[]; success?: boolean; canManageUsers?: boolean };
const MODULES = [
  ["organizations", "سازمان‌ها و شرکت‌ها"],
  ["users", "مشاهده اعضا"],
  ["monitoring", "مانیتورینگ"],
  ["portal", "پرتال مشتریان"],
  ["settings", "تنظیمات مرکزی"],
  ["excel", "مدیریت فایل‌های Excel"],
  ["audit", "گزارش فعالیت‌ها"],
] as const;
type LifecycleAction = "users-deactivate" | "users-activate" | "users-delete";

function isProtectedAccount(user: Member) {
  return user.role === "super_admin" || ["hd", "pwmgmt"].includes(user.username.toLowerCase());
}

async function request(payload: Record<string, unknown>) {
  const response = await fetch("/api/management/auth", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = await response.json() as ApiResult;
  if (!response.ok) throw new Error(data.error || "operation_failed");
  return data;
}

const errors: Record<string, string> = {
  unauthorized: "نشست معتبر نیست؛ دوباره وارد شوید.",
  forbidden: "این حساب اجازه مدیریت اعضا را ندارد.",
  username_invalid: "نام کاربری باید ۳ تا ۳۲ کاراکتر و شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.",
  username_exists: "این نام کاربری قبلاً ثبت شده است.",
  password_too_short: "رمز عبور باید حداقل ۱۲ کاراکتر داشته باشد.",
  user_not_found: "کاربر موردنظر پیدا نشد.",
  reserved_account: "حساب‌های اصلی hd و pwmgmt قابل غیرفعال‌سازی یا حذف نیستند.",
  invalid_module_permission: "یکی از مجوزهای انتخاب‌شده معتبر نیست.",

};

export default function UsersClient() {
  const [users, setUsers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [resetTarget, setResetTarget] = useState<Member | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [lifecycleTarget, setLifecycleTarget] = useState<Member | null>(null);
  const [lifecycleAction, setLifecycleAction] = useState<LifecycleAction | null>(null);
  const [modulePermissions, setModulePermissions] = useState<string[]>([]);
  const [editTarget, setEditTarget] = useState<Member | null>(null);
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [canManageUsers, setCanManageUsers] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await request({ action: "users-list" });
      setUsers(result.users ?? []);
      setCanManageUsers(Boolean(result.canManageUsers));
    } catch (e) {
      setError(errors[(e as Error).message] ?? "دریافت فهرست کاربران انجام نشد.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await request({ action: "users-create", username, password, modulePermissions });
      setUsername(""); setPassword(""); setModulePermissions([]);
      setNotice("حساب کاربری ایجاد شد. کاربر باید در اولین ورود رمز موقت خود را تغییر دهد.");
      await load();
    } catch (e) { setError(errors[(e as Error).message] ?? "ایجاد کاربر انجام نشد."); }
    finally { setBusy(false); }
  }

  async function resetUserPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetTarget) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await request({ action: "users-reset-password", userId: resetTarget.id, newPassword: resetPassword });
      setNotice("رمز موقت جدید ثبت شد و نشست‌های قبلی این کاربر باطل شدند. کاربر باید در ورود بعدی رمز را تغییر دهد.");
      setResetTarget(null); setResetPassword("");
      await load();
    } catch (e) { setError(errors[(e as Error).message] ?? "بازنشانی رمز انجام نشد."); }
    finally { setBusy(false); }
  }

  async function savePermissions(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await request({ action: "users-update-permissions", userId: editTarget.id, modulePermissions: editPermissions });
      setNotice(`دسترسی‌های کاربر ${editTarget.username} به‌روزرسانی شد.`);
      setEditTarget(null); setEditPermissions([]);
      await load();
    } catch (e) { setError(errors[(e as Error).message] ?? "ذخیره دسترسی‌ها انجام نشد."); }
    finally { setBusy(false); }
  }

  function askLifecycleAction(user: Member, action: LifecycleAction) {
    setLifecycleTarget(user);
    setLifecycleAction(action);
    setError("");
    setNotice("");
  }

  async function confirmLifecycleAction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lifecycleTarget || !lifecycleAction) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await request({ action: lifecycleAction, userId: lifecycleTarget.id });
      const messages: Record<LifecycleAction, string> = {
        "users-deactivate": "حساب کاربر غیرفعال شد و نشست‌های فعال او باطل شدند.",
        "users-activate": "حساب کاربر دوباره فعال شد. مجوزهای قبلی او حفظ شده‌اند.",
        "users-delete": "حساب کاربر به‌صورت دائمی حذف شد. سوابق فعالیت او حفظ شده‌اند.",
      };
      setNotice(messages[lifecycleAction]);
      setLifecycleTarget(null);
      setLifecycleAction(null);
      await load();
    } catch (e) {
      setError(errors[(e as Error).message] ?? "عملیات روی حساب کاربر انجام نشد.");
    } finally { setBusy(false); }
  }

  return (
    <section className={styles.layout}>
      {canManageUsers && <div className={styles.card}>
        <div className={styles.cardHead}><div><span className={styles.kicker}>CREATE MEMBER</span><h2>افزودن کاربر جدید</h2></div><span className={styles.count}>حساب عادی</span></div>
        <form className={styles.form} onSubmit={createUser}>
          <label htmlFor="new-member-username">نام کاربری</label>
          <input id="new-member-username" value={username} onChange={e => setUsername(e.target.value)} minLength={3} maxLength={32} pattern="[A-Za-z0-9._-]+" autoComplete="off" placeholder="مثلاً: ali.rezaei" required />
          <label htmlFor="new-member-password">رمز عبور موقت</label>
          <input id="new-member-password" type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={12} autoComplete="new-password" placeholder="حداقل ۱۲ کاراکتر" required />
          <p className={styles.hint}>رمز را به‌صورت امن در اختیار کاربر قرار دهید؛ پس از اولین ورود باید آن را تغییر دهد.</p>
          <fieldset className={styles.permissionFieldset}>
            <legend>دسترسی به بخش‌ها</legend>
            <div className={styles.permissionGrid}>{MODULES.map(([key, title]) => <label className={styles.permissionOption} key={key}>
              <input type="checkbox" checked={modulePermissions.includes(key)} onChange={event => setModulePermissions(current => event.target.checked ? [...current, key] : current.filter(item => item !== key))} />
              <span>{title}</span>
            </label>)}</div>
            <p className={styles.hint}>هیچ بخشی به‌صورت پیش‌فرض فعال نیست. دسترسی مدیریت اعضا فقط مشاهده است؛ عملیات مدیریتی همچنان مختص مدیر کل است.</p>
          </fieldset>
          <button type="submit" disabled={busy || !username || password.length < 12}>{busy ? "در حال ثبت…" : "ایجاد حساب کاربری"}</button>
        </form>
      </div>}

      <div className={styles.card}>
        <div className={styles.cardHead}><div><span className={styles.kicker}>REGISTERED ACCOUNTS</span><h2>اعضای سامانه</h2></div><span className={styles.count}>{users.length} حساب</span></div>
        {loading ? <p className={styles.state}>در حال دریافت فهرست کاربران…</p> : users.length === 0 ? <p className={styles.state}>کاربری ثبت نشده است.</p> : (
          <div className={styles.tableWrap}><table className={styles.table}>
            <thead><tr><th>نام کاربری</th><th>نوع حساب</th><th>وضعیت</th><th>دسترسی‌ها</th><th>عملیات</th></tr></thead>
            <tbody>{users.map(user => <tr key={user.id}>
              <td><b>{user.username}</b></td>
              <td>{user.role === "super_admin" ? "مدیر کل" : "عضو"}</td>
              <td><span className={user.is_active ? styles.active : styles.inactive}>{user.is_active ? "فعال" : "غیرفعال"}</span>{user.must_change_password && <small className={styles.mustChange}>نیازمند تغییر رمز</small>}</td>
              <td><div className={styles.permissionSummary}>{user.module_permissions?.length === MODULES.length ? "Full Unit" : user.module_permissions?.length ? user.module_permissions.map(key => MODULES.find(item => item[0] === key)?.[1]).filter(Boolean).join("، ") : "بدون دسترسی"}</div></td>
              <td><div className={styles.rowActions}>
                {isProtectedAccount(user) ? <span className={styles.protected}>حساب محافظت‌شده</span> : canManageUsers ? <>
                  <button className={styles.secondary} type="button" onClick={() => { setEditTarget(user); setEditPermissions(user.module_permissions ?? []); setError(""); }}>ویرایش دسترسی</button>
                  <button className={styles.secondary} type="button" onClick={() => { setResetTarget(user); setResetPassword(""); setError(""); }}>بازنشانی رمز</button>
                  {user.is_active
                    ? <button className={styles.warning} type="button" onClick={() => askLifecycleAction(user, "users-deactivate")} disabled={busy}>غیرفعال‌سازی</button>
                    : <button className={styles.secondary} type="button" onClick={() => askLifecycleAction(user, "users-activate")} disabled={busy}>فعال‌سازی</button>}
                  <button className={styles.danger} type="button" onClick={() => askLifecycleAction(user, "users-delete")} disabled={busy}>حذف دائمی</button>
                </> : <span className={styles.protected}>فقط مشاهده</span>}
              </div></td>
            </tr>)}</tbody>
          </table></div>
        )}
        <button className={styles.refresh} type="button" onClick={() => void load()} disabled={loading}>به‌روزرسانی فهرست</button>
      </div>

      {error && <div className={styles.alert} role="alert">{errors[error] ?? error}</div>}
      {notice && <div className={styles.notice} role="status">{notice}</div>}

      {editTarget && canManageUsers && <div className={styles.modalBackdrop} role="presentation">
        <form className={styles.modal} onSubmit={savePermissions} role="dialog" aria-modal="true" aria-labelledby="member-permissions-title">
          <h3 id="member-permissions-title">ویرایش دسترسی‌های کاربر</h3>
          <p>مجوزهای حساب <b>{editTarget.username}</b> را انتخاب کنید. بخش‌های انتخاب‌نشده بلافاصله از دسترس خارج می‌شوند.</p>
          <div className={styles.permissionGrid}>{MODULES.map(([key, title]) => <label className={styles.permissionOption} key={key}>
            <input type="checkbox" checked={editPermissions.includes(key)} onChange={event => setEditPermissions(current => event.target.checked ? [...current, key] : current.filter(item => item !== key))} />
            <span>{title}</span>
          </label>)}</div>
          <div className={styles.modalActions}>
            <button type="button" className={styles.cancel} onClick={() => setEditTarget(null)} disabled={busy}>انصراف</button>
            <button type="submit" className={styles.confirm} disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره دسترسی‌ها"}</button>
          </div>
        </form>
      </div>}

      {resetTarget && canManageUsers && <div className={styles.modalBackdrop} role="presentation">
        <form className={styles.modal} onSubmit={resetUserPassword}>
          <h3>بازنشانی رمز عبور</h3>
          <p>برای حساب <b>{resetTarget.username}</b> یک رمز موقت جدید تعیین کنید.</p>
          <label htmlFor="reset-member-password">رمز موقت جدید</label>
          <input id="reset-member-password" type="password" value={resetPassword} onChange={e => setResetPassword(e.target.value)} minLength={12} autoComplete="new-password" required autoFocus />
          <p className={styles.hint}>رمز فعلی کاربر قابل مشاهده نیست. نشست‌های فعال او پس از بازنشانی باطل می‌شوند.</p>
          <div className={styles.modalActions}>
            <button type="button" className={styles.cancel} onClick={() => setResetTarget(null)} disabled={busy}>انصراف</button>
            <button type="submit" disabled={busy || resetPassword.length < 12}>{busy ? "در حال ثبت…" : "ثبت رمز جدید"}</button>
          </div>
        </form>
      </div>}

      {lifecycleTarget && lifecycleAction && <div className={styles.modalBackdrop} role="presentation">
        <form className={styles.modal} onSubmit={confirmLifecycleAction} role="dialog" aria-modal="true" aria-labelledby="member-lifecycle-title">
          <h3 id="member-lifecycle-title">
            {lifecycleAction === "users-delete" ? "حذف دائمی حساب کاربری" : lifecycleAction === "users-deactivate" ? "غیرفعال‌سازی حساب کاربری" : "فعال‌سازی حساب کاربری"}
          </h3>
          {lifecycleAction === "users-delete" ? (
            <p>حساب <b>{lifecycleTarget.username}</b> برای همیشه حذف می‌شود. نشست‌ها و مجوزهای حساب حذف خواهند شد، اما سوابق فعالیت قبلی در گزارش‌ها باقی می‌مانند. <strong>این عملیات قابل بازگشت نیست.</strong></p>
          ) : lifecycleAction === "users-deactivate" ? (
            <p>حساب <b>{lifecycleTarget.username}</b> غیرفعال می‌شود و دیگر نمی‌تواند وارد سامانه شود. تمام نشست‌های فعال او باطل می‌شوند؛ اطلاعات حساب و سوابق فعالیت باقی می‌مانند.</p>
          ) : (
            <p>حساب <b>{lifecycleTarget.username}</b> دوباره فعال می‌شود و می‌تواند با رمز فعلی خود وارد شود. مجوزهای قبلی او حفظ می‌شوند.</p>
          )}
          <div className={styles.modalActions}>
            <button type="button" className={styles.cancel} onClick={() => { setLifecycleTarget(null); setLifecycleAction(null); }} disabled={busy}>انصراف</button>
            <button type="submit" className={lifecycleAction === "users-delete" ? styles.dangerConfirm : styles.confirm} disabled={busy}>
              {busy ? "در حال انجام…" : lifecycleAction === "users-delete" ? "تأیید حذف دائمی" : lifecycleAction === "users-deactivate" ? "تأیید غیرفعال‌سازی" : "تأیید فعال‌سازی"}
            </button>
          </div>
        </form>
      </div>}
    </section>
  );
}
