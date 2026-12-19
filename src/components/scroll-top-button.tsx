"use client";

/* ============================================================
   دکمهٔ شناور «بازگشت به ابتدای صفحه» — فقط صفحهٔ اصلی سایت
   ----------------------------------------------------------------
   رفتار مورد خواست کاربر:
   • به‌محض اینکه کاربر کمی اسکرول به پایین کرد (نه از یک حد خیلی دور)
     با انیمیشن جذاب و نرم بالای آیکون پشتیبانی ظاهر می‌شود
   • آیکون زیبای «دو خط بالا‌رونده» با پویش متناوب — نه یک فلش ساده
   • حاشیهٔ گرادیانی زیبا + حلقهٔ پیشرفت اسکرول دور دکمه که هرچه
     پایین‌تر رفته باشید پرتر می‌شود
   • افکت کلیک چشم‌نواز (موج Ripple + جهش آیکون)
   • با برگشتن به ابتدای صفحه، به‌آرامی محو می‌شود و هیچ ردپایی
     روی صفحه نمی‌ماند (نه چسبیده و نه ثابت)
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/* حد نمایش: به‌محض کمی اسکرول به پایین دکمه دیده می‌شود */
const SHOW_THRESHOLD = 120;

export function ScrollTopButton() {
  const [visible, setVisible] = useState(false);
  /* پیشرفت اسکرول ۰ تا ۱ برای حلقهٔ دور دکمه */
  const [progress, setProgress] = useState(0);
  /* شمارنده برای افکت موج هنگام کلیک */
  const [ripples, setRipples] = useState<number[]>([]);
  const ticking = useRef(false);

  const onScroll = useCallback(() => {
    if (ticking.current) return;
    ticking.current = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setVisible(y > SHOW_THRESHOLD);
      setProgress(Math.min(1, Math.max(0, y / max)));
      ticking.current = false;
    });
  }, []);

  useEffect(() => {
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [onScroll]);

  const toTop = () => {
    try {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  const fireRipple = () => {
    const id = Date.now() + Math.random();
    setRipples((r) => [...r, id]);
    window.setTimeout(() => {
      setRipples((r) => r.filter((x) => x !== id));
    }, 700);
    toTop();
  };

  /* هندسهٔ حلقهٔ پیشرفت */
  const R = 26;
  const CIRC = 2 * Math.PI * R;

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="scroll-top"
          type="button"
          onClick={fireRipple}
          aria-label="بازگشت به ابتدای صفحه"
          title="بازگشت به ابتدای صفحه"
          initial={{ opacity: 0, y: 26, scale: 0.4, rotate: -12 }}
          animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, y: 18, scale: 0.5 }}
          transition={{
            type: "spring",
            stiffness: 380,
            damping: 24,
            opacity: { duration: 0.28 },
          }}
          whileHover={{ scale: 1.09, y: -2 }}
          whileTap={{ scale: 0.88 }}
          className="no-print group fixed bottom-[5.7rem] left-4 z-[78] flex h-[3.4rem] w-[3.4rem] items-center justify-center rounded-full sm:bottom-[6.3rem] sm:left-6 sm:h-[3.7rem] sm:w-[3.7rem]"
        >
          {/* بدنهٔ دکمه — دایرهٔ شیشه‌ای با حاشیهٔ گرادیانی و سایهٔ رنگی */}
          <span className="relative flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-teal-500 via-emerald-500 to-cyan-600 text-white shadow-lg shadow-teal-600/40 ring-[2.5px] ring-white/75 outline outline-1 outline-teal-400/25 transition-all duration-300 group-hover:shadow-2xl group-hover:shadow-teal-500/55 group-hover:ring-white group-hover:outline-teal-300/40 dark:ring-white/45">
            {/* حلقهٔ پیشرفت اسکرول — هرچه پایین‌تر رفته باشید پرتر می‌شود */}
            <svg
              className="pointer-events-none absolute inset-0 -rotate-90"
              viewBox="0 0 64 64"
              aria-hidden
            >
              <defs>
                <linearGradient id="dr247-progress-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="100%" stopColor="#ffffff" />
                </linearGradient>
              </defs>
              <circle
                cx="32"
                cy="32"
                r={R}
                fill="none"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="3.5"
              />
              <circle
                cx="32"
                cy="32"
                r={R}
                fill="none"
                stroke="url(#dr247-progress-stroke)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={CIRC * (1 - progress)}
                style={{ transition: "stroke-dashoffset 0.18s linear" }}
              />
            </svg>

            {/* آیکون دو خط بالارونده با پویش نرم — زیباتر از یک فلش ساده */}
            <span className="relative flex h-5 w-5 flex-col items-center justify-center" aria-hidden>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5 drop-shadow-sm"
              >
                <path className="dr247-chev dr247-chev-1" d="m5 14 7-7 7 7" />
                <path className="dr247-chev dr247-chev-2" d="m5 20 7-7 7 7" />
              </svg>
            </span>

            {/* افکت موج کلیک — دایره‌هایی که از مرکز منبسط و محو می‌شوند */}
            {ripples.map((id) => (
              <motion.span
                key={id}
                aria-hidden
                initial={{ opacity: 0.55, scale: 0.55 }}
                animate={{ opacity: 0, scale: 1.9 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 rounded-full bg-white/45"
              />
            ))}

            {/* درخشش عبوری ظریف روی دکمه هنگام هاور */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            >
              <span className="absolute inset-y-0 w-1/2 -translate-x-[190%] bg-white/25 blur-[2px] transition-transform duration-700 ease-out group-hover:translate-x-[190%]" />
            </span>
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
