"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Building2, Brain, Calculator, Cross, ShieldCheck, Smartphone, Stethoscope } from "lucide-react";
import { PocketDoctorMark } from "@/components/site-header";
import { toFaDigits } from "@/lib/types";

/**
 * Full-screen initial loading screen — چهار نسخه اختصاصی:
 *  • بیمار (پیش‌فرض): لوگوی برند + ECG + سبز/فیروزه‌ای
 *  • پزشک : پالت نیلی/آبی پزشکی + پیام خوش‌آمد + پیام‌های وضعیت پرونده‌ای
 *  • ادمین : پالت بنفش/ذغالی + پیام خوش‌آمد + پیام‌های وضعیت مدیریتی
 *  • حسابدار (مورد ۱۹): پالت طلایی/کهربایی + ربات با ماشین‌حساب بزرگ در دست
 */

type LoaderVariant = "patient" | "doctor" | "admin" | "accountant" | "psychologist";

const DOCTOR_STATUS = [
  "در حال اتصال امن به درمانگاه…",
  "همگام‌سازی پرونده‌های بیماران…",
  "آماده‌سازی شرح‌حال‌های هوشمند…",
  "چیدن صف ویزیت امروز…",
  "تقریباً آماده‌اید، دکتر!",
];

const ADMIN_STATUS = [
  "در حال اتصال به مرکز فرماندهی…",
  "بازیابی فهرست درمانگاه‌ها…",
  "همگام‌سازی پزشکان و شیفت‌ها…",
  "بررسی سلامت سامانه…",
  "پنل مدیریت آماده است!",
];

/* مورد ۱۹: پیام‌های وضعیت حسابدار */
const ACCOUNTANT_STATUS = [
  "باز کردن دفتر حساب…",
  "جمع‌زدن فاکتورهای امروز…",
  "مرتب‌سازی ریزحساب‌های دارو و پیک…",
  "چیدن پرونده مالی پرسنل…",
  "دفتر حساب آماده است!",
];

const ACCOUNTANT_WELCOME = "به دفتر حساب خوش آمدید 🧮";

/* مورد ۶ کاربر: لودینگ اختصاصی پنل روانشناس/مشاور — رنگ و پیام جدا از سایت اصلی */
const PSYCH_STATUS = [
  "باز کردن اتاق گفت‌وگوی امن…",
  "آماده‌سازی پروندهٔ مراجعان…",
  "همگام‌سازی جلسات مشاوره…",
  "تنظیم فضای آرام و امن…",
  "پنل مشاور آماده است!",
];

const PSYCH_WELCOME = "به پنل گفت‌وگوی امن خوش آمدید 💜";

const PATIENT_STATUS = [
  "روشن‌کردن دکتر ۲۴۷…",
  "آماده‌سازی پذیرش هوشمند…",
  "کمی صبر کن، داریم می‌رسیم…",
];

const DOCTOR_WELCOME = "به خونه خودت خوش اومدی، دکتر! 👨‍⚕️";
const ADMIN_WELCOME = "به اتاق فرمان سیستم خوش آمدید 👑";

function detectVariant(): LoaderVariant {
  if (typeof window === "undefined") return "patient";
  const v = new URLSearchParams(window.location.search).get("view") ?? "";
  if (v === "doctor-auth" || v === "doctor-dashboard" || v === "doctor" || v === "rxk42") return "doctor";
  if (v === "admin" || v === "hq7mk") return "admin";
  if (v === "accountant" || v === "zb3dw") return "accountant";
  /* مورد ۶ کاربر: پنل روانشناس/مشاور — لودینگ با رنگ اختصاصی جدا از سایت اصلی */
  if (v === "psych-dashboard" || v === "psych-room" || v === "psych" || v === "pb8qs") return "psychologist";
  return "patient";
}

/* ---------- ربات کوچک پزشکی — لباس سفارد با کلاهک، دستی که سلام می‌کند ----------
 * کنار آیکون موبایل در صفحه لودینگ ظاهر می‌شود؛ پالت هر پنل را می‌گیرد.
 * کاملاً CSS/SVG است (بدون فایل GIF) تا سبک و روان باشد.
 */
function MedRobot({ variant }: { variant: LoaderVariant }) {
  const isDoctor = variant === "doctor";
  const isAdmin = variant === "admin";
  const isAccountant = variant === "accountant";
  const isPsych = variant === "psychologist";
  const tone = isDoctor
    ? {
        body: "bg-gradient-to-br from-indigo-500 to-sky-500",
        head: "border-sky-400/70 bg-white",
        arm: "bg-sky-500",
        cap: "bg-sky-500",
        eye: "bg-sky-600",
        glow: "shadow-[0_8px_24px_oklch(0.6_0.14_250/45%)]",
      }
    : isAdmin
      ? {
          body: "bg-gradient-to-br from-violet-600 to-fuchsia-500",
          head: "border-violet-400/70 bg-white",
          arm: "bg-violet-500",
          cap: "bg-violet-500",
          eye: "bg-violet-600",
          glow: "shadow-[0_8px_24px_oklch(0.55_0.18_300/45%)]",
        }
      : isAccountant
        ? {
            body: "bg-gradient-to-br from-amber-500 to-yellow-500",
            head: "border-amber-400/70 bg-white",
            arm: "bg-amber-500",
            cap: "bg-amber-500",
            eye: "bg-amber-600",
            glow: "shadow-[0_8px_24px_oklch(0.68_0.15_80/45%)]",
          }
        : isPsych
          ? {
              body: "bg-gradient-to-br from-rose-500 to-pink-500",
              head: "border-rose-400/70 bg-white",
              arm: "bg-rose-500",
              cap: "bg-rose-500",
              eye: "bg-rose-600",
              glow: "shadow-[0_8px_24px_oklch(0.62_0.19_350/45%)]",
            }
          : {
              body: "bg-gradient-to-br from-teal-500 to-emerald-400",
              head: "border-teal-400/70 bg-white",
              arm: "bg-teal-500",
              cap: "bg-teal-500",
              eye: "bg-teal-600",
              glow: "shadow-[0_8px_24px_oklch(0.62_0.1_184/45%)]",
            };

  return (
    <motion.div
      className="relative h-[4.6rem] w-14"
      animate={{ y: [0, -7, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      aria-hidden
    >
      {/* آنتن با نشان پزشکی */}
      <span className={`absolute top-0 right-1/2 flex h-4 w-4 translate-x-1/2 items-center justify-center rounded-full ${tone.cap} text-white shadow-sm`}>
        <Cross className="h-2.5 w-2.5" strokeWidth={3} />
      </span>
      <span className="absolute top-3 right-1/2 h-1.5 w-px translate-x-1/2 bg-border" />

      {/* سر ربات — با دو چشم و لبخند مینیمال */}
      <motion.div
        className={`absolute top-4 right-1/2 flex h-9 w-12 translate-x-1/2 items-center justify-center gap-1.5 rounded-[0.85rem] border-2 ${tone.head} ${tone.glow}`}
        animate={{ rotate: [0, -2, 2, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <motion.span
          className={`h-1.5 w-1.5 rounded-full ${tone.eye}`}
          animate={{ scaleY: [1, 1, 0.15, 1, 1] }}
          transition={{ duration: 3.2, repeat: Infinity, times: [0, 0.42, 0.5, 0.58, 1] }}
        />
        <span className="mb-1 h-px w-3 rounded-full bg-slate-300" />
        <motion.span
          className={`h-1.5 w-1.5 rounded-full ${tone.eye}`}
          animate={{ scaleY: [1, 1, 0.15, 1, 1] }}
          transition={{ duration: 3.2, repeat: Infinity, times: [0, 0.42, 0.5, 0.58, 1] }}
        />
      </motion.div>

      {/* بدن با لباس پزشکی — جیب و صلیب */}
      <div className={`absolute bottom-0 right-1/2 flex h-9 w-11 translate-x-1/2 items-center justify-center rounded-xl ${tone.body}`}>
        <span className="absolute inset-x-2 top-1.5 h-px bg-white/40" />
        <span className="flex h-4 w-4 items-center justify-center rounded-md bg-white/90 text-slate-600">
          <Cross className="h-2.5 w-2.5" strokeWidth={3} />
        </span>
      </div>

      {/* مورد ۱۹ — حسابدار: دست به سوی کاربر با ماشین‌حساب کمی بزرگ */}
      {isAccountant ? (
        <>
          <motion.span
            className={`absolute -right-1 top-[3.2rem] h-5 w-1.5 origin-top rounded-full ${tone.arm}`}
            style={{ rotate: -35 }}
          />
          <motion.div
            className="absolute -right-7 top-[4.3rem] flex h-[2.6rem] w-[2.2rem] flex-col items-center justify-start gap-1 rounded-lg border-2 border-amber-500/70 bg-gradient-to-b from-slate-100 to-amber-50 pt-1 shadow-[0_6px_18px_rgba(245,158,11,0.35)] dark:from-slate-200 dark:to-amber-100"
            animate={{ y: [0, -4, 0], rotate: [0, -3, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          >
            {/* نمایشگر ماشین‌حساب */}
            <span className="h-1.5 w-4 rounded-[2px] bg-slate-700" />
            {/* دکمه‌ها */}
            <span className="grid grid-cols-3 gap-[2px]">
              {Array.from({ length: 9 }).map((_, i) => (
                <span key={i} className="h-[3px] w-[3px] rounded-[1px] bg-slate-500" />
              ))}
            </span>
          </motion.div>
          {/* دست سمت دیگر — آرام کنار بدن */}
          <span className="absolute -left-1.5 top-[3.4rem] h-5 w-1.5 rounded-full bg-slate-300" />
        </>
      ) : (
        <>
          {/* دست سلام‌کننده — چرخش از شانه */}
          <motion.span
            className={`absolute -right-1.5 top-[3.4rem] h-5 w-1.5 rounded-full ${tone.arm}`}
            style={{ transformOrigin: "top center", rotate: -8 }}
            animate={{ rotate: [-8, -52, -20, -52, -8] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="absolute -bottom-1 right-1/2 h-2 w-2 translate-x-1/2 rounded-full bg-white ring-1 ring-black/10" />
          </motion.span>
          {/* دست سمت دیگر — آرام کنار بدن */}
          <span className="absolute -left-1.5 top-[3.4rem] h-5 w-1.5 rounded-full bg-slate-300" />
        </>
      )}
    </motion.div>
  );}

export function SiteLoader() {
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  /* خروج نرم لودر (مورد ۲ کاربر): بعد از اتمام، صفحه با محو تدریجی + بلور جمع می‌شود
     تا سایت «یکو نپرد» توی صفحه — با افکت آرام بالا می‌آید */
  const [closing, setClosing] = useState(false);
  /* در سرور همیشه بیمار است؛ بعد از mount واقعی تشخیص داده می‌شود (بدون mismatch) */
  const [variant, setVariant] = useState<LoaderVariant>("patient");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setVariant(detectVariant());
      setMounted(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  /* شروع افکت خروج لودر — فقط یک بار.
     تغییر ۱۰ کاربر: در کنار انیمیشن، یک تایمر ساده هم می‌گذاریم تا حتی اگر
     موتور انیمیشن در مرورگری تأخیر یا توقف داشت، لودر «حتماً» بعد از ~۰.۷
     ثانیه بسته شود و صفحه هرگز پشت لودر گیر نکند. */
  const beginClosing = () => {
    setClosing((c) => {
      if (c) return c;
      setTimeout(() => {
        revealApp();
        setDone(true);
      }, 700);
      return true;
    });
  };

  /* نمایان‌کردن صفحه زیر لودر — با افکت ورود نرم (کلاس روی html) */
  const revealApp = () => {
    try {
      const root = document.documentElement;
      root.classList.remove("dr247-boot");
      root.classList.add("dr247-reveal");
    } catch {
      /* بدون خطا */
    }
  };

  /* فیکس اطمینان: اگر همین اولِ کار تب «پنهان» باشد (باز شدن در تب پس‌زمینه،
     محیط‌های تست/هتل‌آواتار، مرورگرهایی که صفحه را occluded می‌کنند) لودر اصلاً
     نمایش داده نمی‌شود — کاربر وقتی به تب برگردد سایت آماده است و هیچ‌وقت
     پشت صفحهٔ سفید گیر نمی‌کند */
  useEffect(() => {
    const check = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        revealApp();
        setDone(true);
      }
    };
    /* با setTimeout — setState همزمان داخل بدنهٔ effect انجام نمی‌شود */
    const t = setTimeout(check, 0);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", check);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const start = Date.now();
    const DURATION = variant === "patient" ? 650 : 900; // ms — ضدلگ: لودر هرگز مانع اصلی نمی‌شود
    /* فیکس اطمینان: اگر مرورگر rAF را برای مدتی متوقف کند (تب پس‌زمینه، بعضی
       مرورگرهای اندروید قدیمی، محیط headless)، تایمر کمکی لودر را می‌بندد */
    const safety = setTimeout(() => beginClosing(), 6000);
    /* تغییر ۱۰ کاربر — تایمر بر پایه setInterval به‌جای requestAnimationFrame:
       در همهٔ مرورگرها حتی وقتی rAF برای لحظه‌ای متوقف است، لودر حتماً در
       زمان مقرر بسته می‌شود و صفحه هیچ‌وقت پشت لودر گیر نمی‌کند */
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / DURATION);
      /* ease-out so the number climbs fast then settles */
      const eased = 1 - Math.pow(1 - t, 2.2);
      setProgress(Math.round(eased * 100));
      if (t >= 1) {
        clearInterval(timer);
        clearTimeout(safety);
        setTimeout(() => beginClosing(), 200);
      }
    };
    const timer = setInterval(tick, 60);
    return () => {
      clearInterval(timer);
      clearTimeout(safety);
    };
  }, [variant]);

  /* متن وضعیت متناسب با درصد لودینگ */
  const status = mounted
    ? variant === "doctor"
      ? DOCTOR_STATUS[Math.min(DOCTOR_STATUS.length - 1, Math.floor((progress / 100) * DOCTOR_STATUS.length))]
      : variant === "admin"
        ? ADMIN_STATUS[Math.min(ADMIN_STATUS.length - 1, Math.floor((progress / 100) * ADMIN_STATUS.length))]
        : variant === "accountant"
          ? ACCOUNTANT_STATUS[Math.min(ACCOUNTANT_STATUS.length - 1, Math.floor((progress / 100) * ACCOUNTANT_STATUS.length))]
          : variant === "psychologist"
            ? PSYCH_STATUS[Math.min(PSYCH_STATUS.length - 1, Math.floor((progress / 100) * PSYCH_STATUS.length))]
            : PATIENT_STATUS[Math.min(PATIENT_STATUS.length - 1, Math.floor((progress / 100) * PATIENT_STATUS.length))]
    : "";

  const isDoctor = variant === "doctor";
  const isAdminPanel = variant === "admin";
  const isAccountant = variant === "accountant";
  const isPsych = variant === "psychologist";

  /* پالت رنگی هر پنل */
  const palette = isDoctor
    ? {
        blobs: ["bg-indigo-500/25", "bg-sky-400/20", "bg-cyan-300/15"],
        ring: "border-sky-500/30",
        ring2: "border-indigo-500/30",
        dash: "border-sky-400/40",
        tile: "from-indigo-600 via-sky-600 to-sky-500",
        bar: "from-indigo-500 to-sky-400",
        glow: "0 22px 54px oklch(0.55 0.16 255 / 55%)",
        ecgStops: ["#818cf8", "#38bdf8", "#34d399"],
      }
    : isAdminPanel
      ? {
          blobs: ["bg-violet-500/25", "bg-fuchsia-400/15", "bg-slate-400/15"],
          ring: "border-violet-500/30",
          ring2: "border-fuchsia-500/30",
          dash: "border-violet-400/40",
          tile: "from-violet-600 via-purple-600 to-fuchsia-500",
          bar: "from-violet-500 to-fuchsia-400",
          glow: "0 22px 54px oklch(0.5 0.2 300 / 55%)",
          ecgStops: ["#a78bfa", "#e879f9", "#38bdf8"],
        }
      : isAccountant
        ? {
            blobs: ["bg-amber-500/25", "bg-yellow-400/15", "bg-emerald-400/15"],
            ring: "border-amber-500/30",
            ring2: "border-yellow-500/30",
            dash: "border-amber-400/40",
            tile: "from-amber-600 via-yellow-500 to-emerald-500",
            bar: "from-amber-500 to-yellow-400",
            glow: "0 22px 54px oklch(0.68 0.15 80 / 55%)",
            ecgStops: ["#fbbf24", "#facc15", "#34d399"],
          }
        : /* مورد ۶ کاربر: پالت اختصاصی پنل روانشناس — رز/صورتی، جدا از همه */
          isPsych
          ? {
              blobs: ["bg-rose-500/25", "bg-pink-400/15", "bg-purple-400/10"],
              ring: "border-rose-500/30",
              ring2: "border-fuchsia-500/30",
              dash: "border-rose-400/40",
              tile: "from-rose-600 via-pink-600 to-fuchsia-500",
              bar: "from-rose-500 to-pink-400",
              glow: "0 22px 54px oklch(0.6 0.2 350 / 55%)",
              ecgStops: ["#fb7185", "#f472b6", "#c084fc"],
            }
          : {
            blobs: ["bg-teal-400/25", "bg-emerald-400/20", "bg-amber-300/15"],
            ring: "border-teal-500/30",
            ring2: "border-emerald-500/30",
            dash: "border-teal-400/40",
            tile: "from-teal-500 to-emerald-400",
            bar: "from-teal-500 to-emerald-400",
            glow: "0 22px 54px oklch(0.62 0.106 184 / 55%)",
            ecgStops: ["#2dd4bf", "#34d399", "#fbbf24"],
          };

  const ecgId = `loader-ecg-${variant}`;

  /* خروج لودر با افکت نرم: بعد از done شدن منطقی، لودر با محو + بلور جمع می‌شود
     و صفحهٔ زیرش با انیمیشن CSS آرام نمایان می‌شود (بدون «پریدن») */
  return (
    <>
      {!done && (
        <motion.div
          key="site-loader"
          initial={{ opacity: 1 }}
          animate={
            closing
              ? { opacity: 0, scale: 1.045, filter: "blur(10px)" }
              : { opacity: 1, scale: 1, filter: "blur(0px)" }
          }
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          onAnimationComplete={() => {
            if (closing) {
              revealApp();
              setDone(true);
            }
          }}
          className="fixed inset-0 z-[999] flex flex-col items-center justify-center gap-5 overflow-hidden bg-background"
          aria-live="polite"
          aria-label={`در حال بارگذاری — ${progress} درصد`}
        >
          {/* فیکس اطمینان دوم — مستقل از rAF: انیمیشن CSS حتی وقتی rAF مرورگر
              متوقف است (تب پس‌زمینه / بعضی مرورگرها / محیط تست) اجرا می‌شود و
              با پایانش، لودر بدون بهانه بسته می‌شود */}
          <span
            className="dr247-loader-guard pointer-events-none absolute opacity-0"
            onAnimationEnd={() => beginClosing()}
            aria-hidden
          />
          {/* هاله‌های نرم پس‌زمینه */}
          <div className={`blob h-72 w-72 ${palette.blobs[0]} -top-20 -right-16`} aria-hidden />
          <div className={`blob h-80 w-80 ${palette.blobs[1]} top-1/3 -left-24`} aria-hidden />
          <div className={`blob h-64 w-64 ${palette.blobs[2]} -bottom-16 right-1/4`} aria-hidden />

          {/* پیام خوش‌آمد اختصاصی پنل — بعد از تشخیص پنل */}
          {mounted && variant !== "patient" && (
            <motion.p
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.45 }}
              className={`relative rounded-full border px-5 py-2 text-sm font-black backdrop-blur ${
                isDoctor
                  ? "border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                  : isAccountant
                    ? "border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : isPsych
                      ? "border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      : "border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300"
              }`}
            >
              {isAdminPanel ? ADMIN_WELCOME : isAccountant ? ACCOUNTANT_WELCOME : isPsych ? PSYCH_WELCOME : DOCTOR_WELCOME}
            </motion.p>
          )}

          <div className="relative flex flex-col items-center">
            {/* حلقه‌های تپنده + حلقه چرخان دور لوگو */}
            <div className="relative flex items-center justify-center">
              <motion.span
                className={`absolute h-32 w-32 rounded-full border-2 ${palette.ring}`}
                animate={{ scale: [1, 1.5, 1], opacity: [0.75, 0, 0.75] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.span
                className={`absolute h-32 w-32 rounded-full border-2 ${palette.ring2}`}
                animate={{ scale: [1.5, 1, 1.5], opacity: [0, 0.75, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.span
                className={`absolute h-[8.75rem] w-[8.75rem] rounded-full border-2 border-dashed ${palette.dash}`}
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
              />

              {/* کاشی مرکزی: پزشک/ادمین آیکون اختصاصی دارند، بیمار لوگوی برند */}
              <motion.span
                initial={{ scale: 0.5, opacity: 0, rotate: -8 }}
                animate={{
                  scale: 1,
                  opacity: 1,
                  rotate: 0,
                  y: [0, -8, 0],
                  boxShadow: [
                    `0 10px 34px oklch(0.6 0.1 200 / 35%)`,
                    palette.glow,
                    `0 10px 34px oklch(0.6 0.1 200 / 35%)`,
                  ],
                }}
                transition={{
                  scale: { type: "spring", stiffness: 210, damping: 15 },
                  opacity: { duration: 0.4 },
                  rotate: { type: "spring", stiffness: 210, damping: 15 },
                  y: { duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: 0.4 },
                  boxShadow: { duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: 0.4 },
                }}
                className={`flex h-24 w-24 items-center justify-center rounded-[1.75rem] bg-gradient-to-br ${palette.tile}`}
              >
                {isDoctor ? (
                  <Stethoscope className="h-11 w-11 text-white drop-shadow-sm" />
                ) : isAdminPanel ? (
                  <ShieldCheck className="h-11 w-11 text-white drop-shadow-sm" />
                ) : isAccountant ? (
                  <Calculator className="h-11 w-11 text-white drop-shadow-sm" />
                ) : isPsych ? (
                  <Brain className="h-11 w-11 text-white drop-shadow-sm" />
                ) : (
                  <PocketDoctorMark className="h-[4.25rem] w-[4.25rem] drop-shadow-sm" />
                )}
              </motion.span>

              {/* ستاره‌های کوچک درخشان اطراف لوگو */}
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className={`absolute h-2 w-2 rounded-full ${
                    isAdminPanel
                      ? "bg-fuchsia-300"
                      : isPsych
                        ? "bg-rose-300"
                        : isAccountant
                          ? "bg-amber-300"
                          : "bg-amber-300"
                  } shadow-[0_0_10px_rgba(251,191,36,0.8)]`}
                  style={{
                    top: [10, 58, 6][i],
                    right: [-14, 96, 108][i],
                  }}
                  animate={{ opacity: [0.25, 1, 0.25], scale: [0.7, 1.25, 0.7] }}
                  transition={{ duration: 1.6, repeat: Infinity, delay: 0.45 * i, ease: "easeInOut" }}
                />
              ))}

              {/* ربات پزشکی سالام‌گو + آیکون موبایل — کنار کاشی مرکزی */}
              <motion.div
                className="absolute -left-14 top-1/2 flex -translate-y-1/2 items-end gap-1"
                initial={{ opacity: 0, x: -14, scale: 0.7 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ delay: 0.35, type: "spring", stiffness: 180, damping: 16 }}
              >
                <motion.span
                  className="mb-1 flex h-7 w-7 items-center justify-center rounded-xl border bg-card/90 text-primary shadow-sm backdrop-blur"
                  animate={{ y: [0, -4, 0], rotate: [0, 6, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </motion.span>
                <MedRobot variant={variant} />
              </motion.div>
            </div>

            {/* خط ضربان متحرک (ECG) */}
            <svg
              viewBox="0 0 260 44"
              className="mt-4 h-10 w-64 max-w-[72vw]"
              fill="none"
              aria-hidden
            >
              <defs>
                <linearGradient id={ecgId} x1="0" y1="0" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                  <stop stopColor={palette.ecgStops[0]} />
                  <stop offset="0.5" stopColor={palette.ecgStops[1]} />
                  <stop offset="1" stopColor={palette.ecgStops[2]} />
                </linearGradient>
              </defs>
              <path
                id={`${ecgId}-path`}
                d="M4 24 h44 l8-0.5 9-14 12 26 10-19 8 8.5 h38 l8-0.5 9-14 12 26 10-19 8 8.5 h46"
                stroke={`url(#${ecgId})`}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                className="ecg-line"
              />
              <circle r="3.4" fill={palette.ecgStops[2]} className="drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]">
                <animateMotion dur="1.7s" repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${ecgId}-path`} />
                </animateMotion>
                <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.8;1" dur="1.7s" repeatCount="indefinite" />
              </circle>
            </svg>

            {/* نام برند + زیرنویس پنل */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="mt-1 text-center"
            >
              <p className="text-2xl font-black text-foreground">دکتر ۲۴۷</p>
              <p className="mt-1 text-[10px] font-bold tracking-[0.35em] text-primary" style={{ direction: "ltr" }}>
                Dr247
              </p>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                {mounted && isDoctor && (
                  <>
                    <Stethoscope className="h-3.5 w-3.5 text-sky-500" />
                    پنل پزشکان
                  </>
                )}
                {mounted && isAdminPanel && (
                  <>
                    <Building2 className="h-3.5 w-3.5 text-violet-500" />
                    پنل مدیریت سامانه
                  </>
                )}
                {mounted && isAccountant && (
                  <>
                    <Calculator className="h-3.5 w-3.5 text-amber-500" />
                    پنل حسابداری سامانه
                  </>
                )}
                {mounted && isPsych && (
                  <>
                    <Brain className="h-3.5 w-3.5 text-rose-500" />
                    پنل مشاور و روانشناس
                  </>
                )}
                {(!mounted || variant === "patient") && "پزشکی که همیشه آنلاینه"}
              </p>
            </motion.div>

            {/* نوار پیشرفت با درخشش */}
            <div className="mt-2 w-56 max-w-[70vw]">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary/10">
                <div
                  className={`loader-bar h-full rounded-full bg-gradient-to-l ${palette.bar}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2.5 text-center text-xs font-bold text-muted-foreground">
                {status ? `${status} ${toFaDigits(progress)}٪` : `${toFaDigits(progress)}٪`}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </>
  );
}
