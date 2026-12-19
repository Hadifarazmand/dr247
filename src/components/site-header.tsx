"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Brain,
  Calculator,
  ChevronDown,
  ClipboardList,
  FlaskConical,
  HeartPulse,
  House,
  LayoutGrid,
  Menu,
  MessageSquareHeart,
  MonitorPlay,
  Moon,
  Video,
  Plus,
  SearchCheck,
  Sparkles,
  Stethoscope,
  Sun,
  UserRound,
  Wind,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAppNav, type ViewKey } from "@/components/app-nav";
import { useSiteContent, useSiteContentFlag } from "@/components/site-content-provider";
import { useServices } from "@/components/services-gate";
import { publicFetch } from "@/lib/api-client";
import { contentIcon } from "@/lib/content-icons";
import { cn } from "@/lib/utils";
import type { PatientMe } from "@/lib/types";

/* ---------- animated theme toggle with circular reveal ---------- */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    root.style.setProperty("--vt-x", `${e.clientX}px`);
    root.style.setProperty("--vt-y", `${e.clientY}px`);
    const apply = () => setTheme(next);
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => unknown;
    };
    if (typeof doc.startViewTransition === "function") {
      doc.startViewTransition(apply);
    } else {
      apply();
    }
  };

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={toggle}
      aria-label="تغییر حالت روشن و تاریک"
      className={cn(
        "relative rounded-full border-primary/30 hover:border-primary hover:bg-primary/10 transition-all duration-300 hover:rotate-12 hpop",
        className
      )}
    >
      <span className="relative flex h-[1.1rem] w-[1.1rem] items-center justify-center">
        <Sun className="absolute h-[1.1rem] w-[1.1rem] scale-100 rotate-0 text-amber-500 transition-all duration-500 dark:scale-0 dark:-rotate-90" />
        <Moon className="absolute h-[1.1rem] w-[1.1rem] scale-0 rotate-90 text-amber-300 transition-all duration-500 dark:scale-100 dark:rotate-0" />
      </span>
    </Button>
  );
}

/* ---------- logo: نسخه نو — کاشی گرادیانی + گوشی + ضربان زنده — Dr247 ---------- */
export function PocketDoctorMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn("h-full w-full", className)}
      aria-hidden
    >
      <defs>
        {/* هالهٔ نرم پشت کاشی */}
        <radialGradient id="dj-glow" cx="0.5" cy="0.45" r="0.65">
          <stop stopColor="#14b8a6" stopOpacity="0.28" />
          <stop offset="0.7" stopColor="#14b8a6" stopOpacity="0.08" />
          <stop offset="1" stopColor="#14b8a6" stopOpacity="0" />
        </radialGradient>
        {/* کاشی سه‌رنگ فیروزه‌ای — سبز — آبی */}
        <linearGradient id="dj-tile" x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0d9488" />
          <stop offset="0.55" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
        {/* براقیت شیشه‌ای کاشی */}
        <linearGradient id="dj-shine" x1="6" y1="4" x2="30" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="rgba(255,255,255,0.42)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.02)" />
        </linearGradient>
        {/* خط ضربان */}
        <linearGradient id="dj-ecg" x1="17" y1="23" x2="33" y2="23" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#ccfbf1" />
        </linearGradient>
      </defs>

      {/* هالهٔ نور */}
      <circle cx="24" cy="24" r="22.5" fill="url(#dj-glow)" />

      {/* کاشی گرادیانی با گوشه‌های نرم */}
      <rect x="3" y="3" width="42" height="42" rx="13.5" fill="url(#dj-tile)" />
      <rect x="3" y="3" width="42" height="42" rx="13.5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.1" fill="none" />
      {/* انعکاس شیشه‌ای — مثلث نور در نیمهٔ بالا */}
      <path d="M3 16.5 L3 16.5 Q3 3 16.5 3 L34 3 L3 34 Z" fill="url(#dj-shine)" opacity="0.5" />

      {/* گوشی موبایل — قلب لوگو */}
      <rect x="15.2" y="8.6" width="17.6" height="30.8" rx="5" fill="rgba(255,255,255,0.14)" stroke="#ffffff" strokeWidth="1.7" />
      {/* نوار بالای گوشی */}
      <rect x="20.6" y="11" width="6.8" height="1.5" rx="0.75" fill="rgba(255,255,255,0.75)" />

      {/* نشان + پزشکی کمرنگ در پس‌زمینهٔ صفحه */}
      <path
        d="M22.2 14.8 h3.6 v3.2 h3.2 v3.6 h-3.2 v3.2 h-3.6 v-3.2 h-3.2 v-3.6 h3.2 z"
        fill="rgba(255,255,255,0.16)"
      />

      {/* ضربان قلب — تپش زنده */}
      <path
        d="M17 26.5 h3 l1.7 -3.6 l2.5 7 l2 -4.4 l1.4 2.2 h3.4"
        stroke="url(#dj-ecg)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <animate attributeName="opacity" values="1;0.5;1" dur="2.4s" repeatCount="indefinite" />
      </path>

      {/* دکمه پایین گوشی */}
      <rect x="20.9" y="35.2" width="6.2" height="1.5" rx="0.75" fill="rgba(255,255,255,0.65)" />

      {/* دو نقطهٔ تپندهٔ زنده در گوشهٔ پایین — نماد دسترسی همیشگی */}
      <circle cx="38.5" cy="36.5" r="2.6" fill="#fbbf24" stroke="#ffffff" strokeWidth="1.2">
        <animate attributeName="r" values="2.2;3;2.2" dur="2s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

export function Logo({ compact = false, noLink = false }: { compact?: boolean; noLink?: boolean }) {
  /* در پنل‌های مدیریتی لوگو نباید به سایت اصلی لینک کند (مورد ۶ خواسته کاربر) */
  if (noLink) {
    return <LogoMark compact={compact} />;
  }
  return <ClickableLogo compact={compact} />;
}

/* لوگوی کلیک‌خور: انیمیشن فشار فنری + موج (ripple) روی هر کلیک */
function ClickableLogo({ compact = false }: { compact?: boolean }) {
  const nav = useAppNav();
  const [bursts, setBursts] = useState(0);
  return (
    <button
      onClick={() => {
        nav.navigate("home");
        setBursts((b) => b + 1);
      }}
      className="flex items-center gap-2.5 group"
      aria-label="دکتر ۲۴۷ - صفحه اصلی"
    >
      <LogoMarkInner compact={compact} interactive bursts={bursts} />
    </button>
  );
}

function LogoMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5" aria-label="دکتر ۲۴۷">
      <LogoMarkInner compact={compact} />
    </div>
  );
}

function LogoMarkInner({
  compact = false,
  interactive = false,
  bursts = 0,
}: {
  compact?: boolean;
  interactive?: boolean;
  bursts?: number;
}) {
  return (
    <>
      {/* حلقهٔ نورانی چرخان دور کاشی — نو و جذاب */}
      <span className="relative flex h-[3.5rem] w-[3.5rem] items-center justify-center">
        <span className="logo-ring" aria-hidden />
        {/* موج‌های کلیک — دو حلقهٔ محوشونده با تأخیر کوتاه؛ با هر کلیک از نو اجرا می‌شود */}
        {interactive && bursts > 0 && (
          <span key={bursts} className="pointer-events-none absolute inset-0" aria-hidden>
            {[
              { delay: 0, cls: "border-2 border-primary/70", to: 1.75, dur: 0.55 },
              { delay: 0.13, cls: "border border-amber-400/80", to: 1.5, dur: 0.6 },
            ].map((r, i) => (
              <motion.span
                key={i}
                className={cn("absolute inset-0 rounded-[1.35rem]", r.cls)}
                initial={{ opacity: 0.75, scale: 0.92 }}
                animate={{ opacity: 0, scale: r.to }}
                transition={{ duration: r.dur, delay: r.delay, ease: [0.22, 1, 0.36, 1] }}
              />
            ))}
          </span>
        )}
        {/* کاشی لوگو: فشار فنری هنگام کلیک + بازگشت با بی‌وزنی (spring) — به‌جای transition خشک CSS */}
        <motion.span
          className="relative flex h-full w-full items-center justify-center rounded-[1.2rem] bg-card/90 shadow-lg shadow-teal-500/25"
          whileHover={interactive ? { scale: 1.07, rotate: -3 } : undefined}
          whileTap={interactive ? { scale: 0.84, rotate: -6, y: 1 } : undefined}
          transition={{ type: "spring", stiffness: 420, damping: 15, mass: 0.9 }}
        >
          <PocketDoctorMark />
        </motion.span>
        {/* نشان + پزشکی طلایی با تپش ملایم */}
        <span className="absolute -top-1 -left-1 h-4 w-4">
          <span className="absolute inset-0 rounded-[6px] bg-amber-400/80 animate-[ping_2.6s_ease-out_infinite]" />
          <span className="relative flex h-full w-full items-center justify-center rounded-[6px] bg-gradient-to-br from-amber-300 to-amber-500 border-2 border-white dark:border-card shadow-[0_2px_6px_rgba(245,158,11,0.45)]">
            <Plus className="h-2.5 w-2.5 text-white" strokeWidth={4} />
          </span>
        </span>
      </span>
      {!compact && (
        <span className="flex flex-col items-start leading-none">
          <span className="text-lg font-black text-foreground">دکتر ۲۴۷</span>
          <span className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-primary" style={{ direction: "ltr" }}>
            Dr247
          </span>
        </span>
      )}
    </>
  );
}

/* ---------- services (dropdown + mobile menu) ---------- */
export const SERVICES: { view: ViewKey; icon: React.ElementType; title: string; desc: string; tint: string }[] = [
  { view: "online-visit", icon: Video, title: "ویزیت آنلاین پزشک", desc: "انتخاب پزشک و شروع ویزیت از خانه", tint: "bg-teal-500/15 text-teal-600 dark:text-teal-400" },
  { view: "symptom-guide", icon: ClipboardList, title: "راهنمای علائم", desc: "علائم بیماری‌های شایع را بشناس", tint: "bg-rose-500/15 text-rose-600 dark:text-rose-400" },
  { view: "lab", icon: FlaskConical, title: "تحلیل آزمایش با AI", desc: "۸ نوع تفسیر با هوش مصنوعی", tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  { view: "bmi", icon: Calculator, title: "محاسبه BMI", desc: "شاخص توده بدنی با نمودار زنده", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  { view: "breathing", icon: Wind, title: "تمرین تنفس", desc: "آرام‌سازی تعاملی ۴-۷-۸", tint: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400" },
  { view: "articles", icon: BookOpen, title: "مجله سلامت", desc: "مقالات آموزشی مبتنی بر شواهد", tint: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  { view: "tips", icon: HeartPulse, title: "راهکارهای سلامت", desc: "عادت‌های کوچک، زندگی سالم‌تر", tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  { view: "home-services", icon: House, title: "خدمات در منزل", desc: "خدمات پرستاری در منزل شما", tint: "bg-lime-600/15 text-lime-700 dark:text-lime-400" },
  { view: "counseling", icon: Brain, title: "روانکاوی و مشاوره", desc: "ثبت اطلاعات و تماس کارشناس با شما", tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
];

function ServicesDropdown() {
  const nav = useAppNav();
  const { isEnabled } = useServices();
  /* مورد ۱۱ کاربر: عنوان، توضیح و آیکون هر آیتم زیرمنو از پنل ادمین قابل تغییر است */
  const t = useSiteContent();
  const [open, setOpen] = useState(false);
  const menuLabel = t("header.servicesMenuLabel", "خدمات");
  return (
    <div
      className="relative hidden md:block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        className={cn(
          "group hpop flex items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-semibold transition-all duration-300",
          "hover:bg-primary/10 hover:text-primary",
          open && "bg-primary/10 text-primary"
        )}
      >
        <LayoutGrid className="h-[1.15rem] w-[1.15rem] hicon" />
        {menuLabel || "خدمات"}
        <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 6, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-full z-50 w-[30rem] rounded-2xl border bg-popover/95 backdrop-blur-xl p-2 shadow-2xl shadow-teal-900/10"
          >
            <div className="grid grid-cols-2">
              {SERVICES.map((s, i) => {
                /* دروازهٔ خدمات — خدمتِ خاموش با نشان «به‌زودی» و کم‌رنگ نمایش داده می‌شود */
                const off = !isEnabled(s.view);
                /* عنوان/توضیح/آیکون از پنل مدیریت محتوا — کلید نامعتبر = آیکون پیش‌فرض کد */
                const title = t(`header.service.${s.view}.title`, s.title) || s.title;
                const desc = t(`header.service.${s.view}.desc`, s.desc) || s.desc;
                const Icon = contentIcon(t(`header.service.${s.view}.icon`)) ?? s.icon;
                return (
                <motion.button
                  key={s.view + s.title}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.035 * i, duration: 0.25 }}
                  onClick={() => {
                    setOpen(false);
                    nav.navigate(s.view);
                  }}
                  className={cn(
                    "group/item flex w-full items-center gap-3 rounded-xl p-2.5 text-right transition-colors duration-200 hover:bg-primary/10",
                    off && "opacity-55"
                  )}
                >
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover/item:scale-110 group-hover/item:-rotate-6", s.tint)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold group-hover/item:text-primary transition-colors">{title}</span>
                      {off && (
                        <span className="flex-none rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-black text-amber-600 dark:text-amber-300">به‌زودی</span>
                      )}
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">{off ? "در حال بررسی و فعال‌سازی" : desc}</span>
                  </span>
                </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- patient account button (header) ---------- */
export function PatientAccountButton({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const nav = useAppNav();
  const [me, setMe] = useState<PatientMe | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const fetchMe = () =>
      publicFetch<{ patient: PatientMe }>("/api/patient/me")
        .then((r) => setMe(r.patient))
        .catch(() => setMe(null))
        .finally(() => setLoaded(true));
    fetchMe();
    /* مورد ۹: بعد از ورود/خروج بیمار، دکمه هدر هم‌زمان به‌روز می‌شود */
    window.addEventListener("dr247:patient-auth", fetchMe);
    return () => window.removeEventListener("dr247:patient-auth", fetchMe);
  }, []);

  /* مورد ۸: نام کامل بیمار در دکمه خوش‌آمد — نه نیمه‌نام؛ در موبایل و دسکتاپ یکسان */
  const displayName = me ? me.fullName : "";

  return (
    <button
      onClick={() => {
        onNavigate?.();
        nav.navigate("account");
      }}
      aria-label={me ? `حساب کاربری ${me.fullName}` : "ورود یا ساخت حساب کاربری"}
      className={cn(
        "group relative inline-flex h-10 max-w-[62vw] items-center gap-2 overflow-hidden rounded-full sm:max-w-none",
        "bg-gradient-to-l from-teal-600 via-emerald-500 to-teal-500 bg-[length:170%_auto] bg-left",
        "pl-1.5 pr-4 text-white shadow-md shadow-teal-600/30 transition-all duration-500",
        "hover:bg-right hover:shadow-lg hover:shadow-teal-600/45 hover:-translate-y-0.5 active:translate-y-0",
        !loaded && "pointer-events-none opacity-60",
        className
      )}
    >
      {/* shine sweep */}
      <span
        aria-hidden
        className="absolute inset-0 -translate-x-[160%] bg-gradient-to-l from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[160%]"
      />
      {/* avatar chip */}
      <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/95 text-teal-700 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
        {me ? (
          <span className="text-[11px] font-black">{displayName.charAt(0)}</span>
        ) : (
          <UserRound className="h-5 w-5" />
        )}
      </span>
      {/* مورد ۸: «سلام (نام کامل) عزیز» — نام کامل و کامل‌خوان */}
      <span className="relative z-10 truncate text-[13px] font-bold whitespace-nowrap">
        {me ? (
          <span className="flex items-center gap-1">
            <span>سلام</span>
            <span>{displayName} عزیز</span>
          </span>
        ) : (
          "حساب من"
        )}
      </span>
    </button>
  );
}

/* ---------- green scroll progress bar (sticks under the header, no number) ----------
 * نسخه روون: به‌جای setState و تغییر width (که هر فریم رندر React و reflow دارد)،
 * مستقیم با requestAnimationFrame و transform: scaleX روی DOM کار می‌کنیم؛
 * transform در GPU اجرا می‌شود و هیچ لگ یا پرش (لگد) ندارد. */
export function ScrollProgressBar() {
  const fillRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    let last = -1;
    const update = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      /* فقط وقتی مقدار واقعاً عوض شده DOM را لمس کن */
      if (Math.abs(p - last) > 0.001) {
        last = p;
        if (fillRef.current) {
          /* RTL: از راست پر می‌شود — scaleX با مبدأ راست */
          fillRef.current.style.transform = `scaleX(${p})`;
        }
        if (glowRef.current) {
          glowRef.current.style.right = `${p * 100}%`;
          glowRef.current.style.opacity = p > 0.01 ? "1" : "0";
        }
      }
      raf = 0;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]" aria-hidden>
      {/* rail */}
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-primary/10" />
      {/* fill — transform محور، کاملاً روون روی GPU */}
      <div
        ref={fillRef}
        className="absolute bottom-0 right-0 h-[3px] w-full origin-right rounded-full scroll-progress-fill will-change-transform"
        style={{ transform: "scaleX(0)" }}
      />
      {/* گوی نورانی لبه پیشرفت (بدون عدد) */}
      <span
        ref={glowRef}
        className="absolute -top-[2px] right-0 h-[7px] w-[7px] rounded-full bg-white opacity-0 shadow-[0_0_10px_oklch(0.62_0.106_184/90%)] transition-opacity duration-300 will-change-[right,opacity]"
      />
    </div>
  );
}

/* ---------- header ---------- */
export function SiteHeader() {
  const nav = useAppNav();
  const { isEnabled } = useServices();
  /* مورد ۱۱ کاربر: برچسب دکمهٔ اصلی سربرگ از پنل ادمین قابل تغییر است */
  const t = useSiteContent();
  const ctaLabel = t("header.ctaButton", "شروع ویزیت آنلاین");
  const menuLabel = t("header.servicesMenuLabel", "خدمات");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* مورد ۳: تور تعاملی راهنما — با این دو رخداد، تور منوی سایت را
     واقعاً باز و بسته می‌کند تا کاربر جای منو و خدمات را ببیند */
  useEffect(() => {
    const openMenu = () => setMobileOpen(true);
    const closeMenu = () => setMobileOpen(false);
    window.addEventListener("dr247:open-menu", openMenu);
    window.addEventListener("dr247:close-menu", closeMenu);
    return () => {
      window.removeEventListener("dr247:open-menu", openMenu);
      window.removeEventListener("dr247:close-menu", closeMenu);
    };
  }, []);

  /* برچسب منوها — سایت تک‌زبانهٔ فارسی است */
  const links: { view: ViewKey; label: string; icon: React.ElementType }[] = [
    { view: "home", label: "خانه", icon: House },
    { view: "doctors", label: "لیست پزشکان", icon: Stethoscope },
    { view: "online-visit", label: "ویزیت آنلاین", icon: MonitorPlay },
    { view: "track", label: "پیگیری پرونده", icon: SearchCheck },
    { view: "feedback", label: "نظرسنجی", icon: MessageSquareHeart },
  ];

  /* کلاس مشترک دکمه‌های ناوبری: هاور هماهنگ با لوگو و حساب من */
  const navBtn =
    "group hpop flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[15px] font-semibold transition-all duration-300 hover:bg-primary/10 hover:text-primary";

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
        scrolled
          ? "glass border-b border-primary/25 shadow-[0_16px_44px_-14px_oklch(0.5_0.09_184/50%)] backdrop-blur-2xl"
          : "border-b border-transparent bg-transparent shadow-none backdrop-blur-none"
      )}
    >
      {/* هاله شیشه‌ای نرم هنگام اسکرول — عمق بیشتر */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 transition-opacity duration-700",
          scrolled ? "opacity-100 bg-gradient-to-b from-primary/[0.07] via-transparent to-transparent" : "opacity-0"
        )}
      />
      {/* animated top sheen — فقط هنگام اسکرول */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-primary/70 to-transparent transition-opacity duration-700",
          scrolled ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        className={cn(
          "mx-auto flex max-w-7xl items-center justify-between gap-2 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] px-4 sm:px-6",
          /* هنگام اسکرول هدر کمی بزرگ‌تر و کشیده‌تر می‌شود — نه کوچک‌تر */
          scrolled ? "h-[4.75rem] px-6 sm:px-8" : "h-16"
        )}
      >
        <div className={cn("transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]", scrolled ? "scale-110 origin-right" : "scale-100")}>
          <Logo />
        </div>

        <nav className="hidden lg:flex items-center gap-1" aria-label="منوی اصلی" data-tour="desktop-nav">
          <button onClick={() => nav.navigate("home")} className={navBtn}>
            <House className="h-[1.15rem] w-[1.15rem] hicon" />
            خانه
          </button>
          <button onClick={() => nav.navigate("doctors")} className={navBtn}>
            <Stethoscope className="h-[1.15rem] w-[1.15rem] hicon" />
            لیست پزشکان
          </button>
          <button
            onClick={() => nav.navigate("online-visit")}
            aria-label="ویزیت آنلاین دکتر ۲۴۷"
            className={cn(
              navBtn,
              /* مورد ۱۱: حاشیه آبی پررنگ و چشم‌نواز دور «ویزیت آنلاین» */
              "relative overflow-hidden border-2 border-sky-500/80 bg-gradient-to-l from-sky-500/15 via-sky-400/10 to-indigo-500/15 text-sky-700 dark:text-sky-200",
              "shadow-[0_0_16px_rgba(14,165,233,0.45)] hover:shadow-[0_0_26px_rgba(14,165,233,0.65)]",
              "hover:border-sky-500 hover:bg-sky-500/20 hover:text-sky-700 dark:hover:text-sky-100",
              "animate-[hborder_2.6s_ease-in-out_infinite]"
            )}
          >
            <MonitorPlay className="h-[1.15rem] w-[1.15rem] hicon text-sky-500" />
            ویزیت آنلاین
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-80" aria-hidden />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" aria-hidden />
            </span>
            <span className="absolute inset-x-2 top-0 h-[2px] animate-pulse bg-gradient-to-l from-transparent via-sky-300/90 to-transparent" aria-hidden />
          </button>
          <ServicesDropdown />
          <button onClick={() => nav.navigate("track")} className={navBtn}>
            <SearchCheck className="h-[1.15rem] w-[1.15rem] hicon" />
            پیگیری پرونده
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <PatientAccountButton className="hidden sm:inline-flex" />

          {/* mobile menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="hpop group rounded-full lg:hidden" aria-label="باز کردن منو" data-tour="menu-btn">
                <Menu className="h-5 w-5 hicon" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[19.5rem] p-0 overflow-y-auto sm:w-80">
              <SheetTitle className="sr-only">منوی دکتر ۲۴۷</SheetTitle>
              <div className="flex h-full flex-col">
                <div className="flex items-center gap-3 border-b p-5">
                  <Logo />
                </div>
                <nav className="flex flex-col gap-1.5 p-4" aria-label="منوی موبایل">
                  {/* مورد ۱۰: آیتم‌های منوی موبایل با انیمیشن پله‌ای و هاور رنگی چشم‌نواز */}
                  {links.map((l, i) => {
                    const isOnline = l.view === "online-visit";
                    return (
                      <motion.button
                        key={l.view}
                        initial={{ opacity: 0, x: 34 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.04 + i * 0.05, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setMobileOpen(false);
                          nav.navigate(l.view);
                        }}
                        className={cn(
                          "group relative flex items-center gap-3 overflow-hidden rounded-2xl px-3.5 py-3 text-right text-[15px] font-bold transition-all duration-300",
                          "hover:-translate-y-0.5 hover:shadow-md active:translate-y-0",
                          isOnline
                            ? /* مورد ۱۰: حاشیه آبی ویزیت آنلاین مثل منوی دسکتاپ */
                              "border-2 border-sky-500/80 bg-gradient-to-l from-sky-500/15 via-sky-400/10 to-indigo-500/15 text-sky-700 shadow-[0_0_14px_rgba(14,165,233,0.35)] hover:shadow-[0_0_22px_rgba(14,165,233,0.55)] dark:text-sky-200"
                            : "border border-transparent hover:bg-primary/10 hover:text-primary hover:border-primary/30"
                        )}
                      >
                        {/* خط براق عبوری روی هاور */}
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-y-0 w-1/4 skew-x-12 bg-white/20 opacity-0 transition-all duration-500 group-hover:opacity-100 group-hover:-translate-x-[220%]"
                        />
                        <span
                          className={cn(
                            "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
                            isOnline
                              ? "bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-md shadow-sky-500/30"
                              : "bg-primary/10 text-primary"
                          )}
                        >
                          <l.icon className="h-4.5 w-4.5" />
                        </span>
                        {l.label}
                        {isOnline && (
                          <span className="relative flex h-2 w-2" aria-hidden>
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-80" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                  <p className="px-4 pt-4 pb-1 text-xs font-bold text-muted-foreground">{menuLabel || "خدمات"}</p>
                  {SERVICES.map((s, i) => {
                    /* دروازهٔ خدمات — نشان «به‌زودی» روی خدمتِ خاموش در منوی موبایل */
                    const off = !isEnabled(s.view);
                    /* عنوان/آیکون از پنل مدیریت محتوا (هماهنگ با زیرمنوی دسکتاپ) */
                    const mTitle = t(`header.service.${s.view}.title`, s.title) || s.title;
                    const MIcon = contentIcon(t(`header.service.${s.view}.icon`)) ?? s.icon;
                    return (
                    <motion.button
                      key={s.title}
                      initial={{ opacity: 0, x: 34 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + i * 0.04, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setMobileOpen(false);
                        nav.navigate(s.view);
                      }}
                      className={cn(
                        "group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-right transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary/[0.08] hover:shadow-sm active:translate-y-0",
                        off && "opacity-55"
                      )}
                    >
                      <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6", s.tint)}>
                        <MIcon className="h-4 w-4" />
                      </span>
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                        <span className="text-sm font-bold transition-colors group-hover:text-primary">{mTitle}</span>
                        {off && (
                          <span className="flex-none rounded-full bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-black text-amber-600 dark:text-amber-300">به‌زودی</span>
                        )}
                      </span>
                    </motion.button>
                    );
                  })}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.55, duration: 0.35 }}
                    className="mt-3 space-y-2"
                  >
                    <PatientAccountButton
                      onNavigate={() => setMobileOpen(false)}
                      className="w-full justify-center"
                    />
                    <Button
                      onClick={() => {
                        setMobileOpen(false);
                        nav.navigate("online-visit");
                      }}
                      className="btn-hero-cta shine-btn h-12 w-full rounded-xl text-base"
                    >
                      <Video className="h-5 w-5" />
                      {ctaLabel}
                    </Button>
                  </motion.div>
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      {/* نوار سبز پیشرفت اسکرول — زیر هدر می‌چسبد */}
      <ScrollProgressBar />
    </header>
  );
}
