"use client";

/* ============================================================
   مورد ۱۷ — «خدمات در منزل» در زیرمجموعه خدمات
   سه باکس خدمت: وصل سرم و تزریقات / نمونه‌گیری آزمایش / پانسمان و زخم
   با کلیک روی هر باکس، صفحه اختصاصی همان خدمت باز می‌شود.
   ============================================================ */

import { motion } from "framer-motion";
import { ArrowLeft, FlaskConical, HandHeart, HousePlus, Syringe } from "lucide-react";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { useAppNav } from "@/components/app-nav";
import { cn } from "@/lib/utils";

const SERVICES = [
  {
    key: "iv",
    title: "خدمات وصل سرم و تزریقات",
    desc: "وصل سرم و انواع تزریق در خانه شما با تجهیزات استریل و پایش کامل علائم حیاتی.",
    icon: Syringe,
    grad: "from-sky-500 to-indigo-500",
    strip: "from-sky-500 via-indigo-400 to-sky-400",
    glow: "group-hover:shadow-sky-500/25",
  },
  {
    key: "lab",
    title: "نمونه‌گیری آزمایش در منزل",
    desc: "گرفتن رگ و نمونه‌گیری استاندارد آزمایشگاهی در خانه — حتی برای آزمایش ناشتا.",
    icon: FlaskConical,
    grad: "from-teal-500 to-emerald-500",
    strip: "from-teal-500 via-emerald-400 to-teal-400",
    glow: "group-hover:shadow-teal-500/25",
  },
  {
    key: "dressing",
    title: "خدمات پانسمان و زخم",
    desc: "تعویض پانسمان و مراقبت تخصصی زخم بستر، دیابتی و جراحی با ثبت روند بهبود.",
    icon: HandHeart,
    grad: "from-rose-500 to-orange-500",
    strip: "from-rose-500 via-orange-400 to-rose-400",
    glow: "group-hover:shadow-rose-500/25",
  },
];

export function HomeServicesView() {
  const nav = useAppNav();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <SectionTitle
        badge="خدمات در منزل"
        title={<>سلامت، <span className="gradient-text">درِ خانه شما</span></>}
        subtitle="تیم پرستاری دکتر ۲۴۷ برای همین آماده است؛ روی هر خدمت بزنید تا صفحه اختصاصی آن باز شود."
      />

      <div className="grid gap-6 md:grid-cols-3">
        {SERVICES.map((s, i) => (
          <FadeIn key={s.key} delay={i * 0.08}>
            <motion.button
              onClick={() => nav.navigate("nursing", { service: s.key })}
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.985 }}
              transition={{ type: "spring", stiffness: 220, damping: 22 }}
              className={cn(
                "group relative flex h-full w-full flex-col overflow-hidden rounded-3xl border bg-card p-6 text-right",
                "transition-[border-color,box-shadow,transform] duration-500 ease-out hover:border-primary/40",
                s.glow
              )}
            >
              {/* تینت رنگی بسیار نرم که با هاور آرام‌آرام پیدا می‌شود — نه رنگ‌شدن یکو */}
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-[0.07]",
                  s.grad
                )}
              />
              {/* نوار رنگی خدمت */}
              <span className={cn("absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l", s.strip)} aria-hidden />
              <motion.span
                className={cn(
                  "mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-500 ease-out group-hover:scale-105 group-hover:-rotate-3",
                  s.grad
                )}
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 3.2 + i * 0.3, repeat: Infinity, ease: "easeInOut" }}
              >
                <s.icon className="h-8 w-8" />
              </motion.span>
              <h3 className="font-black transition-colors duration-500 group-hover:text-primary">{s.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-7 text-muted-foreground">{s.desc}</p>
              <span
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-4 py-2 text-[11px] font-black text-primary transition-[background-color,color,box-shadow,transform] duration-500 ease-out group-hover:bg-primary group-hover:text-white group-hover:shadow-md group-hover:shadow-primary/30"
              >
                مشاهده صفحه خدمت و درخواست
                <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-500 ease-out group-hover:-translate-x-1" />
              </span>
            </motion.button>
          </FadeIn>
        ))}
      </div>

      {/* نوار توضیح روند */}
      <FadeIn delay={0.2}>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 rounded-3xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center text-sm leading-8 text-muted-foreground">
          <HousePlus className="h-5 w-5 shrink-0 text-primary" />
          فرم درخواست را پر کنید؛ هماهنگی زمان و جزئیات، کاملاً تلفنی توسط کارشناسان خدمات پرستاری انجام می‌شود.
        </div>
      </FadeIn>

      <FaqSection view="home-services" />
    </div>
  );
}
