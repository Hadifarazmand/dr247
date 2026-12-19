"use client";

/* ============================================================
   مورد ۸ — پاپ‌آپ راهنمای استفاده از سایت در اولین ورود بیمار
   گرافیکی و زیبا (موبایل/دسکتاپ/اپ)، با گام‌به‌گامِ مسیر ویزیت آنلاین
   و سفارش دارو و… ؛ دکمه ضربدر پاپ‌آپ را می‌بندد و دیگر نمایش داده نمی‌شود.
   بازگشایی دستی: window.dispatchEvent(new Event("dr247:open-guide"))
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Compass,
  LayoutGrid,
  Map,
  MessageSquareText,
  PackageCheck,
  Pill,
  Sparkles,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppNav } from "@/components/app-nav";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "dr247-guide-v2-seen";

interface Step {
  key: string;
  icon: typeof Stethoscope;
  color: string;
  bg: string;
  title: string;
  desc: string;
  bullets: string[];
  cta?: { label: string; view: "triage" | "med-order" | "doctors" | "account" | "online-visit" };
}

const STEPS: Step[] = [
  {
    key: "welcome",
    icon: Sparkles,
    color: "from-teal-500 to-emerald-500",
    bg: "bg-teal-500/10 text-teal-600 dark:text-teal-300",
    title: "به دکتر ۲۴۷ خوش آمدی!",
    desc: "سامانه پزشکی کامل در جیب تو — از پذیرش تا نسخه و دارو، همه آنلاین.",
    bullets: [
      "انتخاب پزشک و شروع ویزیت آنلاین در کمتر از ۵ دقیقه",
      "ویزیت آنلاین با پزشک و پرونده الکترونیک",
      "سفارش آنلاین دارو با تحویل درب منزل",
    ],
  },
  {
    key: "visit",
    icon: Stethoscope,
    color: "from-sky-500 to-indigo-500",
    bg: "bg-sky-500/10 text-sky-600 dark:text-sky-300",
    title: "ویزیت آنلاین در ۴ گام",
    desc: "بدون صف داروخانه و بدون مسیر؛ از خانه ویزیت بده.",
    bullets: [
      "پزشک آنلاین را از بخش «ویزیت آنلاین» انتخاب کن",
      "شرح‌حال هوشمند را کامل کن (علائم و مدارک)",
      "پزشک پرونده‌ات را باز می‌کند و مشاوره/نسخه ثبت می‌شود",
      "همه چیز در «پیگیری پرونده» و حساب کاربری دیده می‌شود",
    ],
    cta: { label: "مسیر ویزیت آنلاین", view: "online-visit" },
  },
  {
    key: "meds",
    icon: Pill,
    color: "from-teal-600 to-cyan-500",
    bg: "bg-teal-500/10 text-teal-600 dark:text-teal-300",
    title: "سفارش آنلاین دارو",
    desc: "نسخه داری یا نداری؟ دارو را سفارش بده و در منزل تحویل بگیر.",
    bullets: [
      "با کد نسخه یا عکس نسخه کاغذی",
      "یا لیست دستی داروها بدون نسخه",
      "پیگیری لحظه‌ای مرسوله تا تحویل",
    ],
    cta: { label: "مسیر سفارش دارو", view: "med-order" },
  },
  {
    key: "account",
    icon: UserRound,
    color: "from-violet-500 to-fuchsia-500",
    bg: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
    title: "حساب کاربری و پیگیری",
    desc: "همه پرونده‌ها، نسخه‌ها، فاکتورها و معرفی‌نامه‌ها یک‌جا.",
    bullets: [
      "زنگوله اعلان: هر رخداد ویزیت و سفارش خبر می‌دهد",
      "فاکتور دیجیتال خدمات با یک کلیک صادر و دانلود می‌شود",
      "معرفی‌نامه‌های پزشک هم در پرونده‌ات ثبت می‌شود",
    ],
    cta: { label: "حساب کاربری من", view: "account" },
  },
];

export function WelcomeGuide() {
  const nav = useAppNav();
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  /* مورد ۳: تور تعاملی سایت — بعد از پاپ‌آپ معرفی، با اسپات‌لایت واقعی
     کارت‌های دسترسی سریع و منوی سایت نشان داده می‌شود */
  const [tour, setTour] = useState<null | number>(null);

  useEffect(() => {
    let mounted = true;
    /* بازگشایی دستی از هر جای سایت — این شنونده باید همیشه فعال باشد،
       حتی اگر راهنما قبلاً دیده شده باشد (رفع باگ: قبلاً بعد از return ثبت نمی‌شد) */
    const reopen = () => {
      setIdx(0);
      setOpen(true);
    };
    window.addEventListener("dr247:open-guide", reopen);
    try {
      const seen = localStorage.getItem(STORAGE_KEY);
      if (seen) {
        return () => {
          window.removeEventListener("dr247:open-guide", reopen);
        };
      }
    } catch {
      return () => {
        window.removeEventListener("dr247:open-guide", reopen);
      };
    }
    /* کمی بعد از لود صفحه نمایش داده می‌شود تا تجربه ورود نشکند */
    const t = setTimeout(() => {
      if (mounted) setOpen(true);
    }, 1800);
    return () => {
      mounted = false;
      clearTimeout(t);
      window.removeEventListener("dr247:open-guide", reopen);
    };
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  /* شروع تور تعاملی — از گام آخر پاپ‌آپ یا هر جا */
  const startTour = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
    /* اگر در صفحهٔ اصلی نیستیم، اول برگردیم */
    if (nav.current !== "home") nav.navigate("home");
    setTimeout(() => setTour(0), 420);
  }, [nav]);

  const step = STEPS[idx];
  const Icon = step.icon;

  /* مورد ۳: وقتی تور تعاملی فعال است، جای پاپ‌آپ تور رندر می‌شود */
  if (tour !== null) {
    return <SiteTour step={tour} onStep={setTour} onDone={() => setTour(null)} />;
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="guide-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-label="راهنمای استفاده از سایت"
        >
          <motion.div
            initial={{ opacity: 0, y: 60, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.97 }}
            transition={{ type: "spring", damping: 26, stiffness: 300 }}
            className="relative w-full max-w-md overflow-hidden rounded-[2rem] border bg-card shadow-2xl"
          >
            {/* نوار بالایی رنگی */}
            <div className={cnGradient(step.color)} />
            {/* ضربدر بستن */}
            <button
              type="button"
              onClick={close}
              className="absolute top-3.5 left-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-background/80 text-muted-foreground shadow-md transition-all hover:scale-110 hover:bg-secondary hover:text-foreground"
              aria-label="بستن راهنما"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            <div className="p-6 pt-8">
              {/* آیکون گرافیکی مرحله */}
              <motion.div
                key={step.key}
                initial={{ scale: 0, rotate: -14 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", damping: 12, stiffness: 260, delay: 0.06 }}
                className="relative mx-auto mb-4 h-20 w-20"
              >
                <motion.span
                  aria-hidden
                  className={cnRing(step.color)}
                  animate={{ scale: [1, 1.18, 1], opacity: [0.5, 0.15, 0.5] }}
                  transition={{ duration: 2.4, repeat: Infinity }}
                />
                <span className={cnIcon(step.color)}>
                  <Icon className="h-9 w-9" />
                </span>
              </motion.div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={step.key}
                  initial={{ opacity: 0, x: -18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 18 }}
                  transition={{ duration: 0.24 }}
                >
                  <h2 className="text-center text-lg font-black">{step.title}</h2>
                  <p className="mt-1.5 text-center text-xs font-bold leading-6 text-muted-foreground">
                    {step.desc}
                  </p>
                  <ul className="mt-4 space-y-2">
                    {step.bullets.map((b, bi) => (
                      <motion.li
                        key={b}
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.08 + bi * 0.07 }}
                        className="flex items-start gap-2 text-[11.5px] font-semibold leading-6 text-foreground/85"
                      >
                        <span className={cn("mt-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full", step.bg)}>
                          <ClipboardList className="h-2.5 w-2.5" />
                        </span>
                        {b}
                      </motion.li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>

              {/* شاخص‌های گام */}
              <div className="mt-5 flex items-center justify-center gap-1.5">
                {STEPS.map((s, i) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setIdx(i)}
                    aria-label={`گام ${i + 1}`}
                    className={cnDot(i <= idx, i === idx)}
                  />
                ))}
              </div>

              {/* دکمه‌ها */}
              <div className="mt-5 flex gap-2">
                {idx > 0 && (
                  <Button variant="outline" onClick={() => setIdx(idx - 1)} className="h-11 rounded-xl px-4">
                    <ArrowRight className="h-4 w-4" />
                    قبلی
                  </Button>
                )}
                {step.cta && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      close();
                      nav.navigate(step.cta!.view);
                    }}
                    className="h-11 flex-1 rounded-xl text-xs font-black"
                  >
                    <MessageSquareText className="h-4 w-4" />
                    {step.cta.label}
                  </Button>
                )}
                {idx < STEPS.length - 1 ? (
                  <Button
                    onClick={() => setIdx(idx + 1)}
                    className="btn-med h-11 flex-1 rounded-xl text-sm font-black"
                  >
                    مشاهده ادامه
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                ) : (
                  <>
                    {/* مورد ۳: دکمهٔ تور تعاملی در گام آخر */}
                    <Button
                      variant="outline"
                      onClick={startTour}
                      className="h-11 flex-1 rounded-xl text-xs font-black"
                    >
                      <Compass className="h-4 w-4" />
                      گردش در سایت
                    </Button>
                    <Button onClick={close} className="btn-med h-11 flex-1 rounded-xl text-sm font-black">
                      <PackageCheck className="h-4.5 w-4.5" />
                      شروع می‌کنم!
                    </Button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* کلاس‌های کمکی — Tailwind merge با dynamic class ها */
function cnGradient(c: string): string {
  return `h-1.5 w-full bg-gradient-to-l ${c}`;
}
function cnRing(c: string): string {
  return `absolute inset-0 rounded-full bg-gradient-to-br ${c}`;
}
function cnIcon(c: string): string {
  return `relative flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br ${c} text-white shadow-lg`;
}
function cnDot(active: boolean, current: boolean): string {
  const base = "h-2 rounded-full transition-all duration-300";
  const w = current ? "w-6" : "w-2";
  const c = active ? "bg-primary" : "bg-muted-foreground/30";
  return `${base} ${w} ${c}`;
}

/* ============================================================
   مورد ۳ — تور تعاملی سایت (اسپات‌لایت واقعی)
   گام ۱: کارت‌های «دسترسی سریع به دکتر و دارو» با اسپات‌لایت
   گام ۲: دکمهٔ منوی سایت + باز شدن واقعی منو تا خدمات دیده شوند
   گام ۳: پایان — «حالا همه چیز دستت است»
   فقط در اولین ورودِ هر دستگاه (همان کلید localStorage راهنما).
   ============================================================ */

interface TourStepDef {
  key: string;
  selector: string;
  /** انتخابگر مخصوص موبایل — دکمهٔ همبرگری فقط در زیر ۱۰۲۴px دیده می‌شود */
  mobileSelector?: string;
  /** انتخابگر مخصوص دسکتاپ — منوی اصلی فقط در ۱۰۲۴px به بالا دیده می‌شود */
  desktopSelector?: string;
  title: string;
  desc: string;
  /** با ورود به گام، منوی سایت باز شود؟ */
  openMenu?: boolean;
  /** با ترک گام، منو بسته شود؟ */
  closeMenu?: boolean;
}

const TOUR_STEPS: TourStepDef[] = [
  {
    key: "quick",
    selector: '[data-tour="quick-cards"]',
    title: "این کارت‌ها میان‌برهای سایت هستند",
    desc: "ویزیت آنلاین، پزشکان حضوری، سفارش دارو و خدمات در منزل — با یک کلیک روی هر کارت، همان خدمت باز می‌شود.",
  },
  {
    key: "menu",
    /* موبایل: دکمهٔ منو / دسکتاپ: نوار منوی اصلی — رفع باگ نمایش نداشتن اسپات‌لایت در دسکتاپ */
    selector: "",
    mobileSelector: '[data-tour="menu-btn"]',
    desktopSelector: '[data-tour="desktop-nav"]',
    title: "منوی سایت — همهٔ صفحه‌ها این‌جاست",
    desc: "از همین منو به همهٔ خدمات می‌رسی: ویزیت آنلاین، آزمایش، مقالات، پیگیری پرونده و… الان خودتان ببینید:",
    openMenu: true,
    closeMenu: true,
  },
  {
    key: "done",
    selector: "",
    title: "عالی! حالا کامل دستت است",
    desc: "هر وقت جایی گم شدی، از منوی سایت یا همین کارت‌های شروع استفاده کن. تجربهٔ خوب سلامتی، از همین‌جا شروع می‌شود!",
  },
];

function SiteTour({
  step,
  onStep,
  onDone,
}: {
  step: number;
  onStep: (n: number) => void;
  onDone: () => void;
}) {
  const def = TOUR_STEPS[step];
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  /* اسکرول به هدف + محاسبهٔ جای اسپات‌لایت (با resize هم به‌روز می‌شود)
     انتخابگر بر اساس اندازهٔ صفحه انتخاب می‌شود: موبایل → دکمهٔ منو، دسکتاپ → نوار منو */
  useEffect(() => {
    const selector =
      def.mobileSelector && def.desktopSelector
        ? typeof window !== "undefined" && window.innerWidth >= 1024
          ? def.desktopSelector
          : def.mobileSelector
        : def.selector;
    const el = selector ? document.querySelector(selector) : null;
    if (!selector || !el) {
      /* پاک کردن اسپات‌لایت با یک تیک تأخیر — setState همگام داخل افکت ممنوع است */
      const tClear = setTimeout(() => setRect(null), 0);
      return () => clearTimeout(tClear);
    }
    const focus = () => {
      const r = (el as HTMLElement).getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    (el as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
    const t1 = setTimeout(focus, 500);
    const t2 = setTimeout(focus, 1100);
    window.addEventListener("resize", focus);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", focus);
    };
  }, [def.selector, def.mobileSelector, def.desktopSelector]);

  /* باز/بسته کردن منوی سایت در گام مربوطه */
  useEffect(() => {
    if (def.openMenu) {
      window.dispatchEvent(new Event("dr247:open-menu"));
    }
    return () => {
      if (def.closeMenu) {
        window.dispatchEvent(new Event("dr247:close-menu"));
      }
    };
  }, [def.openMenu, def.closeMenu]);

  const next = () => {
    if (step < TOUR_STEPS.length - 1) onStep(step + 1);
    else onDone();
  };

  return (
    <div className="fixed inset-0 z-[85]" role="dialog" aria-label="گردش تعاملی سایت">
      {/* پرده تیره با سوراخ اسپات‌لایت */}
      {rect ? (
        <>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
          <motion.div
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none absolute rounded-3xl ring-4 ring-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]"
            style={{ top: rect.top - 10, left: rect.left - 10, width: rect.width + 20, height: rect.height + 20 }}
          />
        </>
      ) : (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      )}

      {/* کارت توضیح تور */}
      <motion.div
        key={def.key}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 14 }}
        transition={{ type: "spring", damping: 24, stiffness: 300 }}
        className="absolute bottom-6 right-1/2 z-10 w-[min(30rem,92vw)] translate-x-1/2 rounded-[1.75rem] border bg-card p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-black text-primary">
            <Map className="h-3.5 w-3.5" />
            گردش کوتاه در سایت — گام {toFa(step + 1)} از {toFa(TOUR_STEPS.length)}
          </span>
          <button
            type="button"
            onClick={onDone}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground transition-all hover:scale-110 hover:bg-secondary hover:text-foreground"
            aria-label="پایان گردش"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <h3 className="flex items-center gap-2 text-base font-black">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md">
            {step === TOUR_STEPS.length - 1 ? <PackageCheck className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
          </span>
          {def.title}
        </h3>
        <p className="mt-2 text-[12.5px] font-semibold leading-6 text-muted-foreground">{def.desc}</p>

        <div className="mt-4 flex items-center gap-2">
          {step > 0 && (
            <Button variant="outline" onClick={() => onStep(step - 1)} className="h-10 rounded-xl px-4">
              <ArrowRight className="h-4 w-4" />
              قبلی
            </Button>
          )}
          <div className="flex flex-1 items-center justify-center gap-1.5">
            {TOUR_STEPS.map((s, i) => (
              <span
                key={s.key}
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  i === step ? "w-6 bg-primary" : i < step ? "w-2 bg-primary/60" : "w-2 bg-muted-foreground/30"
                )}
                aria-hidden
              />
            ))}
          </div>
          <Button onClick={next} className="btn-med h-10 flex-1 rounded-xl text-sm font-black">
            {step === TOUR_STEPS.length - 1 ? "پایان — شروع می‌کنم!" : "بعدی"}
            {step < TOUR_STEPS.length - 1 && <ArrowLeft className="h-4 w-4" />}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

function toFa(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
