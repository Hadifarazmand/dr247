"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, Stethoscope, UserRound } from "lucide-react";
import { CodeBox, SeverityBadge } from "@/components/shared";

/* ---------- scripted demo conversation (پیش‌نمایش پذیرش هوشمند) ---------- */
interface ScriptMsg {
  role: "ai" | "patient";
  text: string;
}

const SCRIPT: ScriptMsg[] = [
  { role: "ai", text: "سلام! من دستیار پذیرش هوشمند دکتر ۲۴۷ هستم. قبل از ویزیت، چند سؤال کوتاه ازت می‌پرسم. مشکل امروزت را در یک جمله بگو." },
  { role: "patient", text: "سلام؛ سه روزه سردرد دارم و شب‌ها هم تب می‌کنم." },
  { role: "ai", text: "سردرد بیشتر کجاست؟ شدتش از ۰ تا ۱۰ چقدر است؟" },
  { role: "patient", text: "پیشونی و شقیقه‌ها؛ حدود ۷ از ۱۰." },
  { role: "ai", text: "دارویی مصرف می‌کنی؟ سابقه فشار خون یا میگرن داری؟" },
  { role: "patient", text: "فقط استامینوفن خوردم؛ فشارم هم نرمال است." },
  { role: "ai", text: "اطلاعات کافی شد؛ شرح‌حالت استاندارد ثبت شد. حالا کد ویزیت یکتای تو صادر می‌شود و پزشکِ شیفت همان لحظه آن را می‌بیند." },
];

const LOOP_PAUSE_MS = 5200;
const AI_TYPING_MS = 1100;
const PATIENT_PAUSE_MS = 850;

export function ChatPreview() {
  const [shown, setShown] = useState(0);
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  /* self-playing timeline — همه تغییرات state داخل callback ها (بدون setState مستقیم در اثر) */
  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(id);
    };

    if (shown >= SCRIPT.length) {
      /* پایان گفت‌وگو → مکث و اجرای دوباره */
      schedule(() => setShown(0), LOOP_PAUSE_MS);
    } else if (SCRIPT[shown].role === "ai") {
      schedule(() => setTyping(true), 40);
      schedule(() => {
        setTyping(false);
        setShown((s) => s + 1);
      }, 40 + AI_TYPING_MS);
    } else {
      schedule(() => setShown((s) => s + 1), PATIENT_PAUSE_MS);
    }

    return () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
    };
  }, [shown]);

  /* auto scroll */
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [shown, typing]);

  const finished = shown >= SCRIPT.length;

  return (
    <div className="relative">
      {/* هاله نور پشت کارت */}
      <div className="absolute inset-0 -z-10 scale-95 rounded-[2.5rem] bg-gradient-to-tr from-teal-500/25 to-emerald-400/20 blur-2xl" aria-hidden />

      <div className="overflow-hidden rounded-[2rem] border-2 border-primary/20 shadow-2xl shadow-teal-900/15">
        {/* سربرگ کارت چت */}
        <div className="glass flex items-center justify-between border-b border-primary/15 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/30">
              <Stethoscope className="h-4.5 w-4.5" />
              <span className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-black">دستیار پذیرش دکتر ۲۴۷</p>
              <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                در حال گفت‌وگو
              </p>
            </div>
          </div>
          {/* سه‌نقطه سبز نشان‌گر فعالیت زنده — جای برچسب «پیش‌نمایش» */}
          <span className="flex items-center gap-1" aria-hidden>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80 animate-pulse" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/50 animate-pulse [animation-delay:0.3s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/30 animate-pulse [animation-delay:0.6s]" />
          </span>
        </div>

        {/* بدنه پیام‌ها */}
        <div ref={scrollRef} className="h-[380px] space-y-3 overflow-y-auto bg-background/40 p-4 sm:h-[420px]" aria-live="polite">
          <AnimatePresence initial={false}>
            {SCRIPT.slice(0, shown).map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className={`flex items-end gap-2 ${m.role === "ai" ? "" : "flex-row-reverse"}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-sm ${
                    m.role === "ai"
                      ? "bg-gradient-to-br from-teal-500 to-emerald-500"
                      : "bg-gradient-to-br from-amber-500 to-orange-400"
                  }`}
                >
                  {m.role === "ai" ? <Stethoscope className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                </span>
                <div
                  className={`max-w-[80%] rounded-2xl border px-3.5 py-2.5 text-[13px] leading-6 shadow-sm ${
                    m.role === "ai"
                      ? "rounded-tr-md bg-card text-foreground"
                      : "rounded-tl-md border-emerald-500/25 bg-emerald-500/10 text-foreground"
                  }`}
                >
                  {m.text}
                </div>
              </motion.div>
            ))}

            {/* تایپینگ دستیار */}
            {typing && (
              <motion.div
                key="typing"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-end gap-2"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-sm">
                  <Stethoscope className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-1.5 rounded-2xl rounded-tr-md border bg-card px-4 py-3 shadow-sm">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </motion.div>
            )}

            {/* نتیجه نهایی: کد + فوریت */}
            {finished && (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto max-w-[90%] rounded-2xl border-2 border-primary/30 bg-card p-4 text-center shadow-lg"
              >
                <p className="flex items-center justify-center gap-1.5 text-xs font-black text-emerald-600 dark:text-emerald-400">
                  <CircleCheck className="h-4 w-4" />
                  شرح‌حال کامل شد و برای پزشک ارسال شد
                </p>
                <div className="mt-3 flex flex-col items-center gap-2">
                  <CodeBox code="DR247-K7Q4M2" />
                  <SeverityBadge severity="low" />
                </div>
                <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
                  با این کد در صفحه «پیگیری پرونده» روند پرونده‌ات را می‌بینی.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* نوار ورودی تزئینی — فقط نشان‌گر چشمک‌زن، بدون متن نمونه */}
        <div className="glass flex items-center gap-2 border-t border-primary/15 px-4 py-3">
          <div className="flex flex-1 items-center rounded-full border border-border/70 bg-background/60 px-4 py-2.5">
            <span className="h-3.5 w-px animate-pulse bg-primary/70" aria-hidden />
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/30">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4 -scale-x-100">
              <path d="M22 2 11 13" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M22 2 15 22l-4-9-9-4Z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
