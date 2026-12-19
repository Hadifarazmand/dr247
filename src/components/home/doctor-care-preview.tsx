"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CircleCheck,
  ClipboardCheck,
  FileHeart,
  IdCard,
  Stethoscope,
} from "lucide-react";
import { CodeBox, SeverityBadge } from "@/components/shared";

/* ---------- پیش‌نمایش زنده: کد ویزیت تا نسخه پزشک ---------- */

const STEPS = [
  { icon: IdCard, title: "کد ویزیت صادر شد", sub: "پرونده تو با یک کد یکتا ساخته شد" },
  { icon: FileHeart, title: "پزشک شرح‌حال را دید", sub: "تحلیل هوشمند گفتگو روی میزش بود" },
  { icon: ClipboardCheck, title: "نسخه ثبت شد", sub: "در پرونده‌ات ذخیره و قابل چاپ است" },
] as const;

const FINDINGS = [
  "سردرد ضربانی یک‌طرفه، شدت ۷ از ۱۰",
  "بدون علائم خطر (تهوع، تاری دید، تب)",
];

export function DoctorCarePreview() {
  const [step, setStep] = useState(0);
  const [findings, setFindings] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const push = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

    if (step === 0) push(() => setStep(1), 2200);
    else if (step === 1) {
      for (let i = 1; i <= FINDINGS.length; i++) push(() => setFindings(i), i * 800);
      push(() => setStep(2), FINDINGS.length * 800 + 2600);
    } else {
      push(() => {
        setStep(0);
        setFindings(0);
      }, 6400);
    }

    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [step]);

  return (
    <div className="relative">
      {/* هاله نور پشت کارت */}
      <div className="absolute inset-0 -z-10 scale-95 rounded-[2.5rem] bg-gradient-to-tr from-sky-500/25 to-indigo-400/20 blur-2xl" aria-hidden />

      <div className="overflow-hidden rounded-[2rem] border-2 border-sky-500/20 shadow-2xl shadow-sky-900/15">
        {/* سربرگ */}
        <div className="glass flex items-center justify-between border-b border-sky-500/15 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-md shadow-sky-500/30">
              <Stethoscope className="h-4.5 w-4.5" />
              <span className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-sky-500" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-black">سفر پرونده‌ات تا مطب</p>
              <p className="text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                کد بگیر، پیگیری کن، نسخه ببر
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1" aria-hidden>
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400/80 animate-pulse" />
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400/50 animate-pulse [animation-delay:0.3s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400/30 animate-pulse [animation-delay:0.6s]" />
          </span>
        </div>

        {/* بدنه */}
        <div className="h-[380px] overflow-y-auto bg-background/40 p-4 sm:h-[420px]" aria-live="polite">
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div
                key="code"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="flex h-full flex-col items-center justify-center gap-4 text-center"
              >
                <motion.span
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 14 }}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-lg shadow-sky-500/30"
                >
                  <CircleCheck className="h-7 w-7" />
                </motion.span>
                <p className="text-sm font-black">شرح‌حالت کامل شد!</p>
                <CodeBox code="DR247-K7Q4M2" />
                <SeverityBadge severity="low" />
                <p className="max-w-[260px] text-[11px] leading-6 text-muted-foreground">
                  با این کد در هر لحظه از صفحه «پیگیری پرونده» روند پرونده‌ات را می‌بینی.
                </p>
              </motion.div>
            )}

            {step === 1 && (
              <motion.div
                key="doctor"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="space-y-3"
              >
                <div className="flex items-center gap-3 rounded-2xl border bg-card p-3.5 shadow-sm">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md">
                    <Stethoscope className="h-5.5 w-5.5" />
                  </span>
                  <div>
                    <p className="text-[13px] font-black">پزشکِ شیفت، پرونده را گرفت</p>
                    <p className="text-[10px] font-semibold text-primary">تحلیل هوشمند گفتگو آماده بود</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-sky-500/25 bg-sky-500/[0.06] p-3.5">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-black text-sky-700 dark:text-sky-300">
                    <FileHeart className="h-4 w-4" />
                    یافته‌های کلیدی که پزشک می‌بیند:
                  </p>
                  <div className="space-y-2">
                    {FINDINGS.slice(0, findings).map((f, i) => (
                      <motion.p
                        key={f}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i === 0 ? 0 : 0.05, duration: 0.4 }}
                        className="flex items-start gap-2 rounded-xl bg-card px-3 py-2 text-[12px] font-semibold shadow-sm"
                      >
                        <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        {f}
                      </motion.p>
                    ))}
                  </div>
                  <p className="mt-2.5 text-[10.5px] leading-5 text-muted-foreground">
                    سطح فوریت از روی گفتگو تشخیص داده می‌شود تا پزشک پرونده‌های بحرانی را اول ببیند.
                  </p>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="rx"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="flex h-full flex-col items-center justify-center gap-3 text-center"
              >
                <motion.span
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 14 }}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30"
                >
                  <ClipboardCheck className="h-7 w-7" />
                </motion.span>
                <p className="text-sm font-black">نسخه در پرونده‌ات ثبت شد</p>
                <div className="w-full max-w-[280px] space-y-2 rounded-2xl border bg-card p-4 text-right shadow-sm">
                  <p className="flex items-center justify-between border-b border-dashed pb-2 text-[11px] font-bold">
                    <span>استامینوفن ۵۰۰</span>
                    <span className="text-[10px] font-semibold text-muted-foreground">هر ۸ ساعت</span>
                  </p>
                  <p className="flex items-center justify-between border-b border-dashed pb-2 text-[11px] font-bold">
                    <span>استراحت و آب کافی</span>
                    <span className="text-[10px] font-semibold text-muted-foreground">تا ۳ روز</span>
                  </p>
                  <p className="text-[10px] leading-5 text-muted-foreground">
                    نسخه فقط توسط پزشکِ معالج ثبت می‌شود و در صفحه پیگیری، قابل چاپ است.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* نوار پایین */}
        <div className="glass flex items-center justify-between border-t border-sky-500/15 px-4 py-2.5">
          <p className="text-[10px] font-semibold text-muted-foreground">پرونده استاندارد، روی میز پزشک</p>
          <span className="text-[10px] font-bold text-sky-500">اطلاعات محرمانه می‌ماند</span>
        </div>
      </div>
    </div>
  );
}
