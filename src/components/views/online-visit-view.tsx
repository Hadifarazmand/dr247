"use client";

/* ============================================================
   ویزیت آنلاین — چیدمان جدید (خواست صاحب سایت)
   ترتیب صفحه: اول کادر جست‌وجو، بعد «مشاوره با پزشک و متخصص»
   (چیپ‌های تخصص + کارت‌های جمع‌وجور پزشکان با اسکرول افقی
   مثل اسنپ‌دکتر)، بعد دو باکس خدماتی + اسلایدر عکس.
   بیمار بدون اسکرول طولانی، همان بالا پزشک را می‌بیند.
   ============================================================ */

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  Brain,
  Baby,
  Bone,
  ChevronLeft,
  ChevronRight,
  Clock3,
  House,
  Loader2,
  MessageCircleHeart,
  MonitorSmartphone,
  PackageCheck,
  Pill,
  Ribbon,
  ScanLine,
  Search,
  ShieldCheck,
  ShieldPlus,
  Sparkles,
  Star,
  Stethoscope,
  Activity,
  Syringe,
  TimerOff,
  Video,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { publicFetch } from "@/lib/api-client";
import { faToman } from "@/lib/invoice";
import { useAppNav } from "@/components/app-nav";
import { cn } from "@/lib/utils";

interface OnlineDoctor {
  id: string;
  slug: string;
  name: string;
  specialty: string;
  bio: string | null;
  experienceYears: number;
  rating: number;
  /* نرخ ویزیت آنلاین پزشک */
  visitRate?: number;
  /* فلگ وجود عکس پروفایل */
  hasPhoto?: boolean;
}

/* چرخه ویزیت آنلاین — چهار گام ساده (پایین صفحه، داخل یک باکس کلی) */
const STEPS = [
  { icon: MonitorSmartphone, title: "پزشک آنلاین را انتخاب کن", desc: "از فهرست پزشکانِ همین صفحه" },
  { icon: MessageCircleHeart, title: "پذیرش هوشمند را کامل کن", desc: "حدود ۵ دقیقه گفت‌وگو با دستیار" },
  { icon: Wifi, title: "پزشک پرونده‌ات را باز می‌کند", desc: "همان لحظه در صفحه پیگیری می‌بینی" },
  { icon: House, title: "مشاوره و نسخه، بدون مراجعه حضوری", desc: "نسخه و پیگیری در پرونده‌ات ثبت می‌شود" },
];

/* تخصص‌های ثابت بخش «مشاوره با پزشک و متخصص» — کلیک → صفحهٔ همان تخصص */
const SPECIALTIES = [
  { key: "عمومی", icon: Stethoscope, grad: "from-teal-500 to-emerald-500" },
  { key: "زنان و زایمان", icon: Ribbon, grad: "from-rose-500 to-pink-500" },
  { key: "داخلی", icon: Activity, grad: "from-sky-500 to-blue-500" },
  { key: "عفونی", icon: ShieldPlus, grad: "from-orange-500 to-amber-500" },
  { key: "ارتوپدی", icon: Bone, grad: "from-indigo-500 to-violet-500" },
  { key: "کودکان", icon: Baby, grad: "from-cyan-500 to-sky-500" },
  { key: "مغز و اعصاب", icon: Brain, grad: "from-fuchsia-500 to-purple-500" },
  { key: "رادیولوژی", icon: ScanLine, grad: "from-slate-500 to-gray-600" },
];

/* اسلایدر عکس‌ها — دو تصویر گرافیکی AI با تایمر و لینک */
const SLIDES = [
  {
    key: "serum",
    img: "/images/slider-serum.webp",
    title: "سرم‌تراپی تخصصی مخصوص بیماران آنفولانزا",
    desc: "وصل سرم و تزریقات، در خانه و بدون مسیر",
    cta: "در منزل",
    icon: Syringe,
    grad: "from-sky-600/90 to-cyan-500/85",
    action: { view: "nursing" as const, params: { service: "iv" } as Record<string, string> },
  },
  {
    key: "counsel",
    img: "/images/slider-counseling.webp",
    title: "مشاوره و روانکاوی در منزل",
    desc: "گفتگوی آرامش‌بخش با کارشناس، حفظ کامل اسرار",
    cta: "ثبت درخواست",
    icon: MessageCircleHeart,
    grad: "from-violet-600/90 to-fuchsia-500/85",
    action: { view: "counseling" as const, params: {} as Record<string, string> },
  },
];

const SLIDE_MS = 4500;

/* تم رنگی کارت‌های پزشک — هر پزشک یک هالهٔ رنگی متمایز */
const CARD_TINTS = [
  { ring: "hover:border-teal-400/70", glow: "hover:shadow-teal-500/20", chip: "bg-teal-500/10 text-teal-600 dark:text-teal-300", dot: "bg-teal-500" },
  { ring: "hover:border-violet-400/70", glow: "hover:shadow-violet-500/20", chip: "bg-violet-500/10 text-violet-600 dark:text-violet-300", dot: "bg-violet-500" },
  { ring: "hover:border-rose-400/70", glow: "hover:shadow-rose-500/20", chip: "bg-rose-500/10 text-rose-600 dark:text-rose-300", dot: "bg-rose-500" },
  { ring: "hover:border-sky-400/70", glow: "hover:shadow-sky-500/20", chip: "bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-500" },
  { ring: "hover:border-amber-400/70", glow: "hover:shadow-amber-500/20", chip: "bg-amber-500/10 text-amber-600 dark:text-amber-300", dot: "bg-amber-500" },
  { ring: "hover:border-indigo-400/70", glow: "hover:shadow-indigo-500/20", chip: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300", dot: "bg-indigo-500" },
];

export function OnlineVisitView() {
  const nav = useAppNav();
  const [doctors, setDoctors] = useState<OnlineDoctor[] | null>(null);
  /* فیلتر تخصص پزشکان آنلاین */
  const [specialty, setSpecialty] = useState("");
  /* جست‌وجوی پزشک / تخصص — کادر رنگی اولِ صفحه */
  const [query, setQuery] = useState("");
  /* فیلتر «برترین عملکرد» — رتبه‌بندی بر اساس نظرات بیماران از بالا به پایین */
  const [topRated, setTopRated] = useState(false);
  /* اسلایدر — اسلاید فعال + توقف تایمر روی هاور */
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    /* بار اول + به‌روزرسانی خودکار هر ۶۰ ثانیه */
    const load = () =>
      publicFetch<{ doctors: OnlineDoctor[] }>("/api/doctors/online")
        .then((r) => setDoctors(r.doctors))
        .catch(() => setDoctors([]));
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);

  /* تایمر اسلایدر — هر ۴/۵ ثانیه اسلاید بعدی؛ روی هاور توقف */
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), SLIDE_MS);
    return () => clearInterval(t);
  }, [paused]);

  /* فهرست یکتای تخصص‌های موجود بین پزشکان آنلاین */
  const specialties = useMemo(() => {
    const set = new Set<string>();
    for (const d of doctors ?? []) {
      const s = (d.specialty ?? "").trim();
      if (s) set.add(s);
    }
    return [...set];
  }, [doctors]);

  const filtered = useMemo(() => {
    let list = doctors ?? [];
    if (specialty) list = list.filter((d) => d.specialty === specialty);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.specialty.toLowerCase().includes(q) ||
          (d.bio ?? "").toLowerCase().includes(q)
      );
    }
    /* برترین عملکرد — مرتب‌سازی بر اساس امتیاز نظرات بیماران از بالا به پایین */
    if (topRated) list = [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return list;
  }, [doctors, specialty, query, topRated]);

  const current = SLIDES[slide];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="ویزیت آنلاین"
        title={<>ویزیت از خانه، <span className="gradient-text">بدون صف و مسیر</span></>}
        subtitle="پزشک آنلاین را همین‌جا انتخاب کن، پذیرش هوشمند را از منزل کامل کن و بدون رفت‌وآمد ویزیت بگیر."
      />

      {/* ============ گام ۱ — کادر جست‌وجو، اولِ صفحه ============ */}
      <FadeIn>
        <div className="relative mb-5 sm:mb-6">
          <span className="absolute inset-0 -z-10 rounded-2xl bg-gradient-to-l from-sky-500/40 via-violet-500/40 to-fuchsia-500/40 blur-md opacity-60" aria-hidden />
          <div className="flex items-center gap-2.5 rounded-2xl border-2 border-sky-400/40 bg-card px-4 py-3 shadow-md focus-within:border-sky-500/70 focus-within:shadow-lg focus-within:shadow-sky-500/15 transition-all">
            <Search className="h-5 w-5 shrink-0 text-sky-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست و جو پزشک، بیمار یا تخصص"
              aria-label="جست و جو پزشک، بیمار یا تخصص"
              className="dr247-search-input h-7 w-full flex-1 bg-transparent text-sm font-bold outline-none placeholder:font-black placeholder:text-[13px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="پاک کردن جست‌وجو"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </FadeIn>

      {/* ============ گام ۲ — مشاوره با پزشک و متخصص (چیپ‌های تخصص) ============ */}
      <FadeIn delay={0.05}>
        <div className="mb-4 sm:mb-5">
          <h2 className="mb-1 flex items-center justify-center gap-2 text-base font-black sm:text-lg">
            <Stethoscope className="h-5 w-5 text-primary" />
            مشاوره با <span className="gradient-text">پزشک و متخصص</span>
          </h2>
          <p className="mb-4 text-center text-xs font-semibold text-muted-foreground">
            تخصص را انتخاب کن؛ پزشکان همان تخصص در صفحهٔ جداگانه نمایش داده می‌شوند
          </p>
          {/* اسکرول افقی در موبایل و ویندوز — همهٔ تخصص‌ها دیده می‌شوند */}
          <div className="dr247-hscroll -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
            {SPECIALTIES.map((sp, i) => (
              <motion.button
                key={sp.key}
                type="button"
                onClick={() => nav.navigate("specialty-doctors", { specialty: sp.key })}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + i * 0.04 }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.94 }}
                className="group flex w-[86px] shrink-0 flex-col items-center gap-2 rounded-2xl border bg-card p-3 text-center shadow-sm transition-all duration-300 hover:border-primary/50 hover:shadow-lg sm:w-[104px] sm:p-4"
              >
                <motion.span
                  animate={{ y: [0, -3, 0] }}
                  transition={{ duration: 2.4 + (i % 4) * 0.25, repeat: Infinity, ease: "easeInOut" }}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md transition-transform duration-500 group-hover:scale-110 sm:h-12 sm:w-12",
                    sp.grad
                  )}
                >
                  <sp.icon className="h-5 w-5 sm:h-6 sm:w-6" />
                </motion.span>
                <span className="text-[10.5px] font-black leading-4 sm:text-[11.5px]">{sp.key}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </FadeIn>

      {/* ============ گام ۳ — فهرست پزشکان آنلاین (کارت جمع‌وجور + اسکرول افقی) ============ */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Video className="h-5 w-5 text-sky-500" />
        <h2 className="text-lg font-black">پزشکان ویزیت آنلاین</h2>
        {doctors && (
          <span className="rounded-full bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-black text-sky-600 dark:text-sky-300">
            {filtered.length.toLocaleString("fa-IR")} پزشک
          </span>
        )}
        {/* فیلتر «برترین عملکرد» — رتبه‌بندی بر اساس نظرات بیماران */}
        <button
          type="button"
          onClick={() => setTopRated((v) => !v)}
          className={cn(
            "seg-btn ms-auto inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-all sm:text-xs",
            topRated
              ? "border-amber-400 bg-gradient-to-l from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25"
              : "border-amber-400/50 bg-card text-amber-600 hover:border-amber-400 hover:bg-amber-500/10 dark:text-amber-300"
          )}
        >
          <Star className={cn("h-3.5 w-3.5", topRated && "fill-white")} />
          برترین عملکرد
        </button>
        {/* فیلتر تخصص موجود در پزشکان */}
        {specialties.length > 1 && (
          <div className="dr247-hscroll flex w-full gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSpecialty("")}
              className={cn(
                "seg-btn shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-all",
                specialty === ""
                  ? "border-sky-500 bg-sky-600 text-white shadow-md shadow-sky-500/25"
                  : "border-border bg-card hover:border-sky-400 hover:text-sky-600 dark:hover:text-sky-300"
              )}
            >
              همه تخصص‌ها
            </button>
            {specialties.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpecialty(s)}
                className={cn(
                  "seg-btn shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-all",
                  specialty === s
                    ? "border-sky-500 bg-sky-600 text-white shadow-md shadow-sky-500/25"
                    : "border-border bg-card hover:border-sky-400 hover:text-sky-600 dark:hover:text-sky-300"
                )}
              >
                <Stethoscope className="me-1 inline h-3 w-3" />
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {doctors === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-sky-400/40 bg-sky-500/[0.04] p-8 text-center sm:p-10">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
            <Video className="h-7 w-7" />
          </span>
          <p className="text-lg font-black">
            {doctors.length === 0
              ? "هنوز پزشک آنلاینی ثبت نشده است"
              : query
                ? `نتیجه‌ای برای «${query}» پیدا نشد`
                : `در تخصص «${specialty}» فعلاً پزشک آنلاینی نیست`}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">
            {doctors.length === 0
              ? "پزشکان ویزیت آنلاین توسط مدیر سیستم در پنل مدیریت ثبت می‌شوند؛ به‌محض ثبت، همین‌جا نمایش داده می‌شوند."
              : "می‌توانید عبارت جست‌وجو یا فیلتر را بردارید و از بین همه پزشکان آنلاین انتخاب کنید."}
          </p>
        </div>
      ) : (
        /* ردیف افقی کارت‌های جمع‌وجور — مثل اسنپ‌دکتر؛ اسکرول افقی در موبایل و ویندوز */
        <div className="relative -mx-4 sm:mx-0">
          <div className="dr247-hscroll flex gap-3 overflow-x-auto px-4 pb-3 sm:px-1 snap-x snap-mandatory">
            {filtered.map((d, i) => {
              const tint = CARD_TINTS[i % CARD_TINTS.length];
              return (
                <motion.div
                  key={d.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.05, 0.35) }}
                  whileHover={{ y: -5 }}
                  className={cn(
                    "group relative flex w-[236px] shrink-0 snap-start flex-col overflow-hidden rounded-[1.4rem] border bg-card p-3.5 shadow-sm transition-all duration-300 sm:w-[248px] sm:rounded-[1.6rem] sm:p-4",
                    tint.ring,
                    tint.glow,
                    "hover:shadow-xl"
                  )}
                >
                  <span className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-l", tint.chip)} aria-hidden />

                  {/* سرصفحهٔ کارت — عکس دایره‌ای با حلقه رنگی + نقطه سبز آنلاین */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="relative inline-block shrink-0 rounded-full bg-gradient-to-br from-teal-400 to-sky-500 p-[2.5px] shadow-md">
                        <span
                          className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full bg-card text-lg font-black text-foreground sm:h-[76px] sm:w-[76px]"
                          aria-hidden
                        >
                          <DoctorMiniAvatar doctorId={d.id} name={d.name} hasPhoto={d.hasPhoto} />
                        </span>
                        <span className={cn("absolute -bottom-0 left-0 h-3.5 w-3.5 rounded-full border-2 border-card", tint.dot)} aria-hidden />
                      </span>
                      {/* چیپ امتیاز — ستارهٔ کهربایی */}
                      <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-black text-amber-600 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {d.rating.toLocaleString("fa-IR")}
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col items-end gap-1.5 pt-0.5 text-left">
                      <p className="text-right text-[13.5px] font-black leading-6 sm:text-sm">{d.name}</p>
                      <p className={cn("rounded-lg px-2 py-0.5 text-[10.5px] font-bold", tint.chip)}>{d.specialty}</p>
                      <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <Clock3 className="h-3 w-3" />
                        {d.experienceYears.toLocaleString("fa-IR")} سال سابقه
                      </p>
                      {/* چیپ نرخ ویزیت — رنگی و پررنگ */}
                      <span className="mt-0.5 flex items-center gap-1 rounded-lg bg-gradient-to-l from-emerald-600 to-teal-500 px-2.5 py-1 text-[11px] font-black text-white shadow-md shadow-emerald-500/20">
                        <Banknote className="h-3.5 w-3.5" />
                        {faToman(d.visitRate || 0)}
                      </span>
                    </div>
                  </div>

                  {d.bio && (
                    <p className="mt-2 line-clamp-2 text-[10.5px] leading-5 text-muted-foreground">{d.bio}</p>
                  )}

                  <div className="mt-auto pt-2.5">
                    <Button
                      onClick={() => nav.navigate("triage", { doctor: d.slug, kind: "online" })}
                      variant="outline"
                      className="h-9.5 w-full rounded-xl border-2 border-sky-400/70 bg-card text-[11.5px] font-black text-sky-600 shadow-sm transition-all hover:bg-sky-500 hover:text-white hover:shadow-lg hover:shadow-sky-500/30 sm:text-xs dark:text-sky-300"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      شروع پذیرش آنلاین
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============ گام ۴ — دو باکس خدماتی: مشاوره و روانشناسی / دارو و داروخانه ============ */}
      <FadeIn delay={0.08}>
        <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-4">
          {[
            {
              key: "counseling",
              title: "مشاوره و روانشناسی",
              desc: "گفتگوی آرامش‌بخش و محرمانه",
              icon: MessageCircleHeart,
              grad: "from-violet-500 to-fuchsia-500",
              ring: "hover:border-violet-400/70",
              glow: "group-hover:shadow-violet-500/25",
              blob: "bg-violet-400/20",
              params: {} as Record<string, string>,
            },
            {
              key: "med-order",
              title: "دارو و داروخانه",
              desc: "سفارش آنلاین دارو با تحویل در منزل",
              icon: Pill,
              grad: "from-amber-500 to-orange-500",
              ring: "hover:border-amber-400/70",
              glow: "group-hover:shadow-amber-500/25",
              blob: "bg-amber-400/20",
              params: {} as Record<string, string>,
            },
          ].map((b, i) => (
            <motion.button
              key={b.key}
              type="button"
              onClick={() => nav.navigate(b.key as "counseling" | "med-order", b.params)}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 + i * 0.08 }}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.97 }}
              className={cn(
                "group relative flex items-center gap-3 overflow-hidden rounded-2xl border bg-card p-3.5 text-right shadow-sm transition-all duration-300 hover:shadow-xl sm:rounded-3xl sm:p-5",
                b.ring,
                b.glow
              )}
            >
              <span className={cn("blob absolute h-28 w-28 -bottom-10 -left-10 opacity-70", b.blob)} aria-hidden />
              <motion.span
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 2.6 + i * 0.3, repeat: Infinity, ease: "easeInOut" }}
                className={cn(
                  "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 sm:h-14 sm:w-14",
                  b.grad
                )}
              >
                <b.icon className="h-5.5 w-5.5 sm:h-7 sm:w-7" />
              </motion.span>
              <span className="relative min-w-0 flex-1">
                <span className="block text-[13px] font-black leading-6 sm:text-[15px]">{b.title}</span>
                <span className="mt-0.5 block text-[10.5px] font-semibold leading-5 text-muted-foreground sm:text-xs">{b.desc}</span>
              </span>
              <ChevronLeft className="relative h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:-translate-x-1" />
            </motion.button>
          ))}
        </div>
      </FadeIn>

      {/* ============ گام ۵ — اسلایدر عکس با تایمر ============ */}
      <FadeIn delay={0.1}>
        <div
          className="relative mt-5 overflow-hidden rounded-[1.75rem] border shadow-xl sm:mt-6"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="relative h-[190px] sm:h-[260px] lg:h-[300px]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={current.key}
                initial={{ x: "-100%", opacity: 0.6 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: "100%", opacity: 0.6 }}
                transition={{ duration: 0.45, ease: [0.3, 0.9, 0.4, 1] }}
                className="absolute inset-0"
              >
                <img
                  src={current.img}
                  alt={current.title}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-l from-black/70 via-black/40 to-transparent" aria-hidden />
                <div className="absolute inset-0 flex flex-col justify-center gap-2 p-4 text-white sm:gap-3 sm:p-8">
                  <motion.h3
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.12 }}
                    className="max-w-[85%] text-[15px] font-black leading-7 drop-shadow-md sm:max-w-[70%] sm:text-2xl sm:leading-10"
                  >
                    {current.title}
                  </motion.h3>
                  <motion.p
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                    className="hidden text-xs font-semibold leading-6 text-white/85 sm:block"
                  >
                    {current.desc}
                  </motion.p>
                  <motion.div
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.28 }}
                  >
                    <Button
                      onClick={() => nav.navigate(current.action.view, current.action.params)}
                      className={cn(
                        "h-9 rounded-full px-4 text-[11px] font-black text-white shadow-lg hover:opacity-95 sm:h-11 sm:px-6 sm:text-sm",
                        `bg-gradient-to-l ${current.grad}`
                      )}
                    >
                      <current.icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                      {current.cta}
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                  </motion.div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* فلش‌های قبلی/بعدی */}
            <button
              type="button"
              onClick={() => setSlide((s) => (s - 1 + SLIDES.length) % SLIDES.length)}
              aria-label="اسلاید قبلی"
              className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur-md transition-all hover:bg-white/40"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setSlide((s) => (s + 1) % SLIDES.length)}
              aria-label="اسلاید بعدی"
              className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur-md transition-all hover:bg-white/40"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            {/* نقطه‌های اسلایدر */}
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5">
              {SLIDES.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSlide(i)}
                  aria-label={`اسلاید ${(i + 1).toLocaleString("fa-IR")}`}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    i === slide ? "w-7 bg-white shadow-md" : "w-2 bg-white/50 hover:bg-white/75"
                  )}
                />
              ))}
            </div>
          </div>
        </div>
      </FadeIn>

      {/* ============ گام ۶ — باکس کلیِ ۴ گام (پایین صفحه، جمع‌وجور) ============ */}
      <FadeIn>
        <div className="relative mt-8 overflow-hidden rounded-[1.75rem] border border-sky-400/25 bg-gradient-to-b from-sky-500/[0.07] via-card to-card p-4 shadow-lg shadow-sky-500/[0.08] sm:p-6">
          <div className="blob h-48 w-48 bg-sky-400/15 -top-16 -right-16" aria-hidden />
          <div className="blob h-40 w-40 bg-indigo-400/15 -bottom-12 -left-12" aria-hidden />
          <p className="relative mb-3 flex items-center justify-center gap-2 text-[13px] font-black sm:mb-4 sm:text-sm">
            <Sparkles className="h-4 w-4 text-sky-500" />
            ویزیت آنلاین در <span className="gradient-text">۴ گام ساده</span>
            <Sparkles className="h-4 w-4 text-indigo-400" />
          </p>
          <div className="relative grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="relative rounded-2xl border bg-card/85 p-3 sm:p-4"
              >
                <span className="absolute -top-2 right-3 flex h-5.5 w-5.5 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-[9.5px] font-black text-white shadow-md sm:h-6 sm:w-6 sm:text-[10px]">
                  {(i + 1).toLocaleString("fa-IR")}
                </span>
                <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 sm:h-10 sm:w-10">
                  <s.icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </span>
                <p className="text-[12px] font-black leading-5 sm:text-sm sm:leading-6">{s.title}</p>
                <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground sm:text-[11px] sm:leading-5">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </FadeIn>

      {/* ============ چرا دکتر۲۴۷؟ — چهار باکس جذاب ============ */}
      <FadeIn delay={0.05}>
        <div className="mt-10 sm:mt-14">
          <h2 className="mb-5 flex items-center justify-center gap-2 text-lg font-black sm:mb-7 sm:text-xl">
            <ShieldCheck className="h-5.5 w-5.5 text-primary" />
            چرا <span className="gradient-text">دکتر۲۴۷؟</span>
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {[
              { icon: Clock3, title: "۲۴ ساعته", desc: "در هر ساعت شبانه‌روز، پزشک در دسترس شماست", grad: "from-sky-500 to-blue-500" },
              { icon: PackageCheck, title: "سفارش دارو با نسخه و کد رهگیری", desc: "دارو با نسخهٔ پزشک و پیگیری لحظه‌ای مرسوله", grad: "from-emerald-500 to-teal-500" },
              { icon: ShieldCheck, title: "حفظ داده‌های شخصی", desc: "پروندهٔ شما با رمزنگاری کامل محفوظ می‌ماند", grad: "from-violet-500 to-purple-500" },
              { icon: TimerOff, title: "بدون انتظار و صف خسته‌کننده", desc: "از خانه پذیرش شوید؛ نه مسیر، نه صف", grad: "from-amber-500 to-orange-500" },
            ].map((b, i) => (
              <motion.div
                key={b.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.07 }}
                whileHover={{ y: -5 }}
                className="group relative flex flex-col items-center overflow-hidden rounded-2xl border bg-card p-4 text-center shadow-sm transition-all duration-300 hover:shadow-xl sm:rounded-3xl sm:p-5"
              >
                <span className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-l", b.grad)} aria-hidden />
                <motion.span
                  animate={{ y: [0, -4, 0] }}
                  transition={{ duration: 2.6 + i * 0.2, repeat: Infinity, ease: "easeInOut" }}
                  className={cn(
                    "mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-500 group-hover:scale-110 sm:h-14 sm:w-14",
                    b.grad
                  )}
                >
                  <b.icon className="h-6 w-6 sm:h-7 sm:w-7" />
                </motion.span>
                <p className="text-[12.5px] font-black leading-5 sm:text-sm">{b.title}</p>
                <p className="mt-1 hidden text-[11px] leading-5 text-muted-foreground sm:block">{b.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </FadeIn>

      <FaqSection view="online-visit" />
    </div>
  );
}

/* ---------- آواتار کوچک پزشک برای کارت‌های جمع‌وجور ----------
   عکس از همان API عمومی عکس پزشک سرو می‌شود؛ اگر عکس نبود،
   حرف اول نام روی پس‌زمینهٔ گرادیانی می‌نشیند. */
function DoctorMiniAvatar({ doctorId, name, hasPhoto }: { doctorId: string; name: string; hasPhoto?: boolean }) {
  const [failed, setFailed] = useState(!hasPhoto);
  const first = name.replace(/^دکتر\s*/, "").trim().charAt(0) || "د";
  if (failed) {
    return (
      <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-teal-500/15 to-sky-500/15 text-xl font-black text-teal-700 dark:text-teal-300">
        {first}
      </span>
    );
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={`/api/doctors/${doctorId}/photo`}
      alt={name}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-full w-full rounded-full object-cover"
    />
  );
}
