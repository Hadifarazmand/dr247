"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CalendarClock, Banknote, Copy, Link2, Loader2, MapPin, Sparkles, Star, Stethoscope, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DoctorPhotoCard, FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { useAppNav } from "@/components/app-nav";
import { publicFetch } from "@/lib/api-client";
import { faToman } from "@/lib/invoice";
import { toast } from "sonner";
import { cn, copyText } from "@/lib/utils";
import type { PublicDoctor } from "@/lib/types";

export function DoctorsView() {
  const nav = useAppNav();
  const [doctors, setDoctors] = useState<PublicDoctor[] | null>(null);
  /* مورد ۱۴: فیلتر تخصص پزشکان — بیمار از بین تخصص‌ها پزشک مورد نظرش را سریع پیدا می‌کند */
  const [specialty, setSpecialty] = useState("");
  /* مورد ۳ — هر پزشک یک تم رنگی متمایز؛ کارت‌ها همه شبیه هم و یک‌رنگ نیستند */
  const CARD_THEMES = [
    { strip: "from-teal-500 via-emerald-400 to-teal-400", tint: "bg-teal-500/10 text-teal-600 dark:text-teal-300", hover: "hover:border-teal-400/70", glow: "group-hover:shadow-teal-500/20", chip: "bg-teal-500/10" },
    { strip: "from-violet-500 via-fuchsia-400 to-purple-400", tint: "bg-violet-500/10 text-violet-600 dark:text-violet-300", hover: "hover:border-violet-400/70", glow: "group-hover:shadow-violet-500/20", chip: "bg-violet-500/10" },
    { strip: "from-rose-500 via-pink-400 to-rose-400", tint: "bg-rose-500/10 text-rose-600 dark:text-rose-300", hover: "hover:border-rose-400/70", glow: "group-hover:shadow-rose-500/20", chip: "bg-rose-500/10" },
    { strip: "from-amber-500 via-orange-400 to-amber-400", tint: "bg-amber-500/10 text-amber-600 dark:text-amber-300", hover: "hover:border-amber-400/70", glow: "group-hover:shadow-amber-500/20", chip: "bg-amber-500/10" },
    { strip: "from-sky-500 via-blue-400 to-sky-400", tint: "bg-sky-500/10 text-sky-600 dark:text-sky-300", hover: "hover:border-sky-400/70", glow: "group-hover:shadow-sky-500/20", chip: "bg-sky-500/10" },
    { strip: "from-indigo-500 via-blue-500 to-indigo-400", tint: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300", hover: "hover:border-indigo-400/70", glow: "group-hover:shadow-indigo-500/20", chip: "bg-indigo-500/10" },
    { strip: "from-lime-500 via-green-400 to-emerald-400", tint: "bg-lime-500/10 text-lime-600 dark:text-lime-300", hover: "hover:border-lime-400/70", glow: "group-hover:shadow-lime-500/20", chip: "bg-lime-500/10" },
    { strip: "from-fuchsia-500 via-purple-400 to-pink-400", tint: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300", hover: "hover:border-fuchsia-400/70", glow: "group-hover:shadow-fuchsia-500/20", chip: "bg-fuchsia-500/10" },
  ];

  useEffect(() => {
    /* بار اول + به‌روزرسانی خودکار هر ۶۰ ثانیه — پزشک دقیقاً در ساعتِ شیفتِ ادمین
       («نه زودتر، نه دیرتر») در همین صفحهٔ باز ظاهر یا حذف می‌شود؛ بدون رفرش دستی */
    const load = () =>
      publicFetch<{ doctors: PublicDoctor[] }>("/api/doctors")
        .then((d) =>
          /* خواست مدیر (مورد ۱۰): این صفحه «فقط» پزشکانی است که برایشان شیفت حضوری
             ثبت شده است. پزشک بدونِ شیفت اینجا نیست؛ پزشک فقط-آنلاین هم در بخش
             «ویزیت آنلاین» دیده می‌شود، نه اینجا. */
          setDoctors(d.doctors.filter((x) => !x.isOnlineOnly && x.hasShifts))
        )
        .catch(() => setDoctors([]));
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);

  /* فهرست یکتای تخصص‌ها برای فیلتر — مورد ۱۴ */
  const specialties = useMemo(() => {
    const set = new Set<string>();
    for (const d of doctors ?? []) {
      const s = (d.specialty ?? "").trim();
      if (s) set.add(s);
    }
    return [...set];
  }, [doctors]);

  const filtered = useMemo(() => {
    if (!specialty) return doctors ?? [];
    return (doctors ?? []).filter((d) => d.specialty === specialty);
  }, [doctors, specialty]);

  const copyLink = async (slug: string) => {
    /* مورد ۵: لینک اختصاصی هم مسیر پیش‌ویزیت حضوری را حمل می‌کند */
    const url = `${window.location.origin}/?view=triage&doctor=${slug}&kind=inperson`;
    try {
      const ok = await copyText(url);
      if (ok) toast.success("لینک اختصاصی پزشک کپی شد");
      else toast.error("کپی نشد؛ لطفاً دستی کپی کنید");
    } catch {
      toast.error("کپی نشد؛ لطفاً دستی کپی کنید");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="تیم پزشکان"
        title={<>پزشک خودت را <span className="gradient-text">انتخاب کن</span></>}
        subtitle="پزشک حضوری درمانگاه را انتخاب کن؛ با «شروع پیش‌ویزیت حضوری»، پذیرش هوشمند شما مستقیم روی میز همان پزشک می‌رود و بعد از پیش‌ویزی، برای ویزیت حضوری به درمانگاه می‌روید."
      />

      {/* مورد ۳: کاربر باید بداند این بخش برای «ویزیت حضوری» است؛ ویزیت آنلاین از دکمهٔ مخصوص خودش */}
      <FadeIn>
        <div className="mb-5 flex flex-col items-center gap-3 rounded-3xl border border-sky-400/40 bg-gradient-to-l from-sky-500/[0.08] to-indigo-500/[0.05] p-4 text-center sm:flex-row sm:text-right">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-lg">
            <MapPin className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black">این صفحه مخصوص ویزیت حضوری در درمانگاه است</p>
            <p className="mt-0.5 text-[11.5px] font-semibold leading-6 text-muted-foreground">
              پزشکان این فهرست در درمانگاه حضوری ویزیت می‌دهند. اگر می‌خواهید از خانه و بدون مراجعه حضوری ویزیت بگیرید،
              روی دکمهٔ <b className="text-sky-600 dark:text-sky-300">«ویزیت آنلاین»</b> بزنید تا پزشکان آنلاین را ببینید.
            </p>
          </div>
          <Button
            onClick={() => nav.navigate("online-visit")}
            className="h-11 shrink-0 rounded-xl bg-gradient-to-l from-sky-600 to-indigo-500 text-white hover:opacity-95"
          >
            <Video className="h-4.5 w-4.5" />
            ویزیت آنلاین
          </Button>
        </div>
      </FadeIn>

      {/* مورد ۱۴: فیلتر تخصص — چیپ‌های رنگی بالای لیست */}
      {specialties.length > 1 && (
        <FadeIn>
          <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-black text-muted-foreground">فیلتر تخصص:</span>
            <button
              type="button"
              onClick={() => setSpecialty("")}
              className={cn(
                "seg-btn rounded-full border px-4 py-1.5 text-xs font-bold transition-all",
                specialty === ""
                  ? "border-primary bg-primary text-white shadow-md shadow-teal-500/25"
                  : "border-border bg-card hover:border-primary hover:text-primary"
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
                  "seg-btn rounded-full border px-4 py-1.5 text-xs font-bold transition-all",
                  specialty === s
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
      )}

      {doctors === null ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="ring-card mx-auto mt-4 max-w-xl rounded-3xl p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Stethoscope className="h-7 w-7" />
          </span>
          <h3 className="mt-4 font-black">
            {doctors.length === 0 ? "هنوز پزشک حضوری ثبت نشده است" : `در تخصص «${specialty}» فعلاً پزشکی در شیفت نیست`}
          </h3>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            {doctors.length === 0
              ? "تیم پزشکی حضوری به‌زودی توسط مدیر سامانه اضافه می‌شود؛ اگر دنبال ویزیت آنلاین هستید، از بخش «ویزیت آنلاین» پزشک انتخاب کنید."
              : "می‌توانید فیلتر را بردارید و از بین همه پزشکانِ در شیفت انتخاب کنید."}
          </p>
          {/* خواست مدیر: دکمهٔ «پذیرش هوشمند» وقتی پزشکی نیست بی‌معناست — حذف شد.
              با تعریف پزشکِ شیفت‌دار، خودِ کارت پزشک دکمهٔ «شروع پیش‌ویزیت حضوری» را دارد. */}
        </div>
      ) : (
        /* باکس کلی جذاب پزشکان — قاب گرادیانی با حباب‌های رنگی نرم؛ نه یک لیست ساده */
        <div className="relative mt-2 overflow-hidden rounded-[2rem] border border-primary/15 bg-gradient-to-b from-primary/[0.06] via-card to-card p-4 shadow-xl shadow-teal-500/[0.06] sm:p-6">
          <div className="blob h-72 w-72 bg-teal-400/20 -top-20 -right-20" aria-hidden />
          <div className="blob h-64 w-64 bg-emerald-300/20 -bottom-16 -left-16" aria-hidden />
          <div className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d, i) => {
            const theme = CARD_THEMES[i % CARD_THEMES.length];
            return (
            <FadeIn key={d.id} delay={i * 0.06}>
              <motion.div
                className={`group ring-card relative flex h-full flex-col overflow-hidden rounded-2xl p-4 transition-all duration-500 sm:p-5 ${theme.hover} hover:shadow-2xl ${theme.glow}`}
                whileHover={{ y: -6 }}
              >
                {/* نوار رنگی اختصاصی هر پزشک — مورد ۳ */}
                <span className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l ${theme.strip}`} aria-hidden />

                {/* مورد ۱: سرصفحه جمع‌وجور — عکس پرتره نرمال (۸۴px) + هویت پزشک؛ دیگر بنر عریض غول‌پیکر نیست */}
                <div className="flex items-start gap-3.5">
                  <DoctorPhotoCard doctorId={d.id} name={d.name} hasPhoto={d.hasPhoto} size={84} />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <h3 className="text-[15px] font-black leading-6 sm:text-base">{d.name}</h3>
                    <Badge variant="secondary" className={`mt-1 rounded-lg text-[11px] font-bold ${theme.tint}`}>
                      <Stethoscope className="h-3 w-3" />
                      {d.specialty}
                    </Badge>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {d.rating.toLocaleString("fa-IR")}
                      </span>
                      <span className="flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {d.experienceYears.toLocaleString("fa-IR")} سال تجربه
                      </span>
                    </p>
                    {/* مورد ۳: نمایش نرخ ویزیت پزشک — بزرگ و پررنگ برای دیدنِ راحت بیمار */}
                    {(d.visitRate ?? 0) > 0 && (
                      <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 px-3 py-1.5 text-[13px] font-black text-white shadow-md shadow-emerald-500/25 sm:text-sm">
                        <Banknote className="h-4 w-4" />
                        نرخ ویزیت: {faToman(d.visitRate ?? 0)}
                      </p>
                    )}
                  </div>
                </div>

                {d.clinicName && (
                  <p className="mt-3 flex w-fit items-center gap-1 rounded-lg bg-secondary/60 px-2.5 py-1.5 text-[11px] font-semibold text-foreground/80">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {d.clinicName}
                  </p>
                )}

                <p className="mt-2.5 line-clamp-3 text-xs leading-6 text-muted-foreground" title={d.bio}>{d.bio}</p>

                <div className="mt-auto pt-3">
                  <div className={`flex items-center gap-2 rounded-xl border border-dashed px-3 py-2 ${theme.chip}`}>
                    <Link2 className="h-4 w-4 shrink-0 text-foreground/60" />
                    <span className="flex-1 truncate text-xs font-semibold text-muted-foreground" style={{ direction: "ltr" }}>
                      /?view=triage&doctor={d.slug}
                    </span>
                    <button
                      onClick={() => copyLink(d.slug)}
                      aria-label="کپی لینک"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-foreground/60 transition-colors hover:bg-foreground hover:text-background"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* دکمهٔ کارت پزشک — خواست مدیر: «شروع پیش‌ویزیت حضوری»؛ نیازی به دکمهٔ جداگانه نیست */}
                  <Button onClick={() => nav.navigate("triage", { doctor: d.slug, kind: "inperson" })} className="btn-med mt-3 w-full rounded-xl text-xs sm:text-sm">
                    <Sparkles className="h-4 w-4" />
                    {/* نام پزشک خودش پیشوند «دکتر» دارد — از تکرار جلوگیری می‌کنیم */}
                    شروع پیش‌ویزیت حضوری برای {d.name}
                  </Button>
                </div>
              </motion.div>
            </FadeIn>
            );
          })}
          </div>
        </div>
      )}

      <FadeIn delay={0.2} className="mt-10 rounded-3xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center text-sm leading-8 text-muted-foreground">
        <b className="text-foreground">پزشک هستید؟</b>{" "}
        پنل پزشکان با لینک اختصاصی درمانگاه در دسترس است؛ کد دسترسی را از مدیریت درمانگاه دریافت کنید.
      </FadeIn>

    {/* ================= سوالات متداول ================= */}
    <FaqSection view="doctors" />
    </div>
  );
}
