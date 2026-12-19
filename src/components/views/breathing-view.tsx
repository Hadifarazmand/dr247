"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Info, RotateCcw, Sparkles, Timer, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { useAppNav } from "@/components/app-nav";
import { toFaDigits } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ================= داده تمرین‌ها ================= */
interface Phase {
  label: string;
  hint: string;
  secs: number;
  scale: number;
  tint: string;
}
interface Exercise {
  id: string;
  name: string;
  nameEn: string;
  desc: string;
  phases: Phase[];
  cycles: number;
}

const EXERCISES: Exercise[] = [
  {
    id: "478",
    name: "آرام‌سازی ۴-۷-۸",
    nameEn: "4-7-8 Relaxing Breath",
    desc: "ترمز طبیعی سیستم عصبی؛ برای کاهش استرس و بهتر خوابیدن. ۴ ثانیه دم، ۷ ثانیه نگه‌داشتن، ۸ ثانیه بازدم.",
    phases: [
      { label: "دم — از بینی", hint: "هوا را آرام و پر به سینه‌ات بکش", secs: 4, scale: 1.4, tint: "from-teal-500 to-emerald-400" },
      { label: "نگه‌داشتن نفس", hint: "بدن ریلکس؛ نفس را در سینه نگه دار", secs: 7, scale: 1.4, tint: "from-amber-500 to-orange-400" },
      { label: "بازدم — از دهان", hint: "همه هوا را آرام مثل فوت کردن شمع بیرون بده", secs: 8, scale: 0.72, tint: "from-cyan-500 to-teal-400" },
    ],
    cycles: 4,
  },
  {
    id: "box",
    name: "تنفس جعبه‌ای",
    nameEn: "Box Breathing",
    desc: "برای تمرکز قبل از جلسه یا امتحان؛ الگوی چهارضلعی مورد استفاده نیروهای حرفه‌ای. هر ضلع ۴ ثانیه.",
    phases: [
      { label: "دم — از بینی", hint: "با شماره ۱ تا ۴ آرام هوا را بگیر", secs: 4, scale: 1.35, tint: "from-teal-500 to-emerald-400" },
      { label: "نگه‌داشتن", hint: "بدن ثابت، ذهن روی شمارش", secs: 4, scale: 1.35, tint: "from-violet-500 to-fuchsia-400" },
      { label: "بازدم — از دهان", hint: "آرام بیرون بده تا صفر بشماریم", secs: 4, scale: 0.75, tint: "from-cyan-500 to-teal-400" },
      { label: "نگه‌داشتن خالی", hint: "ریه‌ها خالی؛ چند لحظه سکوت", secs: 4, scale: 0.75, tint: "from-sky-500 to-blue-400" },
    ],
    cycles: 4,
  },
];

export function BreathingView() {
  const nav = useAppNav();
  const [exerciseId, setExerciseId] = useState("478");
  const exercise = useMemo(() => EXERCISES.find((e) => e.id === exerciseId) ?? EXERCISES[0], [exerciseId]);

  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [count, setCount] = useState(exercise.phases[0].secs);
  const [cycles, setCycles] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const phase = exercise.phases[phaseIdx];
  const finished = cycles >= exercise.cycles;

  /* مکانیزم شمارش: با تغییر count و phase */
  useEffect(() => {
    if (!running) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setCount((c) => {
        if (c > 1) return c - 1;
        /* پایان این فاز */
        setPhaseIdx((p) => {
          const next = (p + 1) % exercise.phases.length;
          if (next === 0) {
            /* پایان یک چرخه کامل */
            setCycles((cy) => {
              if (cy + 1 >= exercise.cycles) {
                setRunning(false);
              }
              return cy + 1;
            });
          }
          return next;
        });
        return exercise.phases[(phaseIdx + 1) % exercise.phases.length].secs;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
     
  }, [running, phaseIdx, exerciseId]);

  const start = () => {
    setPhaseIdx(0);
    setCount(exercise.phases[0].secs);
    setCycles(0);
    setRunning(true);
  };
  const stop = () => {
    setRunning(false);
    setPhaseIdx(0);
    setCount(exercise.phases[0].secs);
    setCycles(0);
  };
  const switchExercise = (id: string) => {
    setExerciseId(id);
    setRunning(false);
    setPhaseIdx(0);
    const ex = EXERCISES.find((e) => e.id === id) ?? EXERCISES[0];
    setCount(ex.phases[0].secs);
    setCycles(0);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="تمرین تنفس"
        title={<>چند دقیقه <span className="gradient-text">آرامش</span>، فقط چند نفس</>}
        subtitle="دستور تنفس تعاملی؛ همراه با دایره نفس بکش، شمارش را دنبال کن و ضربان قلبت را آرام کن."
      />

      {/* ===== انتخاب تمرین ===== */}
      <FadeIn>
        <div className="mb-8 flex flex-wrap justify-center gap-3">
          {EXERCISES.map((ex) => (
            <button
              key={ex.id}
              onClick={() => switchExercise(ex.id)}
              className={cn(
                "group rounded-2xl border px-5 py-3 text-right transition-all duration-300 hover:-translate-y-1",
                ex.id === exerciseId
                  ? "border-transparent bg-gradient-to-l from-teal-600 to-emerald-500 text-white shadow-lg shadow-teal-600/30"
                  : "border-border bg-card hover:border-primary/40"
              )}
            >
              <p className="text-sm font-black">{ex.name}</p>
              <p className={cn("mt-0.5 text-[10px] font-bold", ex.id === exerciseId ? "text-white/75" : "text-muted-foreground")} style={{ direction: "ltr" }}>
                {ex.nameEn}
              </p>
            </button>
          ))}
        </div>
      </FadeIn>

      {/* ===== صحنه تمرین ===== */}
      <FadeIn delay={0.08}>
        <div className="relative overflow-hidden rounded-[2.5rem] border bg-gradient-to-l from-teal-600 to-emerald-500 p-8 text-center text-white shadow-2xl shadow-teal-900/25 sm:p-12">
          <div className="blob w-72 h-72 bg-white/15 -top-12 -right-12" aria-hidden />
          <div className="blob w-56 h-56 bg-white/10 -bottom-12 -left-10 [animation-delay:1.5s]" aria-hidden />

          <p className="relative mx-auto max-w-xl text-sm leading-8 text-white/90">
            {exercise.desc}
          </p>

          {/* حلقه نفس */}
          <div className="relative mx-auto mt-10 flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
            {/* حلقه بیرونی راهنما */}
            <div className="absolute inset-0 rounded-full border-2 border-dashed border-white/25" />
            {/* دایره تنفسی */}
            <motion.div
              key={exerciseId}
              animate={running ? { scale: phase.scale, opacity: 0.95 } : { scale: 1, opacity: 0.75 }}
              transition={{ duration: running ? phase.secs : 0.6, ease: "easeInOut" }}
              className="absolute inset-4 rounded-full bg-gradient-to-br from-white/40 to-white/10 backdrop-blur"
            />
            {/* ذرات هوا */}
            {running && (
              <>
                <motion.span
                  key={`in-${phaseIdx}-${cycles}`}
                  className="absolute right-0 top-1/2 h-2.5 w-2.5 rounded-full bg-amber-300 shadow-md"
                  animate={{ x: [-0, -100, 0], y: [0, 0, 0], opacity: [0, 1, 0] }}
                  transition={{ duration: phase.secs, repeat: Infinity, ease: "easeInOut" }}
                />
                <motion.span
                  key={`out-${phaseIdx}-${cycles}`}
                  className="absolute left-0 top-1/2 h-2.5 w-2.5 rounded-full bg-cyan-200 shadow-md"
                  animate={{ x: [0, 100, 0], y: [0, 0, 0], opacity: [0, 1, 0] }}
                  transition={{ duration: phase.secs, repeat: Infinity, ease: "easeInOut" }}
                />
              </>
            )}
            <div className="relative z-10">
              {running ? (
                <>
                  <p className="text-xs font-bold text-white/90">{phase.label}</p>
                  <p className="text-6xl font-black tabular-nums">{toFaDigits(count)}</p>
                  <p className="mt-1 max-w-[9rem] text-[10px] leading-5 text-white/80">{phase.hint}</p>
                </>
              ) : (
                <p className="px-8 text-sm font-bold leading-7 text-white/90">
                  {finished ? "تمرین کامل شد — کارت می‌کند 👏" : "آماده‌ای؟ جایت را صاف کن و آرام نفس بکش"}
                </p>
              )}
            </div>
          </div>

          {/* پیشرفت چرخه‌ها */}
          <div className="relative mt-8 flex items-center justify-center gap-2">
            {Array.from({ length: exercise.cycles }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-2.5 rounded-full transition-all duration-500",
                  i < cycles ? "w-9 bg-white shadow-md" : "w-2.5 bg-white/35",
                  i === cycles && running && "w-9 bg-white/60 animate-pulse"
                )}
              />
            ))}
          </div>
          <p className="relative mt-2 text-[11px] font-bold text-white/75">
            چرخه {toFaDigits(Math.min(cycles, exercise.cycles))} از {toFaDigits(exercise.cycles)}
          </p>

          <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={running ? stop : start}
              className="rounded-full bg-white px-9 py-3.5 text-sm font-black text-teal-700 shadow-xl transition-all duration-300 hover:-translate-y-1 hover:bg-amber-50 hover:shadow-2xl active:translate-y-0"
            >
              {running ? "پایان تمرین" : finished ? <span className="flex items-center gap-1.5"><RotateCcw className="h-4 w-4" /> تمرین دوباره</span> : "شروع تمرین"}
            </button>
            {running && (
              <span className="flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 px-4 py-2 text-xs font-bold backdrop-blur">
                <Timer className="h-3.5 w-3.5" />
                {phase.label}
              </span>
            )}
          </div>
        </div>
      </FadeIn>

      {/* ===== فواید تمرین ===== */}
      <FadeIn delay={0.15} className="mt-8">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Wind, title: "ضربان قلب آرام‌تر", desc: "بازدم طولانی سیستم پاراسمپاتیک را فعال می‌کند و استرس را کم می‌کند." },
            { icon: Sparkles, title: "تمرکز بهتر", desc: "تنفس کنترل‌شده اکسیژن‌رسانی مغز را بهتر می‌کند و تمرکز را بالا می‌برد." },
            { icon: CheckCircle2, title: "خواب راحت‌تر", desc: "الگوی ۴-۷-۸ شب‌ها قبل از خواب به شروع سریع‌تر خواب کمک می‌کند." },
          ].map((f, i) => (
            <FadeIn key={f.title} delay={i * 0.08}>
              <div className="card-hover h-full rounded-3xl border bg-card p-5 text-center">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <f.icon className="h-6 w-6" />
                </span>
                <h4 className="font-black">{f.title}</h4>
                <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{f.desc}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </FadeIn>

      <FadeIn delay={0.2} className="mt-8">
        <div className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-sm leading-7 text-muted-foreground">
          <Info className="mt-1 h-5 w-5 shrink-0 text-primary" />
          <p>
            این تمرین ابزار آرام‌سازی روزمره است و درمانی نیست؛ اگر سرگیجه شدید، تنگی نفس یا درد قفسه سینه داشتی، تمرین را قطع کن و به پزشک مراجعه کن.{" "}
            <button onClick={() => nav.navigate("online-visit")} className="font-bold text-primary underline underline-offset-4 hover:text-primary/80">
              ویزیت آنلاین
            </button>
          </p>
        </div>
      </FadeIn>

    {/* ================= سوالات متداول ================= */}
    <FaqSection view="breathing" />
    </div>
  );
}
