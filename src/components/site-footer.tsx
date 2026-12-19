"use client";

import {
  ArrowLeft,
  FileBadge2,
  Handshake,
  Heart,
  Info,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { Logo } from "@/components/site-header";
import { useAppNav, type ViewKey } from "@/components/app-nav";
import { useSiteContent } from "@/components/site-content-provider";
import { SERVICES } from "@/components/site-header";
import { SITE } from "@/lib/site-config";

const QUICK_LINKS: { view: ViewKey; label: string }[] = [
  { view: "triage", label: "پذیرش هوشمند" },
  { view: "symptom-guide", label: "راهنمای علائم" },
  { view: "doctors", label: "پزشکان" },
  { view: "online-visit", label: "ویزیت آنلاین" },
  { view: "account", label: "حساب کاربری من" },
  { view: "track", label: "پیگیری پرونده" },
  { view: "feedback", label: "نظرسنجی" },
  /* مورد ۱۵: صفحه درباره ما — از فوتر */
  { view: "about", label: "درباره ما" },
  /* همکاری پزشکان و درمانگاه‌ها با ما */
  { view: "partner", label: "همکاری با دکتر۲۴۷" },
];

/* برچسب پیش‌فرض هر خدمت برای ستون «خدمات ما» — عنوان از پنل ادمین خوانده می‌شود */
const SERVICE_DEFAULT_LABELS: Record<string, string> = Object.fromEntries(
  SERVICES.map((s) => [s.view, s.title])
) as Record<string, string>;

const SERVICE_LINKS: { view: ViewKey; label: string }[] = SERVICES.map((s) => ({
  view: s.view,
  label: s.title,
}));

export function SiteFooter() {
  /* مورد ۱۱ کاربر: همهٔ المان‌های فوتر از پنل ادمین قابل ویرایش است:
     عنوان ستون‌ها، برچسب و نمایش لینک‌های دسترسی سریع، برچسب خدمات،
     راه‌های تماس و خط کپی‌رایت پایین (شامل نام سازنده) */
  const t = useSiteContent();
  const nav = useAppNav();
  /* لینک‌های دسترسی سریع — برچسب و روشن‌خاموش هر کدام از پنل ادمین */
  const quickLinks = QUICK_LINKS.map((l) => ({
    ...l,
    label: t(`footer.quick.${l.view}.label`, l.label) || l.label,
    show: t(`footer.quick.${l.view}.show`, "on") === "on",
  })).filter((l) => l.show);
  const servicesTitle = t("footer.servicesTitle", "خدمات ما");
  const supportNote = t("footer.supportNote", "همه‌روزه از ساعت ۹ تا ۲۳");
  const makerCredit = t("footer.makerCredit", SITE.founderShort) || SITE.founderShort;
  const contactPhone = t("contact.phone", SITE.phoneFa);
  const contactEmail = t("contact.email", SITE.email);
  const contactAddress = t("contact.address", SITE.address);
  const workingHours = t("contact.workingHours", "پاسخ‌گویی ۲۴ ساعته، ۷ روز هفته");
  return (
    <footer className="mt-auto no-print">
      <div className="h-1.5 w-full bg-gradient-to-l from-teal-500 via-emerald-400 to-teal-500" />
      <div className="bg-card border-t">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
          {/* همکاری با دکتر247 — دعوت پزشکان و درمانگاه‌ها */}
          <button
            onClick={() => nav.navigate("partner")}
            className="group relative mb-6 flex w-full flex-col items-start gap-3 overflow-hidden rounded-[2rem] border border-amber-300/50 bg-gradient-to-l from-amber-500/[0.10] to-teal-500/[0.10] p-5 text-right transition-all duration-300 hover:border-amber-400/80 hover:shadow-lg hover:shadow-amber-500/10 sm:flex-row sm:items-center sm:gap-4 sm:p-6"
          >
            <div className="blob h-40 w-40 bg-amber-400/20 -top-8 -left-6" aria-hidden />
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-400 text-white shadow-xl shadow-amber-500/30 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
              <Handshake className="h-7 w-7" />
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 text-base font-black">
                همکاری با دکتر۲۴۷ — پزشک یا درمانگاه هستید؟
              </span>
              <span className="mt-1 block text-xs leading-6 text-muted-foreground">
                پذیرش هوشمند، پرونده آماده و نسخه الکترونیک؛ فرم همکاری را پر کنید تا با شما تماس بگیریم.
              </span>
            </span>
            {/* مورد ۸: دکمهٔ کپسولی درشت در موبایل هم دیده شود — تا همه بدانند باید کلیک کنند */}
            <span className="quick-start-pill relative inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-l from-amber-500 to-orange-500 px-4 py-3 text-sm font-black text-white shadow-md shadow-amber-500/30 transition-all group-hover:shadow-lg sm:w-auto sm:py-2 sm:text-xs">
              <Handshake className="h-4.5 w-4.5" />
              شروع همکاری
              <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            </span>
          </button>

          {/* مورد ۱۵: باکس بزرگ «درباره ما» حذف شد — کارت کوتاه دعوت به صفحه درباره ما */}
          <button
            onClick={() => nav.navigate("about")}
            className="group relative mb-12 flex w-full flex-col items-start gap-3 overflow-hidden rounded-[2rem] border border-primary/25 bg-gradient-to-l from-teal-600/[0.08] to-emerald-500/[0.08] p-5 text-right transition-all duration-300 hover:border-primary/50 hover:shadow-lg hover:shadow-teal-500/10 sm:flex-row sm:items-center sm:gap-4 sm:p-6"
          >
            <div className="blob h-40 w-40 bg-teal-400/20 -top-8 -left-6" aria-hidden />
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-400 text-white shadow-xl shadow-teal-500/30 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
              <Info className="h-7 w-7" />
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 text-base font-black">
                {t("footer.aboutTitle", "درباره Dr247 — ما کی هستیم؟")}
                <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-black text-primary">دکتر ۲۴۷</span>
              </span>
              <span className="mt-1 block text-xs leading-6 text-muted-foreground">
                {t("footer.aboutText", "بستر هوشمند سلامت؛ معنی ۲۴۷ و داستان ما را این‌جا بخوانید — یک کلیک کافی است.")}
              </span>
            </span>
            {/* مورد ۸: دکمهٔ کپسولی درشت در موبایل هم دیده شود — تا همه بدانند باید کلیک کنند */}
            <span className="quick-start-pill relative inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-l from-teal-600 to-emerald-500 px-4 py-3 text-sm font-black text-white shadow-md shadow-teal-500/30 transition-all group-hover:shadow-lg sm:w-auto sm:py-2 sm:text-xs">
              <Info className="h-4.5 w-4.5" />
              مشاهده
              <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            </span>
          </button>

          {/* مورد ۹: تیتر مستندات دکتر۲۴۷ — لینک به صفحهٔ یکتای گواهی‌ها و مجوزها */}
          <button
            onClick={() => nav.navigate("documents")}
            className="group mb-10 flex w-full items-center justify-between gap-3 rounded-[1.75rem] border border-emerald-300/40 bg-gradient-to-l from-emerald-500/[0.07] to-teal-500/[0.07] px-5 py-4 text-right transition-all duration-300 hover:border-emerald-400/70 hover:shadow-lg hover:shadow-emerald-500/10"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30 transition-transform duration-500 group-hover:scale-110">
                <FileBadge2 className="h-5.5 w-5.5" />
              </span>
              <span>
                <span className="block text-sm font-black sm:text-base">مستندات دکتر۲۴۷</span>
                <span className="mt-0.5 block text-[11px] leading-5 text-muted-foreground">
                  گواهی‌نامه‌ها، مجوزها و اسناد رسمی سامانه — با کلیک، صفحهٔ مستندات باز می‌شود
                </span>
              </span>
            </span>
            <ArrowLeft className="h-5 w-5 shrink-0 text-emerald-500 transition-transform duration-300 group-hover:-translate-x-1.5" />
          </button>

          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            {/* brand */}
            <div className="space-y-4">
              <Logo />
              <p className="text-sm leading-7 text-muted-foreground">
                دکتر ۲۴۷ همیشه آنلاین است؛ قبل از ویزیت، شرح‌حالت را با دقت می‌گیریم تا وقت تو و پزشک
                فقط برای درمان صرف شود — سلامتی‌ات، یک قرار همیشگی با ما.
              </p>
              <div className="flex items-center gap-2">
                {[
                  /* تغییر ۱۲ کاربر: دکمه‌های تماس فوتر واقعی شدند — تلفن، تلگرام و ایمیل */
                  { icon: Phone, label: "تماس تلفنی", href: `tel:${SITE.phone}` },
                  { icon: Send, label: "تلگرام پشتیبانی", href: "https://t.me/HajHadiFRZ" },
                  { icon: Mail, label: "ایمیل پشتیبانی", href: `mailto:${SITE.email}` },
                ].map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target={s.href.startsWith("http") ? "_blank" : undefined}
                    rel="noreferrer"
                    aria-label={s.label}
                    title={s.label}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border bg-background text-muted-foreground transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:bg-primary hover:text-white hover:shadow-lg hover:shadow-teal-500/30"
                  >
                    <s.icon className="h-4.5 w-4.5" />
                  </a>
                ))}
              </div>
            </div>

            {/* quick links */}
            <div>
              <h3 className="mb-4 font-bold">{t("footer.linksTitle", "دسترسی سریع")}</h3>
              <ul className="space-y-2.5 text-sm">
                {quickLinks.map((l) => (
                  <li key={l.view}>
                    <button
                      onClick={() => nav.navigate(l.view)}
                      className="group flex items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-primary/40 transition-all group-hover:w-3 group-hover:bg-primary" />
                      {l.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* services */}
            <div>
              <h3 className="mb-4 font-bold">{servicesTitle}</h3>
              <ul className="space-y-2.5 text-sm">
                {SERVICE_LINKS.map((l) => (
                  <li key={l.view}>
                    <button
                      onClick={() => nav.navigate(l.view)}
                      className="group flex items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-primary/40 transition-all group-hover:w-3 group-hover:bg-primary" />
                      {t(`footer.service.${l.view}.label`, SERVICE_DEFAULT_LABELS[l.view] ?? l.label) || SERVICE_DEFAULT_LABELS[l.view] || l.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* contact */}
            <div>
              <h3 className="mb-4 font-bold">{t("footer.contactTitle", "تماس با ما")}</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex items-center gap-2.5">
                  <Phone className="h-5 w-5 text-primary" />
                  <a href={`tel:${SITE.phone}`} className="font-bold transition-colors hover:text-primary" style={{ direction: "ltr" }}>
                    {contactPhone}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-5 w-5 text-primary" />
                  <span style={{ direction: "ltr" }}>{contactEmail}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="h-5 w-5 shrink-0 text-primary" />
                  {contactAddress}
                </li>
              </ul>
              <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-6 text-muted-foreground">
                <span className="font-bold text-foreground">پاسخ‌گویی پشتیبانی:</span> {supportNote}
              </div>
              <p className="mt-2 text-[10px] leading-5 text-muted-foreground/80">{workingHours}</p>
            </div>
          </div>
        </div>

        <div className="border-t py-5">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
            <p className="flex items-center gap-1.5">
              {t("footer.copyNote", "تمامی حقوق برای Dr247 محفوظ است. © ۱۴۰۵")}
            </p>
            <p className="flex items-center gap-1.5">
              ساخته‌شده با
              <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
              توسط
              <span style={{ direction: "ltr" }} className="font-black text-foreground">{makerCredit}</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
