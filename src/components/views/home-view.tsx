"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import {
  ArrowLeft,
  BrainCircuit,
  ChevronLeft,
  Clock3,
  FlaskConical,
  FileCheck2,
  Gauge,
  HeartPulse,
  House,
  MessageCircleHeart,
  MessagesSquare,
  Pill,
  PlayCircle,
  QrCode,
  Quote,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Stethoscope,
  UserRoundSearch,
  Activity,
  BadgeCheck,
  Timer,
  Banknote,
  Video,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollTopButton } from "@/components/scroll-top-button";
import { useServices } from "@/components/services-gate";
import { Badge } from "@/components/ui/badge";
import { DoctorPhotoAvatar, FadeIn, SectionTitle } from "@/components/shared";
import { faToman } from "@/lib/invoice";
import { PreviewShowcase } from "@/components/home/preview-showcase";
import { HeroDecor, PreviewDecor, SectionDecor } from "@/components/home/hero-decor";
import { FaqSection } from "@/components/faq-section";
import { useAppNav } from "@/components/app-nav";
import { useSiteContent } from "@/components/site-content-provider";
import { publicFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { PublicDoctor } from "@/lib/types";

/* ---------- animated counter ---------- */
function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const duration = 1400;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to]);
  const fa = (n: number) => n.toLocaleString("fa-IR");
  return (
    <span ref={ref}>
      {fa(val)}
      {suffix}
    </span>
  );
}

/* ---------- live stats (real numbers from DB — no fake data) ---------- */
interface LiveStats {
  doctors: number;
  onShift: number;
  doneVisits: number;
  waitingVisits: number;
}

/* ---------- چرا دکتر ۲۴۷؟ ---------- */
const FEATURES = [
  {
    icon: Clock3,
    title: "وقت ویزیت، فقط برای درمان",
    desc: "پاسخ‌های تکراری را از قبل بده؛ جلسه ویزیت فقط برای معاینه، تصمیم و درمان می‌ماند.",
  },
  {
    icon: BrainCircuit,
    title: "شرح‌حال استاندارد و کامل",
    desc: "هیچ سؤال حیاتی‌ای فراموش نمی‌شود؛ علائم خطر همان ابتدا شناسایی و به پزشک نشان داده می‌شوند.",
  },
  {
    icon: FlaskConical,
    title: "تحلیل هوشمند آزمایش",
    desc: "عکس یا PDF برگه آزمایشت را بفرست؛ مقادیر، محدوده مرجع و فوریت مراجعه به زبان ساده توضیح داده می‌شود.",
  },
  {
    icon: HeartPulse,
    title: "تریاژ رنگی و شفاف",
    desc: "پرونده‌ها با سطح فوریت رنگ‌بندی می‌شوند: قرمز، نارنجی، زرد و سبز؛ اورژانسی‌ها همیشه اول دیده می‌شوند.",
  },
  {
    icon: QrCode,
    title: "ویزیت بدون کاغذ",
    desc: "QR کد را در درب درمانگاه نشان بده؛ پرونده در یک ثانیه برای پزشکِ همین شیفت باز می‌شود.",
  },
  {
    icon: ShieldCheck,
    title: "پرونده محرمانه",
    desc: "دسترسی به پرونده فقط برای پزشکِ همان شیفت یا پزشکِ انتخابی شما امکان‌پذیر است.",
  },
];

/* ---------- شاخص‌های عملکرد محصول (ویژگی‌های واقعی محصول) ---------- */
const PRODUCT_METRICS = [
  { icon: Timer, to: 5, suffix: " دقیقه", label: "ثبت شرح‌حال هوشمند", desc: "میانگین گفت‌وگوی پذیرش" },
  { icon: FlaskConical, to: 8, suffix: " نوع", label: "تفسیر آزمایش", desc: "با پایگاه دانش پزشکی دکتر ۲۴۷" },
  { icon: HeartPulse, to: 4, suffix: " سطح", label: "فوریت رنگی", desc: "از سبز تا قرمز بحرانی" },
  { icon: Clock3, to: 24, suffix: "/۷", label: "دسترسی همیشگی", desc: "بدون نوبت و صف، هر ساعتی" },
];

/* ---------- نظرات بیماران: فقط نظرات واقعیِ ثبت‌شده در نظرسنجی (بدون هیچ دیتای ساختگی) ---------- */
interface RealFeedback {
  id: string;
  name: string;
  city: string | null;
  rating: number;
  comment: string;
}

/* ============================================================
   دسترسی سریع به دکتر و دارو — ابتدای سایت (بجای باکس سفارش دارو)
   چهار کارت خدمت، طراحی‌شده برای موبایل: شبکهٔ ۲×۲ که همهٔ کارت‌ها
   بدون اسکرول کنار هم دیده می‌شوند؛ در دسکتاپ یک ردیف چهارتایی.
   مورد ۴: عنوان درشت و درخشان با دو آیکون برق‌زننده + زیرنویس —
   به‌محض ورود، اولین چیزی که چشم را می‌گیرد.
   مورد ۵: آیکون با حلقهٔ نقطه‌چین چرخان، شاین عبوری، هالهٔ تنفس
   و نشان‌های شناور — جذاب‌تر و زنده‌تر از قبل.
   ============================================================ */
const QUICK_CARDS = [
  {
    key: "online-visit",
    title: "ویزیت آنلاین",
    desc: "بدون رفت‌وآمد؛ گفت‌وگوی متنی و تصویری با پزشک از هر جا",
    icon: Video,
    grad: "from-sky-500 to-indigo-500",
    strip: "from-sky-500 via-indigo-400 to-sky-400",
    glow: "active:shadow-sky-500/30",
    glowColor: "rgba(56, 130, 246, 0.35)",
    badge: "پرطرفدار",
    view: "online-visit" as const,
    /* مورد ۶ کاربر: کارت ویزیت آنلاین باید از بقیه بولدتر و دیده‌شدنی‌تر باشد */
    featured: true,
  },
  {
    key: "doctors",
    title: "پیش‌ویزیت حضوری",
    desc: "پزشکان فعال امروز را ببین و نوبت مطب بگیر",
    icon: Stethoscope,
    grad: "from-teal-500 to-emerald-500",
    strip: "from-teal-500 via-emerald-400 to-teal-400",
    glow: "active:shadow-emerald-500/30",
    glowColor: "rgba(16, 185, 129, 0.32)",
    badge: "امروز",
    view: "doctors" as const,
  },
  {
    key: "med-order",
    title: "دارو و داروخانه",
    desc: "داروی موردنیازت را سفارش بده؛ درِ خانه تحویل بگیر",
    icon: Pill,
    grad: "from-amber-500 to-orange-500",
    strip: "from-amber-500 via-orange-400 to-amber-400",
    glow: "active:shadow-amber-500/30",
    glowColor: "rgba(245, 158, 11, 0.32)",
    badge: "تحویل در منزل",
    view: "med-order" as const,
  },
  {
    key: "home-services",
    title: "خدمات پرستاری در منزل",
    desc: "سرم، تزریق، پانسمان و نمونه‌گیری — همه در خانه شما",
    icon: House,
    grad: "from-rose-500 to-pink-500",
    strip: "from-rose-500 via-pink-400 to-rose-400",
    glow: "active:shadow-rose-500/30",
    glowColor: "rgba(244, 63, 94, 0.3)",
    badge: "در خانه شما",
    view: "home-services" as const,
  },
  {
    /* مورد ۷ کاربر: باکس روانکاوی و مشاوره — کنار بقیهٔ خدمات در ابتدای صفحهٔ اصلی
       با نشان «برای اولین بار» و آیکون و انیمیشن شناور مثل بقیه */
    key: "counseling",
    title: "روانکاوی و مشاوره",
    desc: "گفت‌وگوی آرام با مشاور؛ همه‌چیز کاملاً محرمانه می‌ماند",
    icon: MessageCircleHeart,
    grad: "from-violet-500 to-fuchsia-500",
    strip: "from-violet-500 via-fuchsia-400 to-purple-400",
    glow: "active:shadow-violet-500/30",
    glowColor: "rgba(139, 92, 246, 0.32)",
    badge: "برای اولین بار",
    view: "counseling" as const,
  },
];

function QuickAccessCards() {
  const nav = useAppNav();
  /* دروازهٔ خدمات — کارت خدمتِ خاموش با نشان «به‌زودی» نمایش داده می‌شود */
  const { isEnabled } = useServices();
  /* مورد ۱۱ کاربر: عنوان، زیرنویس، عنوان کارت‌ها و برچسب‌ها از پنل ادمین قابل تغییر است */
  const t = useSiteContent();
  const quickTitle = t("home.quickTitle", "دسترسی سریع به دکتر و دارو");
  const quickSubtitle = t("home.quickSubtitle", "همهٔ خدمات با یک کلیک — روی هر کارت بزنید و شروع کنید");
  /* کارت‌های خاموش از پنل ادمین — کارت‌هایی که کلید «نمایش» شان خاموش است رندر نمی‌شوند */
  const visibleCards = QUICK_CARDS.filter((c) => t(`home.quick.${c.key}.show`, "on") === "on");
  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7" data-tour="quick-cards">
      {/* عنوان بخش — مورد ۴: درشت، درخشان و دیده‌شدنی به‌محض ورود */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="mb-1 flex flex-col items-center gap-2"
      >
        <div className="flex items-center justify-center gap-3">
          {/* دو آیکون برق‌زننده دو طرف عنوان — مورد ۴ */}
          <motion.span
            animate={{ scale: [1, 1.25, 1], rotate: [0, 15, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/40"
            aria-hidden
          >
            <Sparkles className="h-4 w-4" />
          </motion.span>
          <motion.h2
            animate={{ scale: [1, 1.02, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="quick-title-shimmer text-center text-[1.55rem] font-black leading-[1.5] tracking-tight sm:text-[2.1rem] sm:leading-[1.45]"
          >
            {quickTitle}
          </motion.h2>
          <motion.span
            animate={{ scale: [1, 1.25, 1], rotate: [0, -15, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/40"
            aria-hidden
          >
            <Zap className="h-4 w-4" />
          </motion.span>
        </div>
        {/* زیرنویس + خط متحرک — مورد ۴ */}
        <motion.span
          initial={{ opacity: 0, scaleX: 0.4 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/[0.08] px-4 py-1 text-[11px] font-black text-primary sm:text-xs"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" aria-hidden />
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
          </span>
          {quickSubtitle}
        </motion.span>
        <span className="h-[3px] w-40 rounded-full bg-gradient-to-l from-transparent via-primary/70 to-transparent" aria-hidden />
      </motion.div>

      {/* شبکهٔ کارت‌ها — موبایل: ۲×۲ + کارت پنجم تمام‌عرض / دسکتاپ: یک ردیف پنج‌تایی */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {visibleCards.map((s, i) => {
          /* دروازهٔ خدمات — کارت خدمتِ خاموش: نشان «به‌زودی» + کم‌رنگ؛ کلیک با پیام اطلاع‌رسانی بسته می‌شود */
          const off = !isEnabled(s.key);
          return (
          <motion.button
            key={s.key}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 * i, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: off ? 0 : -5 }}
            whileTap={{ scale: off ? 1 : 0.96 }}
            onClick={() => nav.navigate(s.view)}
            className={cn(
              "quick-shine quick-card-glow group relative flex flex-col items-center overflow-hidden rounded-2xl border bg-card p-3.5 text-center shadow-sm transition-[border-color,box-shadow,transform,background-color] duration-500 ease-out hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10 sm:rounded-3xl sm:p-5",
              s.glow,
              /* کارت پنجم (روانکاوی) در موبایل تمام‌عرض شود تا شبکه ۲×۲ بهم نریزد */
              s.key === "counseling" && "col-span-2 lg:col-span-1",
              /* مورد ۶ کاربر: کارت ویزیت آنلاین بولدتر و زیباتر از بقیه کارت‌ها */
              s.featured &&
                "ring-2 ring-sky-400/60 dark:ring-sky-400/45 shadow-lg shadow-sky-500/20 dark:shadow-sky-500/15 sm:-my-1 sm:py-6 z-[1] bg-gradient-to-b from-sky-500/[0.07] to-card",
              off && "opacity-70 grayscale-[35%] hover:border-border hover:shadow-sm"
            )}
            style={{ "--glow-color": s.glowColor, animationDelay: `${i * 0.5}s` } as React.CSSProperties}
          >
            {/* خط رنگی بالای کارت */}
            <span className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-l", s.strip)} aria-hidden />

            {/* نشان کوچک بالای کارت — خدمتِ خاموش: نشان «به‌زودی» کهربایی جای نشان معمول می‌نشیند */}
            <motion.span
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.35 + i * 0.1, type: "spring", stiffness: 300, damping: 16 }}
              className={cn(
                "absolute left-2 top-2 z-10 rounded-full px-2 py-0.5 text-[8.5px] font-black shadow-md sm:text-[9.5px]",
                off
                  ? "bg-gradient-to-l from-amber-500 to-orange-500 text-white"
                  : "bg-gradient-to-l from-primary to-emerald-400 text-white"
              )}
            >
              {off ? "به‌زودی" : t(`home.quick.${s.key}.badge`, s.badge) || s.badge}
            </motion.span>

            <span className="relative mb-2.5 inline-flex">
              {/* حلقهٔ نقطه‌چین چرخان دور آیکون — مورد ۵ */}
              <span className="quick-icon-ring" aria-hidden />
              <motion.span
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 2.4 + i * 0.3, repeat: Infinity, ease: "easeInOut" }}
                className={cn(
                  "relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 sm:h-14 sm:w-14",
                  s.grad
                )}
              >
                <s.icon className="h-6 w-6 sm:h-7 sm:w-7" />
              </motion.span>
            </span>

            <h3 className="text-[13px] font-black leading-6 sm:text-[15px]">
              {t(`home.quick.${s.key}.title`, s.title) || s.title}
            </h3>
            <p className="mt-1 hidden text-[11.5px] leading-5 text-muted-foreground sm:block">{s.desc}</p>

            <span className="quick-start-pill mt-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-[10.5px] font-black text-primary sm:mt-3 sm:text-[11px]">
              {off ? "فعال‌سازی به‌زودی" : "شروع"}
              <ArrowLeft className="h-3 w-3 transition-transform duration-300 group-hover:-translate-x-1" />
            </span>
          </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export function HomeView() {
  const nav = useAppNav();
  /* مورد ۱۱ کاربر: متن‌های بالای صفحه از پنل ادمین خوانده می‌شود (پیش‌فرض: همین متن‌ها) */
  const t = useSiteContent();
  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [stats, setStats] = useState<LiveStats | null>(null);
  /* نظرات واقعی از نظرسنجی بیماران */
  const [feedback, setFeedback] = useState<RealFeedback[]>([]);
  const [fbAvg, setFbAvg] = useState<number | null>(null);

  useEffect(() => {
    /* خواست مدیر (مورد ۱۰): بخش «پزشک خودت را انتخاب کن» فقط پزشکانی است که
       برایشان شیفت حضوری ثبت شده — نه پزشک بدون شیفت، نه پزشک فقط-آنلاین */
    publicFetch<{ doctors: PublicDoctor[] }>("/api/doctors")
      .then((d) => setDoctors(d.doctors.filter((x) => !x.isOnlineOnly && x.hasShifts).slice(0, 4)))
      .catch(() => {});
    publicFetch<LiveStats>("/api/stats")
      .then(setStats)
      .catch(() => {});
    publicFetch<{ feedback: RealFeedback[]; average: number | null }>("/api/feedback?take=6")
      .then((r) => {
        setFeedback(r.feedback);
        setFbAvg(r.average);
      })
      .catch(() => {});
  }, []);

  const liveStats = [
    { icon: Stethoscope, to: stats?.doctors ?? 0, suffix: "", label: "پزشک ثبت‌شده" },
    { icon: Activity, to: stats?.onShift ?? 0, suffix: "", label: "پزشک در شیفت" },
    { icon: FileCheck2, to: stats?.doneVisits ?? 0, suffix: "", label: "ویزیت انجام‌شده" },
    { icon: UserRoundSearch, to: stats?.waitingVisits ?? 0, suffix: "", label: "پذیرش در انتظار" },
  ];

  return (
    <div>
      {/* خواست مدیر: دکمهٔ بازگشت به ابتدای صفحه — فقط در همین صفحهٔ اصلی؛
          با اسکرول از محدودهٔ اول ظاهر و با برگشتن به بالا حذف می‌شود */}
      <ScrollTopButton />

      {/* مورد ۱۵: بنر «۲۴۷ یعنی چه؟» از صفحه اول حذف شد — به صفحه «درباره ما» در فوتر منتقل شد */}

      {/* ============ دسترسی سریع به دکتر و دارو (بجای باکس سفارش دارو — ابتدای سایت) ============ */}
      <QuickAccessCards />

      {/* ================= مورد ۶: بنر کدهای تخفیف فعال (اطلاع‌رسانی با قابلیت کپی) ================= */}

      {/* ================= HERO: متن + ویترین چرخان امکانات ================= */}
      <section className="relative overflow-hidden">
        <div className="blob w-96 h-96 bg-teal-400/40 -top-24 -right-24" aria-hidden />
        <div className="blob w-80 h-80 bg-emerald-400/30 top-40 -left-24 [animation-delay:2s]" aria-hidden />
        {/* آیکون‌ها و قرص‌های شناور پزشکی — پشت کل بخش قهرمان */}
        <HeroDecor />

        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <FadeIn>
              <Badge variant="outline" className="mb-5 gap-1.5 rounded-full border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-bold text-primary">
                <Sparkles className="h-4 w-4" />
                {t("hero.badge", "پذیرش هوشمند پزشکی، قبل از ویزیت")}
              </Badge>
            </FadeIn>
            <FadeIn delay={0.08}>
              <h1 className="text-4xl sm:text-5xl lg:text-[3.3rem] font-black leading-[1.4]">
                {t("hero.title", "خیالت راحت؛ شرح‌حالت قبل از مطب آماده است.")}
              </h1>
            </FadeIn>
            <FadeIn delay={0.16}>
              <p className="mt-5 max-w-xl text-base sm:text-lg leading-8 text-muted-foreground">
                {t("hero.subtitle", "همین‌جا، از خانه، با دستیار هوشمند صحبت کن؛ مثل یک پرستار حوصله‌مند، همه سؤال‌های مهم را می‌پرسد، علائم خطر را زود می‌بیند و پرونده‌ات را با یک کد یکتا روی میز پزشک می‌گذارد. وقت ویزیت فقط برای معاینه و درمان می‌ماند — نه برای تکرار ماجرای بیماری.")}
              </p>
            </FadeIn>
            <FadeIn delay={0.24} className="mt-8 flex flex-wrap items-center gap-3">
              {/* مورد ۶ کاربر: دکمهٔ اصلی سایت — مستقیم به «ویزیت آنلاین» و انتخاب پزشک می‌رود */}
              <motion.button
                onClick={() => nav.navigate("online-visit")}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                className="btn-hero-cta shine-btn cta-glow group relative inline-flex min-h-13 items-center gap-2.5 rounded-full px-8 py-4 text-base font-black sm:px-10 sm:text-lg"
                aria-label={t("hero.ctaPrimary", "شروع ویزیت آنلاین")}
              >
                <motion.span
                  animate={{ rotate: [0, 14, -10, 0] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/40 backdrop-blur"
                  aria-hidden
                >
                  <Sparkles className="h-5 w-5" />
                </motion.span>
                {t("hero.ctaPrimary", "شروع ویزیت آنلاین")}
                <ArrowLeft className="h-5 w-5 transition-transform duration-300 group-hover:-translate-x-1.5" aria-hidden />
                <span className="absolute -top-px inset-x-6 h-[2px] rounded-full bg-gradient-to-l from-transparent via-white/70 to-transparent" aria-hidden />
              </motion.button>
              {/* مورد ۳: دکمهٔ پزشکان — صریح می‌گوید «ویزیت حضوری» تا با ویزیت آنلاین قاطی نشود */}
              <Button
                size="lg"
                onClick={() => nav.navigate("doctors")}
                className="btn-docs-cta group relative inline-flex min-h-13 items-center gap-2.5 rounded-full px-7 py-4 text-base font-black sm:px-9"
                aria-label="مشاهده پزشکان ویزیت حضوری"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/40 backdrop-blur transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
                  aria-hidden
                >
                  <Stethoscope className="h-5 w-5" />
                </span>
                مشاهده پزشکان ویزیت حضوری
                <ArrowLeft className="h-5 w-5 transition-transform duration-300 group-hover:-translate-x-1.5" aria-hidden />
              </Button>
            </FadeIn>
            {/* تغییر ۱۲ کاربر: نوار اعتمادساز کوچک زیر دکمه‌ها — سه چیز که بیمار قبل از ورود می‌خواهد بداند */}
            <FadeIn delay={0.3}>
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                {[
                  { icon: ShieldCheck, text: "پرداخت امن و شفاف" },
                  { icon: Clock3, text: "پشتیبانی ۲۴ ساعته، ۷ روز هفته" },
                  { icon: QrCode, text: "بدون کاغذ؛ پرونده در گوشی شما" },
                ].map((c) => (
                  <span key={c.text} className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <c.icon className="h-3 w-3" />
                    </span>
                    {c.text}
                  </span>
                ))}
              </div>
            </FadeIn>
          </div>

          {/* ویترین چرخان امکانات — پذیرش هوشمند / تحلیل آزمایش / پرونده و نسخه */}
          <FadeIn delay={0.15} className="relative">
            <div className="relative mx-auto max-w-lg lg:max-w-none">
              {/* قرص‌ها و کپسول‌های شناور پشت کارت پیش‌نمایش */}
              <PreviewDecor />
              <motion.div
                className="float-slower absolute -top-4 right-2 sm:right-4 z-10 rounded-full border bg-card/95 backdrop-blur px-3.5 py-2 shadow-lg"
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 }}
              >
                <p className="flex items-center gap-1.5 text-xs font-bold">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white text-[10px]">
                    <PlayCircle className="h-3 w-3" />
                  </span>
                  ببین چطور کار می‌کند
                </p>
              </motion.div>

              <PreviewShowcase />
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ================= آمار و شاخص‌های عملکرد ================= */}
      <section className="reveal relative overflow-hidden py-12 lg:py-16" id="stats">
        <SectionDecor seed={1} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRODUCT_METRICS.map((m, i) => (
              <FadeIn key={m.label} delay={i * 0.07}>
                <div className="card-hover group relative overflow-hidden rounded-3xl border bg-card p-6 text-center">
                  <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-teal-500 to-emerald-400 opacity-70" aria-hidden />
                  <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:-rotate-6 group-hover:bg-primary group-hover:text-white">
                    <m.icon className="h-6 w-6" />
                  </span>
                  <p className="text-3xl font-black text-foreground">
                    <Counter to={m.to} suffix={m.suffix} />
                  </p>
                  <p className="mt-1 text-sm font-black">{m.label}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{m.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>

          {/* آمار زنده و واقعی از پایگاه داده */}
          <FadeIn delay={0.2}>
            <div className="mt-5 rounded-3xl border border-primary/25 bg-gradient-to-l from-teal-600/[0.06] to-emerald-500/[0.06] p-5">
              <p className="mb-4 flex items-center gap-2 text-xs font-black text-primary">
                <Gauge className="h-4 w-4" />
                آمار زنده پلتفرم
                <span className="relative ml-1 flex h-2 w-2">
                  <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {liveStats.map((s) => (
                  <div key={s.label} className="rounded-2xl border bg-card/70 p-3.5 text-center transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                    <s.icon className="mx-auto mb-1.5 h-5 w-5 text-primary" />
                    <p className="text-xl font-black text-foreground">
                      <Counter to={s.to} suffix={s.suffix} />
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground font-semibold">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ================= دکتر ۲۴۷ در یک نگاه ================= */}
      <section className="reveal relative overflow-hidden bg-secondary/40 py-16 lg:py-20" id="journey">
        <SectionDecor seed={1} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle
            badge="مسیر کامل بیمار"
            title={<>دکتر ۲۴۷ <span className="gradient-text">در یک نگاه</span></>}
            subtitle="از اولین سلام تا نسخه و پیگیری؛ کل مسیر را یک‌جا ببین، قدم به قدم."
          />
          <div className="relative">
            {/* خط اتصال */}
            <div className="absolute top-10 right-[10%] left-[10%] hidden border-t-2 border-dashed border-primary/35 lg:block" aria-hidden />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { icon: MessagesSquare, title: "شروع گفت‌وگو", desc: "از خانه یا با اسکن QR در درب درمانگاه" },
                { icon: BrainCircuit, title: "مصاحبه هوشمند", desc: "سؤال‌های حیاتی، شناسایی علائم خطر، پیوست آزمایش" },
                { icon: QrCode, title: "کد یکتا و ارجاع", desc: "کد + QR + سطح فوریت رنگی صادر می‌شود" },
                { icon: Stethoscope, title: "ویزیت پزشک", desc: "پرونده آماده؛ تمرکز کامل روی معاینه" },
                { icon: FileCheck2, title: "نسخه و پیگیری", desc: "نسخه پزشک و روند پرونده با کد ویزیت" },
              ].map((j, i) => (
                <FadeIn key={j.title} delay={i * 0.1} className="relative">
                  <div className="card-hover h-full rounded-3xl border bg-card p-5 text-center">
                    <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-lg shadow-teal-500/25 transition-transform duration-300 hover:scale-110 hover:-rotate-6">
                      <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-400" aria-hidden />
                      <j.icon className="relative h-7 w-7" />
                      <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-foreground text-xs font-black text-background">
                        {(i + 1).toLocaleString("fa-IR")}
                      </span>
                    </div>
                    <h3 className="mb-1.5 font-bold">{j.title}</h3>
                    <p className="text-xs leading-6 text-muted-foreground">{j.desc}</p>
                  </div>
                </FadeIn>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= FEATURES ================= */}
      <section className="reveal relative overflow-hidden py-16 lg:py-20">
        <SectionDecor seed={2} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle
            badge="چرا دکتر ۲۴۷؟"
            title={<>فناوری‌ای که <span className="gradient-text">تجربه ویزیت</span> را عوض می‌کند</>}
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <FadeIn key={f.title} delay={i * 0.06}>
                <div className="card-hover group h-full rounded-3xl border bg-card p-6">
                  <div className="icon-wiggle mb-4 flex h-13 w-13 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-white group-hover:scale-110 group-hover:rotate-6 group-hover:shadow-lg group-hover:shadow-teal-500/30">
                    <f.icon className="h-6 w-6" />
                  </div>
                  <h3 className="mb-2 font-bold">{f.title}</h3>
                  <p className="text-sm leading-7 text-muted-foreground">{f.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ================= DOCTORS ================= */}
      <section className="reveal relative overflow-hidden bg-secondary/40 py-16 lg:py-20">
        <SectionDecor seed={3} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle
            badge="تیم پزشکان"
            title={<>پزشک خودت را <span className="gradient-text">انتخاب کن</span></>}
            subtitle="پزشکت را همین‌جا انتخاب کن؛ پرونده‌ات مستقیم روی میز همان پزشک می‌رود."
          />
          {doctors.length === 0 ? (
            <FadeIn>
              <div className="mx-auto max-w-md rounded-3xl border border-dashed border-primary/30 bg-card/60 p-8 text-center">
                <Stethoscope className="mx-auto mb-3 h-10 w-10 text-primary/60" />
                <h3 className="font-bold">هنوز پزشک حضوری ثبت نشده است</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  تیم پزشکی حضوری به‌زودی توسط مدیر سامانه اضافه می‌شود؛ اگر دنبال ویزیت آنلاین هستید، از بخش «ویزیت آنلاین» پزشک انتخاب کنید.
                </p>
              </div>
            </FadeIn>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {doctors.map((d, i) => {
                /* مورد ۳: رنگ متمایز هر کارت پزشک — چرخش روی ۸ تم گرادیانی */
                const homeThemes = [
                  "from-teal-400 to-emerald-400",
                  "from-violet-400 to-fuchsia-400",
                  "from-rose-400 to-pink-400",
                  "from-amber-400 to-orange-400",
                  "from-sky-400 to-blue-400",
                  "from-indigo-400 to-blue-400",
                  "from-lime-400 to-emerald-400",
                  "from-fuchsia-400 to-purple-400",
                ];
                const ringCls = homeThemes[i % homeThemes.length];
                return (
                <FadeIn key={d.id} delay={i * 0.08}>
                  {/* کارت زیبا و جلوه‌دار پزشک — عکس بزرگ، نام و تخصص، توضیحات،
                      نرخ ویزیت و دکمه شروع پذیرش هوشمند؛ بدون نوار/مستطیل سبز اضافه */}
                  <div className="group relative flex h-full flex-col items-center overflow-hidden rounded-3xl border bg-gradient-to-b from-primary/[0.07] via-card to-card p-5 text-center shadow-lg shadow-teal-500/[0.07] transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/45 hover:shadow-xl hover:shadow-teal-500/15 sm:p-6">
                    {/* درخشش نرم پشت عکس — جلوه ویژه کارت */}
                    <span className="pointer-events-none absolute -top-14 left-1/2 h-36 w-36 -translate-x-1/2 rounded-full bg-gradient-to-br from-teal-400/25 to-emerald-300/10 opacity-70 blur-2xl transition-opacity duration-300 group-hover:opacity-100" aria-hidden />
                    <div className="relative mb-4">
                      {/* عکس بزرگ پزشک با حلقه گرادیان اختصاصی — کمی بزرگ‌تر از قبل (خواست صاحب سایت) */}
                      <span className={`block rounded-full bg-gradient-to-br p-[3.5px] shadow-xl shadow-teal-500/20 transition-transform duration-300 group-hover:scale-[1.03] ${ringCls}`}>
                        <DoctorPhotoAvatar doctorId={d.id} name={d.name} hasPhoto={d.hasPhoto} size={104} ring={false} />
                      </span>
                    </div>
                    <h3 className="font-black">{d.name}</h3>
                    <p className="mt-1 text-xs font-bold text-primary">{d.specialty}</p>
                    {d.bio && (
                      <p className="mt-2.5 line-clamp-3 text-xs leading-6 text-muted-foreground" title={d.bio}>{d.bio}</p>
                    )}
                    <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 px-3 py-1.5 text-[12.5px] font-black text-white shadow-md shadow-emerald-500/25 sm:text-[13px]">
                      <Banknote className="h-4 w-4" />
                      {(d.visitRate ?? 0) > 0 ? `نرخ ویزیت: ${faToman(d.visitRate ?? 0)}` : "نرخ ویزیت: طبق تعرفه سامانه"}
                    </p>
                    <Button
                      onClick={() => nav.navigate("triage", { doctor: d.slug, kind: "inperson" })}
                      className="btn-med mt-4 w-full rounded-xl"
                    >
                      {/* خواست مدیر: دکمهٔ کارت پزشک = «شروع پیش‌ویزیت حضوری» — بدون دکمهٔ جداگانه */}
                      شروع پیش‌ویزیت حضوری
                    </Button>
                  </div>
                </FadeIn>
                );
              })}
            </div>
          )}
          <FadeIn className="mt-8 text-center">
            <Button variant="outline" onClick={() => nav.navigate("doctors")} className="rounded-full border-primary/30 px-8 hover:bg-primary/10 hover:border-primary">
              مشاهده همه پزشکان
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </FadeIn>
        </div>
      </section>

      {/* ================= نظرات واقعی بیماران (از نظرسنجی) ================= */}
      <section className="reveal relative overflow-hidden py-16 lg:py-20" id="reviews">
        <div className="blob w-72 h-72 bg-teal-400/25 top-20 -left-20" aria-hidden />
        <SectionDecor seed={0} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle
            badge="تجربه کاربران"
            title={<>بیماران <span className="gradient-text">چه می‌گویند؟</span></>}
            subtitle="حرف واقعی بیمارانی که تجربه‌شان را نوشته‌اند؛ نه یک نظر ساختگی، نه یک کلمه اضافه."
          />
          {feedback.length === 0 ? (
            <FadeIn>
              <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-primary/35 bg-card/70 p-10 text-center">
                <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-600 dark:text-amber-400">
                  <Star className="h-7 w-7" />
                </span>
                <p className="text-lg font-black">هنوز نظری ثبت نشده است</p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">
                  تو اولین نفری باش که تجربه‌ات را می‌نویسد؛ نظر تو همین‌جا برای بیماران بعدی نمایش داده می‌شود.
                </p>
                <Button onClick={() => nav.navigate("feedback")} className="btn-accent mt-5 rounded-full px-7">
                  <Star className="h-4.5 w-4.5" />
                  ثبت نظر در نظرسنجی
                </Button>
              </div>
            </FadeIn>
          ) : (
            <>
              {fbAvg !== null && (
                <FadeIn>
                  <div className="mx-auto mb-6 flex w-fit items-center gap-3 rounded-full border border-amber-300/60 bg-amber-500/10 px-5 py-2">
                    <span className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className={s <= Math.round(fbAvg) ? "h-4 w-4 fill-amber-400 text-amber-400" : "h-4 w-4 text-muted-foreground/30"} />
                      ))}
                    </span>
                    <span className="text-sm font-black">{fbAvg.toLocaleString("fa-IR")} از ۵</span>
                    <span className="text-xs text-muted-foreground">میانگین رضایت نظرسنجی بیماران</span>
                  </div>
                </FadeIn>
              )}
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {feedback.map((t, i) => (
                  <FadeIn key={t.id} delay={i * 0.07}>
                    <figure className="group relative h-full overflow-hidden rounded-3xl border bg-card p-6 transition-all duration-500 hover:-translate-y-2 hover:border-primary/45 hover:shadow-2xl hover:shadow-teal-900/15">
                      {/* نوار رنگی بالای کارت */}
                      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-teal-500 via-emerald-400 to-teal-500 opacity-80" aria-hidden />
                      <Quote className="absolute left-5 top-7 h-10 w-10 text-primary/10 transition-all duration-500 group-hover:scale-125 group-hover:text-primary/20" aria-hidden />
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex gap-0.5" aria-label={`${t.rating.toLocaleString("fa-IR")} از ۵ ستاره`}>
                          {Array.from({ length: 5 }).map((_, s) => (
                            <motion.span
                              key={s}
                              initial={{ opacity: 0, scale: 0 }}
                              whileInView={{ opacity: 1, scale: 1 }}
                              viewport={{ once: true }}
                              transition={{ delay: 0.2 + s * 0.06 }}
                            >
                              <Star
                                className={`h-4 w-4 ${s < t.rating ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700"}`}
                              />
                            </motion.span>
                          ))}
                        </div>
                        <span className="flex items-center gap-1 rounded-full border border-emerald-300/60 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-black text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-400">
                          <BadgeCheck className="h-3 w-3" />
                          تجربه واقعی کاربر
                        </span>
                      </div>
                      <blockquote className="relative text-sm leading-8 text-foreground/90">
                        {t.comment}
                      </blockquote>
                      <figcaption className="mt-5 flex items-center gap-3 border-t border-border/60 pt-4">
                        <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-400 text-base font-black text-white shadow-md transition-transform duration-300 group-hover:scale-110">
                          {t.name.replace(" ", "‌").charAt(0)}
                          <span className="absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-card bg-emerald-400" />
                        </span>
                        <span>
                          <span className="block text-sm font-bold">{t.name}</span>
                          <span className="block text-xs text-muted-foreground">{t.city ?? "کاربر دکتر ۲۴۷"}</span>
                        </span>
                      </figcaption>
                    </figure>
                  </FadeIn>
                ))}
              </div>
              <FadeIn>
                <div className="mt-8 text-center">
                  <Button onClick={() => nav.navigate("feedback")} variant="outline" className="rounded-full border-amber-400/50 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300">
                    <Star className="h-4.5 w-4.5" />
                    تو هم نظرت را بنویس
                  </Button>
                </div>
              </FadeIn>
            </>
          )}
        </div>
      </section>

      {/* ================= سوالات متداول ================= */}
      <div className="relative overflow-hidden">
        <SectionDecor seed={1} />
        <div className="relative">
          <FaqSection view="home" />
        </div>
      </div>
    </div>
  );
}
