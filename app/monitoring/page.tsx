import Link from "next/link";

export const metadata = {
  title: "مرکز مانیتورینگ | رامین فیاض‌زاده",
  description: "مرکز نظارت متمرکز بر وضعیت زیرساخت و سرویس‌های فناوری اطلاعات.",
};

export default function MonitoringPage() {
  return (
    <main className="page-shell">
      <header className="topbar">
        <nav className="container nav" aria-label="ناوبری مرکز مانیتورینگ">
          <Link className="brand" href="/">RF<span>.</span></Link>
          <Link className="btn btn-secondary" href="/">بازگشت به سایت اصلی</Link>
        </nav>
      </header>
      <section className="hero">
        <div className="container" style={{ maxWidth: 900 }}>
          <div className="eyebrow">CENTRAL MONITORING</div>
          <h1 style={{ fontSize: "clamp(2.2rem, 5vw, 4rem)" }}>مرکز مانیتورینگ</h1>
          <p className="hero-sub">
            نظارت متمرکز بر دسترس‌پذیری اینترنت، سرورها، تجهیزات شبکه و سرویس‌های
            زیرساختی مجموعه‌های تحت پشتیبانی.
          </p>
          <div className="panel" style={{ marginTop: 32, padding: 28 }}>
            <h2 style={{ marginTop: 0 }}>دسترسی مدیریت مرکزی</h2>
            <p style={{ color: "var(--muted)", marginBottom: 0 }}>
              این بخش صرفاً برای مدیریت مرکزی در نظر گرفته شده است. اتصال موتور
              مانیتورینگ، احراز هویت و کنترل دسترسی پیش از نمایش هرگونه اطلاعات
              عملیاتی راه‌اندازی خواهد شد.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
