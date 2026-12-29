import Link from "next/link";

export const metadata = {
  title: "پنل مشتریان | رامین فیاض‌زاده",
  description: "درگاه اختصاصی مشتریان خدمات فناوری اطلاعات.",
};

export default function ClientPortalPage() {
  return (
    <main className="page-shell">
      <header className="topbar">
        <nav className="container nav" aria-label="ناوبری پنل مشتریان">
          <Link className="brand" href="/">RF<span>.</span></Link>
          <Link className="btn btn-secondary" href="/">بازگشت به سایت اصلی</Link>
        </nav>
      </header>
      <section className="hero">
        <div className="container" style={{ maxWidth: 900 }}>
          <div className="eyebrow">CUSTOMER PORTAL</div>
          <h1 style={{ fontSize: "clamp(2.2rem, 5vw, 4rem)" }}>پنل مشتریان</h1>
          <p className="hero-sub">
            درگاه اختصاصی ارتباط با مشتریان و پیگیری خدمات فناوری اطلاعات.
          </p>
          <div className="panel" style={{ marginTop: 32, padding: 28 }}>
            <h2 style={{ marginTop: 0 }}>فضای اختصاصی مشتریان</h2>
            <p style={{ color: "var(--muted)", marginBottom: 0 }}>
              زیرساخت پنل در حال آماده‌سازی است. ورود کاربران پس از راه‌اندازی
              سرویس احراز هویت و تعریف دسترسی‌های اختصاصی فعال خواهد شد.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
