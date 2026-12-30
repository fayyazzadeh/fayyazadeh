"use client";

import Script from "next/script";
import { FormEvent, useState } from "react";


const experiences = [
  [
    "کارشناس IT",
    "فرودگاه بین المللی مهرآباد",
    "۰۷/۱۳۹۵ – اکنون",
    "پشتیبانی سیستم‌های رایانه‌ای، نصب و راه‌اندازی سیستم، انجام امورات پسیو شبکه، آرایش رک، تعمیر و عیب‌یابی و ارتقاء سیستم‌ها، انجام امورات تحت شبکه.",
    true,
  ],
  [
    "کارشناس IT",
    "شرکت معماریک",
    "۱۰/۱۴۰۵ – اکنون",
    "پشتیبانی سیستم‌های رایانه‌ای، نصب و راه‌اندازی سیستم‌های اداری، امور پسیو شبکه، تعمیر و عیب‌یابی و ارتقاء سیستم‌ها.",
    true,
  ],
  [
    "کارشناس IT",
    "شرکت نوراتک",
    "۱۰/۱۴۰۴ – اکنون",
    "پشتیبانی سیستم‌های رایانه‌ای، نصب و راه‌اندازی سیستم‌های اداری، امور پسیو شبکه، تعمیر و عیب‌یابی و ارتقاء سیستم‌ها.",
    true,
  ],
  [
    "کارشناس IT",
    "کیان بتون پارسه",
    "۰۱/۱۴۰۴ – اکنون",
    "کارشناس فنی و پشتیبانی مجموعه؛ تعمیر و نگهداری سیستم‌های شرکت و کارگاه‌های مستقر در سطح شهر، مدیریت و نگهداری سایت شرکت و مشاوره در زمینه توسعه شبکه.",
    true,
  ],
  [
    "کارشناس IT",
    "تعاونی تولیدی توزیعی مجموعه میلاد پرنیا ایرانیان",
    "۱۰/۱۴۰۳ – اکنون",
    "کارشناس IT و پشتیبانی دفتر مرکزی و کارخانه؛ مدیریت و پشتیبانی سایت مجموعه؛ مدیریت سرور و دوربین‌های شرکت؛ VMware، ESXi، MikroTik، GRE و VOIP.",
    true,
  ],
  [
    "موسس",
    "موسسه طراحی سایت Tashtag",
    "۰۸/۱۴۰۲ – اکنون",
    "مدیر سایت Tashtag و فعال در طراحی سایت‌های فروشگاهی، شرکتی و شخصی. برای مشاهده نمونه کار به tashtag.com مراجعه شود.",
    true,
  ],
  [
    "کارشناس IT",
    "شرکت تعاونی میراث فرهنگی، گردشگری و صنایع دستی ایرانیان",
    "۰۴/۱۴۰۲ – ۱۲/۱۴۰۲",
    "مدیر فناوری اطلاعات و ارتباطات، شبکه و سیستم‌های اداری؛ پشتیبانی شبکه و سیستم‌های اداری؛ مسئول وب‌سایت hamiyanco.com؛ مسئول سرویس‌های اجرایی در مجموعه؛ Virtualization، MTCNA، MCSE.",
  ],
  [
    "بهره بردار",
    "پروژه بام نیایش",
    "۰۸/۱۴۰۱ – ۰۱/۱۴۰۲",
    "عضو تیم بهره‌برداری زیرساخت و اینترنت واحدها، شبکه و دوربین مداربسته بام نیایش؛ انجام امورات پسیو شبکه، فیبر نوری، کابل‌کشی، داکت‌کشی و نصب دوربین در واحدها؛ نصب ویندوز و برنامه‌های کاربردی، پرینتر و راه‌اندازی شبکه.",
  ],
  [
    "مدرس کامپیوتر",
    "موسسه علوی",
    "۰۷/۱۳۹۹ – ۰۳/۱۴۰۰",
    "تدریس IT و آشنایی با فناوری اطلاعات و نرم‌افزارهای کاربردی.",
  ],
  [
    "خدمات پس از فروش",
    "شرکت دایاتک کساء",
    "۰۴/۱۳۹۲ – ۰۶/۱۳۹۵",
    "تکنسین و مسئول خدمات پس از فروش محصولات شبکه و تین کلاینت.",
  ],
  [
    "مسئول فروش",
    "شرکت دایاتک کساء",
    "۰۴/۱۳۹۲ – ۰۶/۱۳۹۵",
    "مسئول فروش محصولات اکتیو و پسیو شبکه.",
  ],
  [
    "انباردار",
    "شرکت دایاتک کساء",
    "۰۴/۱۳۹۲ – ۰۶/۱۳۹۴",
    "انباردار.",
  ],
  [
    "مسئول آموزش و برنامه ریزی آموزشی کل کشور",
    "خانه کارگر",
    "۰۱/۱۳۸۹ – ۱۰/۱۳۹۰",
    "برنامه‌ریزی و هماهنگی دوره‌های کوتاه‌مدت خانه کارگر سراسر کشور؛ نصب و راه‌اندازی شبکه و سیستم؛ خرید و تعمیر و نگهداری سیستم‌های درون سازمانی.",
  ],
  [
    "پشتیبان فنی",
    "موسسه آرتافون",
    "۰۷/۱۳۸۷ – ۱۲/۱۳۸۷",
    "مسئول فنی و نرم‌افزار.",
  ],
] as const;

import volunteerActivities from "@/data/volunteer-activities.json";

type SkillGroup = readonly [string, readonly string[]];

const skillGroups: readonly SkillGroup[] = [
  [
    "Network & Infrastructure",
    [
      "Network+",
      "CCNA",
      "MTCNA",
      "Active & Passive Network",
      "MikroTik",
      "TCP/IP & Network Services",
      "راه‌اندازی و عیب‌یابی شبکه",
      "کابل‌کشی و داکت‌کشی",
      "Rack & Server Room",
    ],
  ],
  [
    "Server & Virtualization",
    ["Windows Server", "VMware ESXi", "Virtualization", "GNU/Linux"],
  ],
  [
    "Hardware & IT Support",
    [
      "سخت‌افزار کامپیوتر",
      "نصب و راه‌اندازی سیستم‌ها",
      "تعمیر و عیب‌یابی",
      "ارتقاء سیستم‌ها",
      "Ticketing System",
      "پشتیبانی کاربران",
    ],
  ],
  [
    "Web & Digital",
    ["WordPress", "طراحی وب", "مدیریت وب‌سایت"],
  ],
  [
    "Professional",
    ["حل مسئله", "مشاوره IT", "کار تیمی", "یادگیری و تحقیق"],
  ],
];

const courses = [
  ["A+", "آموزش مبانی سخت افزار سیستم‌های کامپیوتری"],
  ["Network+", "آموزش مبانی شبکه و راه اندازی شبکه"],
  ["MCSE", "مبانی ویندوز سرور ۲۰۱۶ و مدیریت اکانت‌ها"],
  ["CCNA", "دوره آشنایی با تجهیزات سیسکو و راه اندازی شبکه"],
  ["MTCNA", "MTCNA"],
  ["LPIC Essentials", "مبانی لینوکس و استفاده آن در شبکه و در زندگی شخصی"],
  ["LPIC1", "سطح ۱ لینوکس مقدماتی، آشنایی با راه اندازها و کرنل"],
];

function Arrow() {
  return <span aria-hidden="true">←</span>;
}

export default function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [messageLength, setMessageLength] = useState(0);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setStatus("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          phone: data.get("phone"),
          message: data.get("message"),
          website: data.get("website"),
          turnstileToken: data.get("cf-turnstile-response"),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus(result.error || "ارسال پیام انجام نشد.");
        return;
      }
      form.reset();
      setStatus("پیام شما با موفقیت ارسال شد.");
    } catch {
      setStatus("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setSending(false);
    }
  }

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="afterInteractive"
      />

      <main className="page-shell">
        <header className="topbar">
          <nav className="container nav" aria-label="ناوبری اصلی">
            <a className="brand" href="#top">
              RF<span>.</span>
            </a>

            <div className="nav-links">
              <a href="#about">درباره من</a>
              <a href="#skills">مهارت‌ها</a>
              <a href="#experience">سوابق</a>
              <a href="#volunteer">فعالیت‌ها</a>
              <a href="#courses">دوره‌ها</a>
              <a href="#contact">تماس</a>
              <a href="/asset-management">خدمات و مستندات IT</a>
              <a href="/wiki">ویکی</a>
              <a href="/management">مدیریت مرکزی</a>
            </div>

            <a className="btn btn-secondary nav-cta" href="/portal">
              پرتال مشتریان
            </a>

            <button
              type="button"
              className="mobile-menu-button"
              aria-label={mobileMenuOpen ? "بستن منو" : "باز کردن منو"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>

            <div
              id="mobile-navigation"
              className={mobileMenuOpen ? "mobile-menu open" : "mobile-menu"}
            >
              <a href="#about" onClick={closeMobileMenu}>درباره من</a>
              <a href="#skills" onClick={closeMobileMenu}>مهارت‌ها</a>
              <a href="#experience" onClick={closeMobileMenu}>سوابق</a>
              <a href="#volunteer" onClick={closeMobileMenu}>فعالیت‌ها</a>
              <a href="#courses" onClick={closeMobileMenu}>دوره‌ها</a>
              <a href="#contact" onClick={closeMobileMenu}>تماس</a>
              <a href="/asset-management" onClick={closeMobileMenu}>خدمات و مستندات IT</a>
              <a href="/wiki" onClick={closeMobileMenu}>ویکی</a>
              <a href="/portal" onClick={closeMobileMenu}>پرتال مشتریان</a>
              <a href="/management" onClick={closeMobileMenu}>مدیریت مرکزی</a>
            </div>
          </nav>
        </header>

        <section id="top" className="hero">
          <div className="container hero-grid">
            <div>
              <div className="eyebrow">HELLO, I&apos;M</div>

              <h1>
                رامین <span>فیاض‌زاده</span>
              </h1>

              <p className="hero-title">
                IT Specialist | Network &amp; Infrastructure
              </p>

              <p className="hero-sub">
                متخصص IT، شبکه و زیرساخت با بیش از ۱۵ سال تجربه؛ از پشتیبانی و
                عیب‌یابی سیستم‌ها تا مدیریت شبکه، سرورها، مجازی‌سازی و زیرساخت.
              </p>

              <p className="quote">
                من با فناوری کار نمی‌کنم؛ مشکلاتش را حل می‌کنم.
              </p>

              <div className="availability">
                <span className="dot" />
                Available for Part-Time Opportunities
              </div>

              <div className="actions">
                <a className="btn btn-primary" href="#about">
                  درباره من <Arrow />
                </a>

                <a className="btn btn-secondary" href="#experience">
                  سوابق کاری <Arrow />
                </a>

                <button className="btn btn-secondary resume-print-trigger" type="button" onClick={() => window.print()}>
                  چاپ رزومه <span aria-hidden="true">▤</span>
                </button>
              </div>
            </div>

            <div
              className="profile-card"
              aria-label="تصویر پروفایل رامین فیاض‌زاده"
            >
              <div className="profile-frame">
                <div className="profile-inner">
                  <div className="profile-fallback" aria-hidden="true">
                    RF
                  </div>

                  <img
                    src="/profile-tech-headshot.jpg"
                    alt="رامین فیاض‌زاده"
                  />

                  <div className="profile-caption">
                    Network • Infrastructure • Support
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="about">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="kicker">ABOUT</div>
                <h2>درباره من</h2>
              </div>

              <p>
                یک مسیر فنی که از پشتیبانی و سخت‌افزار شروع شد و به شبکه،
                زیرساخت، سرور و وب رسید.
              </p>
            </div>

            <div className="about-grid">
              <article className="panel about-copy">
                <p>
                  من رامین فیاض‌زاده هستم؛ متخصص فناوری اطلاعات با بیش از ۱۵
                  سال تجربه در حوزه‌های شبکه، زیرساخت، پشتیبانی، سخت‌افزار و
                  سیستم‌های سازمانی.
                </p>

                <p>
                  مسیر کاری من از پشتیبانی فنی و سخت‌افزار شروع شده و در طول
                  سال‌ها به مدیریت و پشتیبانی شبکه، سرورها، مجازی‌سازی،
                  سیستم‌های سازمانی و زیرساخت‌های IT گسترش پیدا کرده است. در
                  کنار فعالیت‌های فنی، در حوزه طراحی و مدیریت وب‌سایت نیز
                  تجربه دارم.
                </p>

                <p>
                  یادگیری مداوم برای من بخش جدایی‌ناپذیر کار است. جست‌وجو، حل
                  مسئله، کار تیمی و تجربه‌کردن راهکارهای جدید چیزهایی هستند که
                  باعث می‌شوند از کارم لذت ببرم.
                </p>

                <p>
                  در حال حاضر به دلیل فعالیت شیفتی در فرودگاه، بخشی از زمانم
                  را می‌توانم به پروژه‌ها و فرصت‌های پاره‌وقت و همکاری‌های
                  تخصصی اختصاص دهم؛ فرصت‌هایی که علاوه بر ایجاد ارزش، امکان
                  یادگیری و تجربه‌های جدید را نیز فراهم کنند.
                </p>
              </article>

              <div className="stats">
                <div className="panel stat">
                  <strong>15+</strong>
                  <span>سال تجربه</span>
                </div>

                <div className="panel stat">
                  <strong>IT</strong>
                  <span>Network &amp; Infrastructure</span>
                </div>

                <div className="panel stat">
                  <strong>∞</strong>
                  <span>یادگیری مداوم</span>
                </div>

                <div className="panel stat">
                  <strong>●</strong>
                  <span>Available for Part-Time</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="skills">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="kicker">SKILLS</div>
                <h2>مهارت‌ها</h2>
              </div>

              <p>
                تمرکز اصلی روی مهارت‌های عملی IT، شبکه، زیرساخت و پشتیبانی.
              </p>
            </div>

            <div className="skill-groups">
              {skillGroups.map(([title, skills]) => (
                <article className="panel skill-group" key={title}>
                  <h3>{title}</h3>

                  <div className="tags">
                    {skills.map((skill) => (
                      <span className="tag" key={skill}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="experience">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="kicker">EXPERIENCE</div>
                <h2>سوابق کاری</h2>
              </div>

              <p>
                مسیر شغلی از ۱۳۸۷ تا امروز؛ موارد هر عنوان با کلیک باز می‌شوند.
              </p>
            </div>

            <div className="timeline" dir="rtl">
              {experiences.map(
                ([title, company, date, description, isActive]) => (
                  <div
                    className="experience-item"
                    key={`${company}-${date}-${title}`}
                  >
                    <details>
                      <summary dir="rtl">
                        <div>
                          <div className="job-title">
                            {title}

                            {isActive && (
                              <span className="active">ACTIVE</span>
                            )}
                          </div>

                          <div className="job-company">{company}</div>
                        </div>

                        <div className="job-date" dir="rtl">
                          <bdi>{date}</bdi>
                        </div>
                      </summary>

                      <div className="job-body">
                        <p>{description}</p>
                      </div>
                    </details>
                  </div>
                )
              )}
            </div>
          </div>
        </section>


        <section id="volunteer">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="kicker">COMMUNITY & VOLUNTEERING</div>
                <h2>فعالیت‌های داوطلبانه</h2>
              </div>
              <p>مشارکت در رویدادها، کارگاه‌ها و جامعهٔ نرم‌افزار آزاد و متن‌باز.</p>
            </div>
            <div className="volunteer-list" dir="rtl">
              {[...volunteerActivities]
                .sort((a, b) => {
                  const aOngoing = a.date.includes("تاکنون");
                  const bOngoing = b.date.includes("تاکنون");
                  if (aOngoing !== bOngoing) return aOngoing ? -1 : 1;

                  const toPersianYear = (date: string) => {
                    const match = date.match(/[۰-۹]{3,4}/);
                    if (!match) return 0;
                    return Number(
                      match[0].replace(/[۰-۹]/g, (digit) =>
                        String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)),
                      ),
                    );
                  };

                  return toPersianYear(b.date) - toPersianYear(a.date);
                })
                .map((activity, index) => (
                <article className="panel volunteer-card" key={`${activity.title}-${activity.date}-${index}`}>
                  <span className="volunteer-marker" aria-hidden="true">■</span>
                  <div className="volunteer-content">
                    <h3>{activity.title}</h3>
                    <p>{activity.date}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="courses">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="kicker">COURSES</div>
                <h2>دوره‌ها</h2>
              </div>

              <p>
                دوره‌ها و آموزش‌های تخصصی، بدون نمایش تاریخ یا تصویر مدرک.
              </p>
            </div>

            <div className="courses">
              {courses.map(([code, description]) => (
                <article className="panel course" key={code}>
                  <div className="course-code">{code}</div>

                  <h3>{code === "MTCNA" ? "MTCNA" : code}</h3>

                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="contact">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="kicker">CONTACT</div>
                <h2>در تماس باشیم</h2>
              </div>

              <p>
                برای همکاری، پروژه‌های پاره‌وقت یا گفتگو درباره زیرساخت و IT
                پیام بفرستید.
              </p>
            </div>

            <div className="contact-grid">
              <div className="contact-links">
                <a
                  className="panel contact-link"
                  href="https://github.com/fayyazzadeh"
                  target="_blank"
                  rel="noreferrer"
                >
                  <div>
                    <strong>GitHub</strong>
                    <span>github.com/fayyazzadeh</span>
                  </div>

                  <Arrow />
                </a>

                <a
                  className="panel contact-link"
                  href="mailto:ramin@fayyazzadeh.ir"
                >
                  <div>
                    <strong>Email</strong>
                    <span>ramin@fayyazzadeh.ir</span>
                  </div>

                  <Arrow />
                </a>

                <a
                  className="panel contact-link"
                  href="https://t.me/fayyazzadeh"
                  target="_blank"
                  rel="noreferrer"
                >
                  <div>
                    <strong>Telegram</strong>
                    <span>@fayyazzadeh</span>
                  </div>

                  <Arrow />
                </a>

                <a
                  className="panel contact-link"
                  href="https://www.linkedin.com/in/ramin%D9%80fayyazzadeh"
                  target="_blank"
                  rel="noreferrer"
                >
                  <div>
                    <strong>LinkedIn</strong>
                    <span>linkedin.com/in/ramin_fayyazzadeh</span>
                  </div>

                  <Arrow />
                </a>
              </div>

              <form className="panel contact-form" onSubmit={handleSubmit}>
                <div className="field">
                  <label htmlFor="name">نام و نام خانوادگی</label>
                  <input id="name" name="name" required maxLength={80} placeholder="نام و نام خانوادگی شما" />
                </div>

                <div className="field">
                  <label htmlFor="email">ایمیل</label>
                  <input id="email" name="email" type="email" required maxLength={254} placeholder="name@example.com" />
                </div>

                <div className="field">
                  <label htmlFor="phone">شماره تماس (اختیاری)</label>
                  <input id="phone" name="phone" type="tel" maxLength={30} placeholder="مثلاً 09121234567" inputMode="tel" />
                </div>

                <div className="field">
                  <label htmlFor="message">پیام</label>
                  <textarea
                    id="message"
                    name="message"
                    required
                    maxLength={1000}
                    placeholder="پیام شما..."
                    onChange={(event) => setMessageLength(event.target.value.length)}
                  />
                  <div className="character-count" aria-live="polite">
                    {messageLength} / 1000
                  </div>
                </div>

                <div className="cf-turnstile" data-sitekey="0x4AAAAAAE7pG48PU_SVKf-s" data-action="contact" data-theme="dark" data-size="flexible" data-language="auto" />

                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="honeypot" />

                <button className="btn btn-primary" type="submit" disabled={sending}>
                  {sending ? "در حال ارسال..." : "ارسال پیام"} <Arrow />
                </button>

                {status && <p className="form-status" role="status">{status}</p>}
              </form>
            </div>
          </div>
        </section>

        <section id="resume-print" className="resume-print" aria-label="نسخه قابل چاپ رزومه" dir="rtl">
          <div className="resume-paper">
            <header className="resume-header">
              <div className="resume-name-block">
                <div className="resume-eyebrow">CURRICULUM VITAE</div>
                <h1>رامین فیاض‌زاده</h1>
                <p>متخصص فناوری اطلاعات | شبکه و زیرساخت</p>
              </div>
              <div className="resume-contact">
                <span>ramin@fayyazadeh.ir</span>
                <span>github.com/fayyazzadeh</span>
                <span>t.me/fayyazzadeh</span>
                <span>linkedin.com/in/ramin_fayyazzadeh</span>
              </div>
            </header>
            <div className="resume-rule" />
            <div className="resume-columns">
              <main className="resume-main">
                <section className="resume-block resume-summary">
                  <h2>درباره من</h2>
                  <p>متخصص فناوری اطلاعات با بیش از ۱۵ سال تجربه در حوزه‌های شبکه، زیرساخت، پشتیبانی، سخت‌افزار و سیستم‌های سازمانی. دارای تجربه عملی در مدیریت و پشتیبانی شبکه، سرورها، مجازی‌سازی، سیستم‌های سازمانی و زیرساخت‌های IT؛ همراه با تجربه طراحی و مدیریت وب‌سایت.</p>
                </section>
                <section className="resume-block">
                  <h2>مهارت‌های تخصصی</h2>
                  <div className="resume-skills-grid">
                    {skillGroups.map(([group, skills]) => (
                      <div className="resume-skill-group" key={group}>
                        <h3>{group}</h3>
                        <p>{skills.join(" • ")}</p>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="resume-block">
                  <h2>سوابق کاری</h2>
                  <div className="resume-experiences">
                    {experiences.map(([title, company, date, description], index) => (
                      <article className="resume-job" key={`${company}-${date}-${index}`}>
                        <div className="resume-job-heading">
                          <div><h3>{company}</h3><span>{title}</span></div>
                          <time>{date}</time>
                        </div>
                        <p>{description}</p>
                      </article>
                    ))}
                  </div>
                </section>
                <section className="resume-block">
                  <h2>دوره‌ها و آموزش‌ها</h2>
                  <ul className="resume-list">{courses.map(([code, description]) => <li key={code}><b>{code}</b> — {description}</li>)}</ul>
                </section>
                <section className="resume-block">
                  <h2>فعالیت‌های داوطلبانه</h2>
                  <ul className="resume-list">{volunteerActivities.map((activity, index) => <li key={index}><b>{activity.title}</b> — {activity.date}</li>)}</ul>
                </section>
              </main>
            </div>
            <footer className="resume-footer">
              <span>رامین فیاض‌زاده</span>
              <span>IT Specialist | Network &amp; Infrastructure</span>
            </footer>
          </div>
        </section>

        <footer>
          <div className="container footer-inner">
            <span>
              © 2026 رامین فیاض‌زاده — IT Specialist | Network &amp;
              Infrastructure
            </span>

            <span>Built for the web · fayyazzadeh.ir</span>
          </div>
        </footer>
      </main>
    </>
  );
}
