"use client";

import { motion } from "framer-motion";
import { CalendarCheck, MoonStar, Sparkles, Sun } from "lucide-react";
import { FadeIn } from "@/components/shared";

/**
 * بنر «۲۴۷ یعنی چه؟» — اولین بخشی که بیمار هنگام ورود به سایت می‌بیند.
 * معنی گرافیکی عدد ۲۴۷ در نام Dr247:
 *   ۲۴ = ۲۴ ساعت شبانه‌روزی (روز و شب)
 *   ۷  = ۷ روز هفته (بدون تعطیلی)
 */

const DAY_NIGHT_CYCLE = { duration: 6, repeat: Infinity, ease: "easeInOut" as const };

export function Meaning247Banner() {
  return (
    <section aria-label="معنی ۲۴۷ در نام Dr247" className="relative overflow-hidden px-4 pt-6 sm:px-6">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-l from-[#04211d] via-[#07332b] to-[#0c4a3a] shadow-xl shadow-teal-950/30 ring-1 ring-teal-300/20">
        {/* پس‌زمینه: هاله‌های نور شب و روز */}
        <div className="blob absolute -top-24 -right-16 h-80 w-80 bg-teal-400/20" aria-hidden />
        <div className="blob absolute -bottom-28 -left-12 h-80 w-80 bg-emerald-400/20 [animation-delay:2.4s]" aria-hidden />
        {/* ستاره‌های چشمک‌زن شب */}
        <motion.span
          aria-hidden
          className="absolute top-7 right-[16%] h-1.5 w-1.5 rounded-full bg-amber-200"
          animate={{ opacity: [0.2, 1, 0.2], scale: [1, 1.6, 1] }}
          transition={{ ...DAY_NIGHT_CYCLE, times: [0, 0.5, 1] }}
        />
        <motion.span
          aria-hidden
          className="absolute top-14 right-[38%] h-1 w-1 rounded-full bg-teal-100"
          animate={{ opacity: [0.15, 0.9, 0.15], scale: [1, 1.8, 1] }}
          transition={{ ...DAY_NIGHT_CYCLE, delay: 1.2, times: [0, 0.5, 1] }}
        />
        <motion.span
          aria-hidden
          className="absolute bottom-10 right-[62%] h-1.5 w-1.5 rounded-full bg-emerald-200"
          animate={{ opacity: [0.2, 0.95, 0.2], scale: [1, 1.5, 1] }}
          transition={{ ...DAY_NIGHT_CYCLE, delay: 2.6, times: [0, 0.5, 1] }}
        />

        <div className="relative grid items-center gap-6 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:gap-10 lg:p-12">
          {/* متن توضیح */}
          <div>
            <FadeIn>
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-teal-300/30 bg-teal-300/10 px-4 py-1.5 text-xs font-bold text-teal-100">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                معنی نام ما را می‌دانستی؟
              </span>
            </FadeIn>
            <FadeIn delay={0.08}>
              <h2 className="text-xl font-black leading-[1.7] text-white sm:text-2xl sm:leading-[1.8]">
                <span style={{ direction: "ltr" }} className="font-black text-amber-300">Dr247</span>
                {" "}یعنی سلامتِ همیشه بیدار؛
                <span className="text-teal-200"> ۲۴۷</span> یعنی:
              </h2>
            </FadeIn>

            <FadeIn delay={0.16} className="mt-5 grid gap-3 sm:grid-cols-2">
              {/* ۲۴ = ساعت شبانه‌روزی */}
              <div className="flex items-start gap-3 rounded-2xl border border-teal-300/20 bg-white/[0.06] p-4 backdrop-blur-sm">
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-400/20 text-teal-200">
                  <motion.span
                    aria-hidden
                    animate={{ opacity: [1, 0.25, 0.25, 1], rotate: [0, -12, 12, 0] }}
                    transition={DAY_NIGHT_CYCLE}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <MoonStar className="h-5.5 w-5.5" />
                  </motion.span>
                  <motion.span
                    aria-hidden
                    animate={{ opacity: [0.25, 1, 0.25, 0.25], rotate: [0, 12, -12, 0] }}
                    transition={DAY_NIGHT_CYCLE}
                    className="absolute inset-0 flex items-center justify-center text-amber-300"
                  >
                    <Sun className="h-5.5 w-5.5" />
                  </motion.span>
                  <span className="sr-only">شب و روز</span>
                </span>
                <div>
                  <p className="text-sm font-black text-white">
                    <span className="text-amber-300">۲۴</span> ساعت شبانه‌روزی
                  </p>
                  <p className="mt-1 text-xs leading-6 text-teal-100/80">
                    از نیمه‌شب تا سپیده‌دم، روز و شب — پزشکی بیدار بماند تا تو آرام بخوابی.
                  </p>
                </div>
              </div>
              {/* ۷ = روز هفته */}
              <div className="flex items-start gap-3 rounded-2xl border border-teal-300/20 bg-white/[0.06] p-4 backdrop-blur-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-200">
                  <CalendarCheck className="h-5.5 w-5.5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-black text-white">
                    <span className="text-emerald-300">۷</span> روز هفته
                  </p>
                  <p className="mt-1 text-xs leading-6 text-teal-100/80">
                    شنبه تا جمعه، بدون تعطیلی — چون مریضی ساعت کاری ندارد.
                  </p>
                </div>
              </div>
            </FadeIn>

            <FadeIn delay={0.24}>
              <p className="mt-5 text-sm leading-7 text-teal-100/90 sm:text-[0.95rem]">
                سلامت تو ساعتِ اداری نمی‌شناسد؛ <b className="text-white">هر ساعت از شبانه‌روز و هر روز هفته</b>،
                {" "}<span style={{ direction: "ltr" }} className="font-black text-amber-300">Dr247</span> کنار توست.
              </p>
            </FadeIn>
          </div>

          {/* عدد بزرگ ۲۴/۷ */}
          <FadeIn delay={0.12} className="mx-auto lg:mx-0">
            <div className="relative flex h-44 w-44 items-center justify-center sm:h-56 sm:w-56" aria-hidden>
              {/* حلقه‌های ضربان */}
              <motion.span
                className="absolute inset-0 rounded-full border border-teal-300/30"
                animate={{ scale: [1, 1.08, 1], opacity: [0.7, 0.3, 0.7] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.span
                className="absolute inset-4 rounded-full border border-emerald-300/25"
                animate={{ scale: [1, 1.12, 1], opacity: [0.5, 0.15, 0.5] }}
                transition={{ duration: 2.8, delay: 0.5, repeat: Infinity, ease: "easeInOut" }}
              />
              <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full bg-gradient-to-br from-teal-400/15 to-emerald-400/10 shadow-inner sm:h-48 sm:w-48">
                <span
                  dir="ltr"
                  className="bg-gradient-to-br from-amber-200 via-teal-100 to-emerald-300 bg-clip-text text-6xl font-black tracking-tight text-transparent drop-shadow-[0_0_18px_rgba(94,234,212,0.35)] sm:text-7xl"
                >
                  24/7
                </span>
                <span className="mt-1 text-[10px] font-bold tracking-[0.3em] text-teal-200/70" dir="ltr">
                  ALWAYS ON
                </span>
              </div>
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
