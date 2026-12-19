"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SiteLoader } from "@/components/site-loader";
import { HomeView } from "@/components/views/home-view";
import { VisitRoomView } from "@/components/visit-room";

/* تغییر ۱۰ کاربر — ضدلگ: ویجت‌های کم‌اهمیت با dynamic import بعد از بقیهٔ سایت لود می‌شوند
   تا اولین رندر فقط برای خودِ سایت صرف شود، نه ویجت پشتیبانی/تبلیغ/راهنما */
const SupportWidget = dynamic(
  () => import("@/components/support-widget").then((m) => m.SupportWidget),
  { ssr: false }
);
const AdModal = dynamic(() => import("@/components/ad-banner").then((m) => m.AdModal), { ssr: false });
const WelcomeGuide = dynamic(() => import("@/components/welcome-guide").then((m) => m.WelcomeGuide), { ssr: false });
const InstallPrompt = dynamic(() => import("@/components/install-prompt").then((m) => m.InstallPrompt), { ssr: false });

import { DiscountBanner } from "@/components/discount-banner";
import { PanelBackdrop } from "@/components/panel-backdrop";
import { PwaRegister } from "@/components/pwa-register";
import { AppNavContext, type ViewKey } from "@/components/app-nav";
import { ServicesProvider, useServices, ComingSoonView } from "@/components/services-gate";
import { SiteContentProvider } from "@/components/site-content-provider";
import { ViewErrorBoundary } from "@/components/view-error-boundary";
import { runStorageReset } from "@/lib/storage-reset";

/* ویوهای سبک در بسته اصلی؛ ویوهای سنگین با dynamic import فقط وقتی لازم است لود می‌شوند
   (کاهش حجم اولیه و روان‌تر شدن اولین رندر — ضدلگ) */
const TriageView = dynamic(
  () => import("@/components/views/triage-view").then((m) => m.TriageView),
  { loading: () => <ViewFallback /> }
);
const BmiView = dynamic(
  () => import("@/components/views/bmi-view").then((m) => m.BmiView),
  { loading: () => <ViewFallback /> }
);
const ArticlesView = dynamic(
  () => import("@/components/views/articles-view").then((m) => m.ArticlesView),
  { loading: () => <ViewFallback /> }
);
const TipsView = dynamic(
  () => import("@/components/views/tips-view").then((m) => m.TipsView),
  { loading: () => <ViewFallback /> }
);
const LabView = dynamic(
  () => import("@/components/views/lab-view").then((m) => m.LabView),
  { loading: () => <ViewFallback /> }
);
const SymptomGuideView = dynamic(
  () => import("@/components/views/symptom-guide-view").then((m) => m.SymptomGuideView),
  { loading: () => <ViewFallback /> }
);
const HomeServicesView = dynamic(
  () => import("@/components/views/home-services-view").then((m) => m.HomeServicesView),
  { loading: () => <ViewFallback /> }
);
/* مورد ۱۷: صفحه اختصاصی هر خدمت پرستاری در منزل */
const NursingView = dynamic(
  () => import("@/components/views/nursing-view").then((m) => m.NursingView),
  { loading: () => <ViewFallback /> }
);
/* همکاری با دکتر ۲۴۷ — جذب پزشک و درمانگاه */
const PartnerView = dynamic(
  () => import("@/components/views/partner-view").then((m) => m.PartnerView),
  { loading: () => <ViewFallback /> }
);
/* خدمات روانکاوی و مشاوره — فرم ثبت اطلاعات و پیگیری تلفنی */
const CounselingView = dynamic(
  () => import("@/components/views/counseling-view").then((m) => m.CounselingView),
  { loading: () => <ViewFallback /> }
);
/* مستندات دکتر۲۴۷ — صفحهٔ یکتا با لینک فوتر (گواهی‌ها و مجوزها) */
const DocumentsView = dynamic(
  () => import("@/components/views/documents-view").then((m) => m.DocumentsView),
  { loading: () => <ViewFallback /> }
);
const BreathingView = dynamic(
  () => import("@/components/views/breathing-view").then((m) => m.BreathingView),
  { loading: () => <ViewFallback /> }
);
const DoctorsView = dynamic(
  () => import("@/components/views/doctors-view").then((m) => m.DoctorsView),
  { loading: () => <ViewFallback /> }
);
const OnlineVisitView = dynamic(
  () => import("@/components/views/online-visit-view").then((m) => m.OnlineVisitView),
  { loading: () => <ViewFallback /> }
);
/* صفحهٔ جداگانهٔ پزشکان هر تخصص — از چیپ‌های تخصص بخش ویزیت آنلاین (مورد ۱۱ کاربر) */
const SpecialtyDoctorsView = dynamic(
  () => import("@/components/views/specialty-doctors-view").then((m) => m.SpecialtyDoctorsView),
  { loading: () => <ViewFallback /> }
);
const MedOrderView = dynamic(
  () => import("@/components/views/med-order-view").then((m) => m.MedOrderView),
  { loading: () => <ViewFallback /> }
);
const FeedbackView = dynamic(
  () => import("@/components/views/feedback-view").then((m) => m.FeedbackView),
  { loading: () => <ViewFallback /> }
);
const TrackView = dynamic(
  () => import("@/components/views/track-view").then((m) => m.TrackView),
  { loading: () => <ViewFallback /> }
);
const AccountView = dynamic(
  () => import("@/components/views/account-view").then((m) => m.AccountView),
  { loading: () => <ViewFallback /> }
);
const DoctorAuthView = dynamic(
  () => import("@/components/views/doctor-auth-view").then((m) => m.DoctorAuthView),
  { loading: () => <ViewFallback /> }
);
const DoctorDashboardView = dynamic(
  () => import("@/components/views/doctor-dashboard-view").then((m) => m.DoctorDashboardView),
  { loading: () => <ViewFallback /> }
);
const AdminView = dynamic(
  () => import("@/components/views/admin-view").then((m) => m.AdminView),
  { loading: () => <ViewFallback /> }
);
/* مورد ۱۹: پنل حسابدار — کاملاً جدا از ادمین و پزشک */
const AccountantView = dynamic(
  () => import("@/components/views/accountant-view").then((m) => m.AccountantView),
  { loading: () => <ViewFallback /> }
);
/* پنل روانشناس/مشاور — رنگ و لودینگ اختصاصی، ورود با یوزر/رمز از ادمین */
const PsychDashboardView = dynamic(
  () => import("@/components/views/psych-dashboard-view").then((m) => m.PsychDashboardView),
  { loading: () => <ViewFallback /> }
);
/* اتاق تماس صوتی مشاور و مراجع */
const PsychRoomView = dynamic(
  () => import("@/components/views/psych-room-view").then((m) => m.PsychRoomView),
  { loading: () => <ViewFallback /> }
);
const ConsentView = dynamic(
  () => import("@/components/views/consent-view").then((m) => m.ConsentView),
  { loading: () => <ViewFallback /> }
);
const AboutView = dynamic(
  () => import("@/components/views/about-view").then((m) => m.AboutView),
  { loading: () => <ViewFallback /> }
);
const VerifyDocView = dynamic(
  () => import("@/components/views/verify-doc-view").then((m) => m.VerifyDocView),
  { loading: () => <ViewFallback /> }
);

function ViewFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="در حال بارگذاری" />
    </div>
  );
}

const VALID_VIEWS: ViewKey[] = [
  "home",
  "about",
  "triage",
  "bmi",
  "articles",
  "tips",
  "lab",
  "symptom-guide",
  "home-services",
  "nursing",
  "partner",
  "counseling",
  "documents",
  "breathing",
  "doctors",
  "online-visit",
  "specialty-doctors",
  "med-order",
  "feedback",
  "track",
  "account",
  "consent",
  "verify-doc",
  "visit-room",
  "doctor-dashboard",
  "admin",
  "accountant",
  "psych-dashboard",
  "psych-room",
];

/* مورد ۱۵: عنوان اختصاصی هر صفحه — هر ویو نام مربوط به خودش را دارد
   تا با آنلاین شدن سایت، صفحه‌ها با هم قاطی نشوند و SEO هر بخش درست باشد */
const VIEW_TITLES: Record<ViewKey, string> = {
  home: "دکتر ۲۴۷ | پذیرش هوشمند پزشکی با هوش مصنوعی",
  about: "درباره دکتر ۲۴۷ | پذیرش هوشمند پزشکی",
  triage: "پذیرش هوشمند | دکتر ۲۴۷",
  bmi: "محاسبه BMI و چاقی | دکتر ۲۴۷",
  articles: "مقالات سلامت | دکتر ۲۴۷",
  tips: "نکات سلامت | دکتر ۲۴۷",
  lab: "تحلیل هوشمند آزمایش | دکتر ۲۴۷",
  "symptom-guide": "راهنمای علائم بیماری | دکتر ۲۴۷",
  "home-services": "خدمات درمانی در منزل | دکتر ۲۴۷",
  nursing: "پرستاری در منزل | دکتر ۲۴۷",
  partner: "همکاری با دکتر ۲۴۷ | پزشکان و درمانگاه‌ها",
  counseling: "خدمات روانکاوی و مشاوره | دکتر ۲۴۷",
  documents: "مستندات و گواهی‌های دکتر۲۴۷ | دکتر ۲۴۷",
  breathing: "تمرین تنفس آرام | دکتر ۲۴۷",
  doctors: "پزشکان و پیش ویزیت آنلاین | دکتر ۲۴۷",
  "online-visit": "ویزیت آنلاین از خانه | دکتر ۲۴۷",
  "specialty-doctors": "پزشکان تخصص | دکتر ۲۴۷",
  "med-order": "سفارش دارو و تحویل در منزل | دکتر ۲۴۷",
  feedback: "نظرسنجی بیماران | دکتر ۲۴۷",
  track: "پیگیری پرونده و سفارش دارو | دکتر ۲۴۷",
  account: "حساب کاربری بیمار | دکتر ۲۴۷",
  consent: "رضایت‌نامه آگاهانه ویزیت | دکتر ۲۴۷",
  "verify-doc": "استعلام اصالت سند | دکتر ۲۴۷",
  "visit-room": "اتاق تماس صوتی/تصویری | دکتر ۲۴۷",
  "doctor-auth": "درگاه ورود پزشکان | دکتر ۲۴۷",
  "doctor-dashboard": "داشبورد پزشک | دکتر ۲۴۷",
  admin: "پنل مدیریت سیستم | دکتر ۲۴۷",
  accountant: "پنل حسابداری | دکتر ۲۴۷",
  "psych-dashboard": "پنل مشاور و روانشناس | دکتر ۲۴۷",
  "psych-room": "اتاق گفت‌وگوی صوتی مشاوره | دکتر ۲۴۷",
};

/** لینک‌های پنل‌ها — کوتاه و مخفی (خواست صاحب سایت):
 *  /?view=rxk42  یا  /?view=doctor     → درگاه ورود پزشکان
 *  /?view=hq7mk  یا  /?view=admin      → پنل مدیریت
 *  /?view=zb3dw  یا  /?view=accountant → پنل حسابداری
 *  ← اصلاح باگ: کد مخفیِ مستندشده (hq7mk/rxk42/zb3dw) قبلاً در اپ پذیرفته نمی‌شد
 *    و کاربر با همان لینک به صفحهٔ اصلی می‌افتاد؛ حالا هر دو شکل کار می‌کنند.
 *  امنیت ورود با یوزر و پسورد هر پنل جداگانه تأمین می‌شود.
 *  برای تغییر، فقط همین سه ثابت را عوض کنید (و لینک‌های پنل مدیریت را هم به‌روز کنید). */
const DOCTOR_PANEL_SECRETS = ["rxk42", "doctor"];
const ADMIN_PANEL_SECRETS = ["hq7mk", "admin"];
/* مورد ۱۹: لینک پنل حسابدار */
const ACCOUNTANT_PANEL_SECRETS = ["zb3dw", "accountant"];
/* لینک مخفی پنل روانشناس/مشاور */
const PSYCH_PANEL_SECRETS = ["pb8qs", "psych"];

/** views rendered fully standalone — no site header/footer at all */
const STANDALONE_VIEWS: ViewKey[] = ["doctor-auth", "doctor-dashboard", "admin", "accountant", "visit-room", "psych-dashboard", "psych-room"];
/** views rendered without footer for an immersive experience */
const NO_FOOTER_VIEWS: ViewKey[] = ["triage", "doctor-dashboard", "breathing"];

export function Dr247App() {
  /* دروازهٔ خدمات: وضعیت فعال/غیرفعال هر خدمت از پنل ادمین اینجا یک‌بار
     بارگذاری می‌شود و کل اپ (منو، کارت‌ها، صفحات) از آن استفاده می‌کنند */
  return (
    <ServicesProvider>
      {/* سایت تک‌زبانهٔ فارسی است — ویجت ترجمهٔ گوگل طبق خواست کاربر کلاً حذف شد */}
      <SiteContentProvider>
        <Dr247AppInner />
      </SiteContentProvider>
    </ServicesProvider>
  );
}

/* ---------- مورد ۱۰ کاربر: ردیابی بازدید صفحات ----------
   با هر جابه‌جایی بین صفحه‌ها، یک رکورد سبک برای آمار بازدید ثبت می‌شود؛
   سرور خودش دستگاه (اندروید/آیفون/ویندوز/…) و روز را تعیین می‌کند.
   آمار دقیق‌تر (خواست ۲ کاربر):
   - visitorId: شناسهٔ ناشناس و تصادفی در localStorage — هیچ اطلاعات شخصی ندارد
     و فقط برای شمردن «بازدیدکننده یکتا» و «جدید/بازگشتی» است.
   - referrer : منبع ورود؛ اولین صفحهٔ نشست، آدرس صفحهٔ قبلیِ بیرونی
     (گوگل/اینستاگرام/…) یا «direct» است و جابه‌جایی‌های بعدی «internal» می‌شوند.
   ارسال با keepalive تا حتی هنگام بستن تب هم رکورد ثبت شود و
   هیچ خطایی تجربهٔ کاربر را خراب نکند. */

/** شناسهٔ ناشناس مرورگر — یک‌بار ساخته و برای همیشه در localStorage می‌ماند */
function ensureVisitorId(): string {
  try {
    const KEY = "dr247_visitor_id";
    let id = localStorage.getItem(KEY);
    if (!id || !/^[a-zA-Z0-9-]{8,64}$/.test(id)) {
      id = crypto.randomUUID ? crypto.randomUUID() : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return ""; /* مرورگر اجازهٔ localStorage نمی‌دهد — آمار بدون شناسه ادامه می‌دهد */
  }
}

/** منبع ورود نشست — فقط بار اول هر نشست محاسبه و در sessionStorage می‌ماند */
function sessionReferrer(firstVisitOfSession: boolean): string {
  try {
    const KEY = "dr247_referrer";
    if (firstVisitOfSession) {
      const doc = document.referrer ?? "";
      let ref = "direct";
      if (doc.startsWith("http")) {
        try {
          const host = new URL(doc).hostname;
          /* اگر صفحهٔ قبلی خودِ سایت است، یعنی ورود داخل سایت است */
          ref = host === window.location.hostname ? "internal" : host.replace(/^www\./, "");
        } catch {
          ref = "direct";
        }
      }
      sessionStorage.setItem(KEY, ref);
      return ref;
    }
    return sessionStorage.getItem(KEY) ?? "internal";
  } catch {
    return "";
  }
}

function VisitTracker({ view }: { view: ViewKey }) {
  const firstRef = useRef(true);
  useEffect(() => {
    /* اولین بازدید کمی بعد از نشستن صفحه ثبت شود تا با لود اولیه رقابت نکند؛
       جابه‌جایی‌های بعدی فوری ثبت می‌شوند */
    const isFirst = firstRef.current;
    const delay = isFirst ? 2500 : 300;
    firstRef.current = false;
    const t = setTimeout(() => {
      try {
        const path = `${window.location.pathname}${window.location.search}`.slice(0, 120);
        fetch("/api/track/visit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            view,
            path,
            visitorId: ensureVisitorId(),
            referrer: sessionReferrer(isFirst),
          }),
          keepalive: true,
        }).catch(() => {});
      } catch {
        /* ردیابی هرگز نباید سایت را خراب کند */
      }
    }, delay);
    return () => clearTimeout(t);
  }, [view]);
  return null;
}

function Dr247AppInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isEnabled, serviceOf } = useServices();

  const params = useMemo(() => {
    const obj: Record<string, string> = {};
    searchParams.forEach((v, k) => {
      obj[k] = v;
    });
    return obj;
  }, [searchParams]);

  const current: ViewKey = useMemo(() => {
    const v = params.view ?? "";
    if (DOCTOR_PANEL_SECRETS.includes(v)) return "doctor-auth";
    if (ADMIN_PANEL_SECRETS.includes(v)) return "admin";
    if (ACCOUNTANT_PANEL_SECRETS.includes(v)) return "accountant";
    if (PSYCH_PANEL_SECRETS.includes(v)) return "psych-dashboard";
    const view = v as ViewKey;
    return view && VALID_VIEWS.includes(view) ? view : "home";
  }, [params.view]);

  const navigate = useCallback(
    (view: ViewKey, extra?: Record<string, string>) => {
      /* دروازهٔ خدمات — خواست صاحب سایت: خدمتِ خاموش با پیام «به‌زودی» بسته می‌شود */
      const svc = serviceOf(view);
      if (svc && !isEnabled(view)) {
        toast.info(`«${svc.label}» به‌زودی فعال می‌شود`, {
          description: "این خدمت در حال بررسی و فعال‌سازی است — کمی صبور باشید.",
        });
        return;
      }
      const sp = new URLSearchParams();
      if (view !== "home") sp.set("view", view);
      if (extra) {
        for (const [k, v] of Object.entries(extra)) sp.set(k, v);
      }
      const qs = sp.toString();
      router.push(qs ? `/?${qs}` : "/", { scroll: true });
    },
    [router, isEnabled, serviceOf]
  );

  const nav = useMemo(
    () => ({ current, params, navigate }),
    [current, params, navigate]
  );

  const standalone = STANDALONE_VIEWS.includes(current);
  const showFooter = !standalone && !NO_FOOTER_VIEWS.includes(current);

  /* مورد ۱۵: با هر جابه‌جایی، عنوان تب مرورگر هم نام همان صفحه را می‌گیرد */
  useEffect(() => {
    document.title = VIEW_TITLES[current] ?? VIEW_TITLES.home;
  }, [current]);

  /* تغییر ۹ کاربر: پاک‌سازی خودکار داده‌های قدیمی مرورگر — با اولین بارگذاری
     هر نسخهٔ جدید، کلیدهای localStorage و کش‌های نسخهٔ قبل حذف می‌شوند تا
     سایت روی «هر مرورگری» با دادهٔ تازه بالا بیاید (رفع روانکاوی روی ویندوز) */
  useEffect(() => {
    runStorageReset();
  }, []);

  /* تغییر ۱۰ کاربر — ضدلگ جابه‌جایی: بعد از آماده‌شدن صفحهٔ اصلی (وقتی CPU بیکار است)
     صفحه‌های پرمراجعه از قبل «پیش‌لود» می‌شوند تا باز کردن‌شان بعداً فوری باشد */
  useEffect(() => {
    const idle = (fn: () => void) => {
      if (typeof window === "undefined") return;
      const w = window as unknown as { requestIdleCallback?: (cb: () => void) => number };
      if (typeof w.requestIdleCallback === "function") {
        w.requestIdleCallback(() => fn());
      } else {
        window.setTimeout(fn, 2500);
      }
    };
    idle(() => {
      void Promise.all([
        import("@/components/views/triage-view"),
        import("@/components/views/online-visit-view"),
        import("@/components/views/lab-view"),
        import("@/components/views/track-view"),
        import("@/components/views/account-view"),
      ]).catch(() => {});
    });
  }, []);

  /* ← اصلاح باگ اسکرول: در Next.js وقتی فقط query عوض می‌شود (/?view=x → /?view=y)
     صفحهٔ یکسان می‌ماند و router خودش به بالا نمی‌برد؛ پس خودمان روی هر تغییر ویو
     اسکرول را به ابتدای صفحه می‌بریم (خواستهٔ صاحب سایت — مورد ۶ کاربر)
     مورد ۱۰ کاربر: روی «هر» تغییر پارامتر (view یا extra یا code) هم صفحه از ابتدا
     نمایش داده شود تا کاربر هیچ‌وقت وسط صفحهٔ قبلی رها نشود. */
  const paramsKey = JSON.stringify(params);
  const lastNavKey = useRef<string | null>(null);
  useEffect(() => {
    if (lastNavKey.current === null) {
      /* اولین بارگذاری صفحه — ورود با لینک عمیق؛ جایی که مرورگر گذاشته بماند */
      lastNavKey.current = paramsKey;
      return;
    }
    if (lastNavKey.current !== paramsKey) {
      lastNavKey.current = paramsKey;
      try {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      } catch {
        window.scrollTo(0, 0);
      }
    }
  }, [paramsKey]);

  /* بک‌گراند متحرک اختصاصی: پنل پزشک / پنل مدیریت / پنل حسابدار / پنل مشاور / بخش‌های بیمار */
  const backdrop: "doctor" | "admin" | "accountant" | "psychologist" | "patient" | null = standalone
    ? current === "admin"
      ? "admin"
      : current === "accountant"
        ? "accountant"
        : current === "psych-dashboard" || current === "psych-room"
          ? "psychologist"
          : "doctor"
    : current !== "home"
      ? "patient"
      : null;

  return (
    <AppNavContext.Provider value={nav}>
      {/* بهینه‌سازی انیمیشن: اگر کاربر در سیستم‌عامل «کاهش حرکت» را فعال کرده باشد
          تمام انیمیشن‌های motion به‌صورت خودکار به انیمیشن ساده opacity تبدیل می‌شوند */}
      <MotionConfig reducedMotion="user">
      <SiteLoader />
      {/* مورد ۱۱ + ۱۳ کاربر: قابلیت اپ‌شدن + مانیفست اختصاصی هر پنل */}
      <PwaRegister view={current} />
      {/* مورد ۱۰ کاربر: ثبت آمار بازدید هر صفحه */}
      <VisitTracker view={current} />
      {/* خواست ۹ کاربر: پیشنهاد نصب اپ روی موبایل و ویندوز */}
      <InstallPrompt view={current} />
      {backdrop && <PanelBackdrop variant={backdrop} />}
      {/* مورد ۲ کاربر: ورود نرم سایت بعد از لودینگ — کل صفحه با افکت آرام بالا می‌آید */}
      <div className="dr247-entrance flex min-h-screen flex-col">
        {!standalone && <SiteHeader />}
        {/* مورد ۶: بنر زیبای کدهای تخفیف فعال — کل بخش بیماران، با دکمه کپی */}
        {!standalone && <DiscountBanner />}
        <main className={standalone ? "flex flex-1 flex-col" : "flex-1"}>
          <AnimatePresence mode="wait">
            <motion.div
              key={current}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={standalone ? "flex min-h-screen flex-1 flex-col" : ""}
            >
              {/* دروازهٔ خدمات — خدمتِ خاموش حتی با لینک مستقیم به صفحهٔ «به‌زودی» می‌رسد */}
              {!isEnabled(current) && serviceOf(current) ? (
                <ComingSoonView label={serviceOf(current)!.label} />
              ) : (
                <ViewErrorBoundary label={VIEW_TITLES[current]?.split(" | ")[0]}>
              {current === "home" && <HomeView />}
              {current === "about" && <AboutView />}
              {current === "triage" && (
                <TriageView
                  doctorSlug={params.doctor}
                  clinicCode={params.clinic}
                  /* مورد ۵: مسیر ورود بیمار — ?view=triage&kind=online یعنی ویزیت آنلاین غیرحضوری */
                  visitKind={params.kind === "online" ? "online" : params.kind === "inperson" ? "inperson" : undefined}
                />
              )}
              {current === "bmi" && <BmiView />}
              {current === "articles" && <ArticlesView />}
              {current === "tips" && <TipsView />}
              {current === "lab" && <LabView />}
              {current === "symptom-guide" && <SymptomGuideView />}
              {current === "home-services" && <HomeServicesView />}
              {current === "nursing" && <NursingView />}
              {current === "partner" && <PartnerView />}
              {current === "counseling" && <CounselingView />}
              {current === "documents" && <DocumentsView />}
              {current === "breathing" && <BreathingView />}
              {current === "doctors" && <DoctorsView />}
              {current === "online-visit" && <OnlineVisitView />}
              {current === "specialty-doctors" && (
                <SpecialtyDoctorsView specialty={params.specialty ?? ""} />
              )}
              {current === "med-order" && <MedOrderView />}
              {current === "feedback" && <FeedbackView />}
              {current === "track" && <TrackView initialCode={params.code} />}
              {current === "account" && <AccountView />}
              {current === "consent" && <ConsentView />}
              {current === "verify-doc" && (
                <VerifyDocView kind={params.kind ?? "referral"} number={params.n ?? ""} />
              )}
              {current === "visit-room" && <VisitRoomView code={params.code} />}
              {current === "doctor-auth" && <DoctorAuthView />}
              {current === "doctor-dashboard" && <DoctorDashboardView />}
              {current === "admin" && <AdminView />}
              {current === "accountant" && <AccountantView />}
              {current === "psych-dashboard" && <PsychDashboardView />}
              {current === "psych-room" && <PsychRoomView code={params.code ?? ""} side={params.side} />}
                </ViewErrorBoundary>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
        {showFooter && <SiteFooter />}
      </div>
      {/* ویجت شناور پشتیبانی — همه ویوها به‌جز پنل‌های مدیریتی */}
      {!standalone && <SupportWidget />}
      {/* مورد ۳ کاربر: تبلیغ مودال وسطِ دید کاربر — در هر صفحهٔ سایت که کاربر همین‌حا هست
          نمایش داده می‌شود (بدون اسکرول)؛ فقط پنل‌های مدیریتی استثنا هستند */}
      {!standalone && <AdModal />}
      {/* مورد ۸: راهنمای گرافیکی اولین ورود — فقط برای بخش بیماران */}
      {!standalone && <WelcomeGuide />}
      </MotionConfig>
    </AppNavContext.Provider>
  );
}
