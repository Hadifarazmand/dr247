"use client";

/* ============================================================
   صفحهٔ جداگانهٔ پزشکان هر تخصص — مورد ۱۱ کاربر
   از چیپ‌های «مشاوره با پزشک و متخصص» در بخش ویزیت آنلاین می‌آید:
   /?view=specialty-doctors&specialty=عمومی
   • هر پزشک یک باکس افقی جدا با عکس دایره‌ای، نام، تخصص، امتیاز و نرخ ویزیت
   • فیلتر «برترین عملکرد» — رتبه‌بندی بر اساس نظرات بیماران از بالا به پایین
   • کلیک روی هر پزشک → صفحهٔ ویزیت آنلاین همان پزشک (پذیرش هوشمند)
   • کارت‌ها با رنگ‌بندی چرخشی، انیمیشن شناور و هاور جذاب
   ============================================================ */

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Banknote,
  CalendarClock,
  ChevronLeft,
  Loader2,
  Star,
  Stethoscope,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DoctorPhotoAvatar, FadeIn, SectionTitle } from "@/components/shared";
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
  visitRate?: number;
  hasPhoto?: boolean;
}

/* همان تخصص‌های ثابت بخش ویزیت آنلاین — برای جابه‌جایی سریع بین صفحه‌ها */
const SPECIALTIES = [
  "عمومی",
  "زنان و زایمان",
  "داخلی",
  "عفونی",
  "ارتوپدی",
  "کودکان",
  "مغز و اعصاب",
  "رادیولوژی",
];

/* ترکیب رنگ چرخشی کارت پزشکان — مورد ۱۰ کاربر: رنگ جالب، انیمیشن جذاب، ترکیب بهتر */
const CARD_THEMES = [
  { border: "hover:border-teal-400/80", glow: "group-hover:shadow-teal-500/25", chip: "bg-teal-500/10 text-teal-600 dark:text-teal-300", strip: "from-teal-500 via-emerald-400 to-teal-400", blob: "bg-teal-400/15" },
  { border: "hover:border-violet-400/80", glow: "group-hover:shadow-violet-500/25", chip: "bg-violet-500/10 text-violet-600 dark:text-violet-300", strip: "from-violet-500 via-fuchsia-400 to-purple-400", blob: "bg-violet-400/15" },
  { border: "hover:border-rose-400/80", glow: "group-hover:shadow-rose-500/25", chip: "bg-rose-500/10 text-rose-600 dark:text-rose-300", strip: "from-rose-500 via-pink-400 to-rose-400", blob: "bg-rose-400/15" },
  { border: "hover:border-sky-400/80", glow: "group-hover:shadow-sky-500/25", chip: "bg-sky-500/10 text-sky-600 dark:text-sky-300", strip: "from-sky-500 via-blue-400 to-sky-400", blob: "bg-sky-400/15" },
  { border: "hover:border-amber-400/80", glow: "group-hover:shadow-amber-500/25", chip: "bg-amber-500/10 text-amber-600 dark:text-amber-300", strip: "from-amber-500 via-orange-400 to-amber-400", blob: "bg-amber-400/15" },
  { border: "hover:border-fuchsia-400/80", glow: "group-hover:shadow-fuchsia-500/25", chip: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300", strip: "from-fuchsia-500 via-purple-400 to-pink-400", blob: "bg-fuchsia-400/15" },
  { border: "hover:border-emerald-400/80", glow: "group-hover:shadow-emerald-500/25", chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", strip: "from-emerald-500 via-green-400 to-emerald-400", blob: "bg-emerald-400/15" },
  { border: "hover:border-indigo-400/80", glow: "group-hover:shadow-indigo-500/25", chip: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300", strip: "from-indigo-500 via-blue-500 to-indigo-400", blob: "bg-indigo-400/15" },
];

export function SpecialtyDoctorsView({ specialty }: { specialty: string }) {
  const nav = useAppNav();
  const [doctors, setDoctors] = useState<OnlineDoctor[] | null>(null);
  /* فیلتر «برترین عملکرد» — با انتخاب آن پزشکان بر اساس نظرات بیماران رتبه‌بندی می‌شوند */
  const [topRated, setTopRated] = useState(false);

  useEffect(() => {
    const load = () =>
      publicFetch<{ doctors: OnlineDoctor[] }>("/api/doctors/online")
        .then((r) => setDoctors(r.doctors))
        .catch(() => setDoctors([]));
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);

  const current = SPECIALTIES.includes(specialty) ? specialty : specialty || "";

  const list = useMemo(() => {
    let arr = (doctors ?? []).filter((d) => d.specialty === current);
    if (topRated) arr = [...arr].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return arr;
  }, [doctors, current, topRated]);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="ویزیت آنلاین"
        title={current ? <>پزشکان <span className="gradient-text">{current}</span></> : <>انتخاب <span className="gradient-text">تخصص</span></>}
        subtitle={
          current
            ? "پزشکان آنلاین همین تخصص این‌جا هستند؛ روی هر پزشک بزنید تا پذیرش هوشمند ویزیت آنلاین او شروع شود."
            : "تخصص مورد نظر را از فهرست زیر انتخاب کنید تا پزشکان آن در صفحهٔ جداگانه نمایش داده شوند."
        }
      />

      {/* چیپ‌های تخصص — جابه‌جایی سریع بین صفحه‌های تخصص */}
      <FadeIn>
        <div className="dr247-hscroll -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
          {SPECIALTIES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => nav.navigate("specialty-doctors", { specialty: s })}
              className={cn(
                "seg-btn flex-none rounded-full border px-4 py-1.5 text-xs font-bold transition-all",
                s === current
                  ? "border-primary bg-primary text-white shadow-md shadow-teal-500/25"
                  : "border-border bg-card hover:border-primary hover:text-primary"
              )}
            >
              <Stethoscope className="me-1 inline h-3 w-3" />
              {s}
            </button>
          ))}
        </div>
      </FadeIn>

      {current && (
        <FadeIn delay={0.05}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Video className="h-5 w-5 text-primary" />
            <h2 className="text-base font-black sm:text-lg">پزشکان ویزیت آنلاین</h2>
            {doctors && (
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-black text-primary">
                {list.length.toLocaleString("fa-IR")} پزشک
              </span>
            )}
            {/* فیلتر برترین عملکرد — مرتب‌سازی بر اساس نظرات بیماران از بالا به پایین */}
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
          </div>
        </FadeIn>
      )}

      {doctors === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : !current || list.length === 0 ? (
        <div className="ring-card mx-auto max-w-xl rounded-3xl p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Stethoscope className="h-7 w-7" />
          </span>
          <h3 className="mt-4 font-black">
            {!current
              ? "یک تخصص را انتخاب کنید"
              : `در تخصص «${current}» فعلاً پزشک آنلاینی ثبت نشده است`}
          </h3>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            پزشکان آنلاین توسط مدیر سامانه ثبت می‌شوند؛ به‌محض ثبتِ پزشکِ این تخصص، همین‌جا نمایش داده می‌شود.
            همچنین می‌توانید تخصص‌های دیگر را امتحان کنید.
          </p>
          <Button onClick={() => nav.navigate("online-visit")} className="btn-accent mt-5 rounded-full px-7">
            <Video className="h-4 w-4" />
            بازگشت به ویزیت آنلاین
          </Button>
        </div>
      ) : (
        /* باکس کلی پزشکان — لیست عمودی از باکس‌های افقی با رنگ‌بندی چرخشی */
        <div className="relative overflow-hidden rounded-[2rem] border border-primary/15 bg-gradient-to-b from-primary/[0.05] via-card to-card p-3 shadow-xl shadow-teal-500/[0.06] sm:p-5">
          <div className="blob h-56 w-56 bg-teal-400/15 -top-16 -right-16" aria-hidden />
          <div className="blob h-48 w-48 bg-emerald-300/15 -bottom-14 -left-14" aria-hidden />
          <div className="relative space-y-3.5">
            {list.map((d, i) => {
              const theme = CARD_THEMES[i % CARD_THEMES.length];
              return (
                <motion.button
                  key={d.id}
                  type="button"
                  onClick={() => nav.navigate("triage", { doctor: d.slug, kind: "online" })}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.06, 0.5) }}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.985 }}
                  className={cn(
                    "group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border bg-card p-3 text-right shadow-sm transition-all duration-300 hover:shadow-2xl sm:gap-4 sm:p-4",
                    theme.border,
                    theme.glow
                  )}
                >
                  {/* نوار رنگی کنار هر باکس پزشک */}
                  <span className={cn("absolute inset-y-0 right-0 w-1.5 bg-gradient-to-b", theme.strip)} aria-hidden />
                  <span className={cn("blob absolute h-24 w-24 -bottom-8 -left-8 opacity-60", theme.blob)} aria-hidden />

                  {/* عکس دایره‌ای پزشک */}
                  <DoctorPhotoAvatar
                    doctorId={d.id}
                    name={d.name}
                    hasPhoto={d.hasPhoto}
                    size={64}
                    className="shrink-0 transition-transform duration-500 group-hover:scale-105"
                  />

                  <div className="relative min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-black leading-6 sm:text-base">{d.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className={cn("inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-bold", theme.chip)}>
                        <Stethoscope className="h-3 w-3" />
                        {d.specialty}
                      </span>
                      <span className="flex items-center gap-1 text-[10.5px] font-semibold text-muted-foreground">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {d.rating.toLocaleString("fa-IR")} از نظرات بیماران
                      </span>
                      <span className="hidden items-center gap-1 text-[10.5px] font-semibold text-muted-foreground sm:flex">
                        <CalendarClock className="h-3 w-3" />
                        {d.experienceYears.toLocaleString("fa-IR")} سال سابقه
                      </span>
                    </div>
                  </div>

                  {/* نرخ ویزیت پزشک */}
                  <div className="relative flex flex-col items-stretch gap-1.5">
                    <span className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 px-3 py-1.5 text-[12px] font-black text-white shadow-md shadow-emerald-500/25 sm:text-[13px]">
                      <Banknote className="h-3.5 w-3.5" />
                      {faToman(d.visitRate || 0)}
                    </span>
                    <span className="inline-flex items-center justify-center gap-1 rounded-xl border border-primary/40 bg-primary/[0.07] px-3 py-1.5 text-[10.5px] font-black text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                      شروع ویزیت آنلاین
                      <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-1" />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      <FaqSection view="online-visit" />
    </div>
  );
}
