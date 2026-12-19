"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { ChevronLeft, Headset, MessageCircle, MessageCircleMore, PhoneCall, Send } from "lucide-react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  اطلاعات تماس — برای تغییر، فقط مقادیر زیر را ویرایش کنید           */
/* ------------------------------------------------------------------ */
const SUPPORT_PHONE_DISPLAY = "۰۹۱۳ - ۰۳۷ ۲۸۱۱";
const SUPPORT_PHONE_TEL = "tel:+989130372811";
const SUPPORT_HOURS = "همه‌روزه از ساعت ۹ تا ۲۳";

const CHANNELS = [
  {
    key: "telegram",
    name: "تلگرام",
    handle: "@HajHadiFRZ",
    href: "https://t.me/HajHadiFRZ",
    icon: Send,
    ring: "hover:border-sky-400/70 hover:shadow-sky-500/25",
    tint: "from-sky-400 to-sky-600",
  },
  {
    key: "eitaa",
    name: "ایتا",
    handle: "@HajHadiFRZ",
    href: "https://eitaa.com/HajHadiFRZ",
    icon: MessageCircle,
    ring: "hover:border-orange-400/70 hover:shadow-orange-500/25",
    tint: "from-orange-400 to-orange-600",
  },
  {
    key: "bale",
    name: "بله",
    handle: "@HajHadiFRZ",
    href: "https://ble.ir/HajHadiFRZ",
    icon: MessageCircleMore,
    ring: "hover:border-cyan-400/70 hover:shadow-cyan-500/25",
    tint: "from-cyan-400 to-cyan-600",
  },
] as const;

/**
 * ویجت شناور پشتیبانی — گوشه پایین سایت.
 * با کلیک، کادر شماره پشتیبانی و لینک‌های تلگرام / ایتا / بله باز می‌شود.
 */
export function SupportWidget() {
  const [open, setOpen] = useState(false);
  /* انیمیشن «قلاب» به سمت راست و برگشت نرم به جای خود هنگام کلیک */
  const hopControls = useAnimationControls();

  const hop = () => {
    setOpen((v) => !v);
    void hopControls.start({
      x: [0, 20, 20, 0, 0],
      y: [0, -10, 0, -6, 0],
      rotate: [0, -7, 0, 5, 0],
      transition: { duration: 0.72, times: [0, 0.28, 0.5, 0.76, 1], ease: "easeInOut" },
    });
  };

  /* بستن با کلید Escape */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="no-print fixed bottom-4 left-4 z-[80] flex flex-col items-start gap-3 sm:bottom-6 sm:left-6">
      {/* ================= کادر پشتیبانی ================= */}
      <AnimatePresence>
        {open && (
          <>
            {/* لایه شفاف برای بستن با کلیک بیرون */}
            <div
              className="fixed inset-0 z-[79] -m-4 sm:-m-6"
              onClick={() => setOpen(false)}
              aria-hidden
            />
            <motion.div
              key="support-panel"
              initial={{ opacity: 0, y: 18, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 330, damping: 26 }}
              style={{ transformOrigin: "bottom left" }}
              role="dialog"
              aria-label="کادر پشتیبانی دکتر ۲۴۷"
              className="relative z-[80] w-[19.5rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border bg-card/95 shadow-2xl shadow-teal-900/25 backdrop-blur-xl"
            >
              {/* هدر گرادیانی */}
              <div className="relative overflow-hidden bg-gradient-to-l from-teal-600 via-teal-500 to-emerald-500 p-4 text-white">
                <span
                  aria-hidden
                  className="absolute inset-0 -translate-x-[170%] bg-gradient-to-l from-transparent via-white/25 to-transparent transition-transform duration-700"
                />
                <div className="relative flex items-center gap-3">
                  <motion.span
                    animate={{ rotate: [0, -6, 6, 0] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 shadow-inner"
                  >
                    <Headset className="h-6 w-6" />
                  </motion.span>
                  <div className="flex flex-col gap-0.5">
                    <p className="text-[15px] font-black">پشتیبانی دکتر ۲۴۷</p>
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/90">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-80" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                      </span>
                      آنلاین — {SUPPORT_HOURS}
                    </p>
                  </div>
                </div>
              </div>

              {/* بدنه کادر */}
              <div className="space-y-3 p-4">
                {/* شماره پشتیبانی — تماس فوری */}
                <a
                  href={SUPPORT_PHONE_TEL}
                  className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-primary/30 bg-primary/5 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/70 hover:bg-primary/10 hover:shadow-lg hover:shadow-teal-500/20"
                >
                  <span
                    aria-hidden
                    className="absolute inset-0 -translate-x-[160%] bg-gradient-to-l from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-[160%]"
                  />
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-400 text-white shadow-md shadow-teal-500/30 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                    <PhoneCall className="h-5 w-5" />
                  </span>
                  <span className="relative flex min-w-0 flex-col">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      تماس فوری با پشتیبانی
                    </span>
                    <span className="text-[15px] font-black tracking-wide text-foreground" style={{ direction: "ltr" }}>
                      {SUPPORT_PHONE_DISPLAY}
                    </span>
                  </span>
                  <ChevronLeft className="relative ms-auto h-4 w-4 shrink-0 -translate-x-1 text-primary opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                </a>

                {/* جداکننده */}
                <div className="flex items-center gap-2 pt-0.5" aria-hidden>
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-[10px] font-bold text-muted-foreground">
                    یا پیام بدهید در پیام‌رسان‌ها
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>

                {/* لینک پیام‌رسان‌ها */}
                <div className="space-y-2">
                  {CHANNELS.map((c, i) => (
                    <motion.a
                      key={c.key}
                      href={c.href}
                      target="_blank"
                      rel="noreferrer"
                      initial={{ opacity: 0, x: -14 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.06 * i, duration: 0.25 }}
                      className={cn(
                        "group flex items-center gap-3 rounded-2xl border p-2.5 transition-all duration-300",
                        "hover:-translate-y-1 hover:shadow-lg",
                        c.ring
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
                          c.tint
                        )}
                      >
                        <c.icon className="h-5 w-5" />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                          {c.name}
                        </span>
                        <span className="truncate text-[11px] font-semibold text-muted-foreground" style={{ direction: "ltr" }}>
                          {c.handle}
                        </span>
                      </span>
                      <ChevronLeft className="ms-auto h-4 w-4 shrink-0 -translate-x-1 text-muted-foreground opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:text-primary group-hover:opacity-100" />
                    </motion.a>
                  ))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ================= دکمه شناور ================= */}
      <div className="group relative">
        {/* برچسب هاور «پشتیبانی» — سمت راست دکمه (دکمه گوشه چپ است) */}
        <span
          aria-hidden
          className="pointer-events-none absolute left-full top-1/2 ml-3 -translate-y-1/2 translate-x-2 whitespace-nowrap rounded-full border border-primary/30 bg-card/95 px-3.5 py-1.5 text-xs font-black text-primary opacity-0 shadow-lg backdrop-blur transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
        >
          پشتیبانی
        </span>

        <motion.button
          onClick={hop}
          animate={hopControls}
          whileHover={{ scale: 1.08 }}
          aria-label={open ? "بستن کادر پشتیبانی" : "باز کردن کادر پشتیبانی"}
          aria-expanded={open}
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 via-emerald-500 to-teal-600 text-white shadow-xl shadow-teal-600/40 transition-shadow duration-300 hover:shadow-2xl hover:shadow-teal-500/55"
        >
          {/* حلقه‌های تپنده */}
          {!open && (
            <>
              <span className="absolute inset-0 rounded-full bg-teal-400/45 animate-ping [animation-duration:2.4s]" aria-hidden />
              <span className="absolute inset-0 rounded-full bg-teal-300/30 animate-ping [animation-duration:2.4s] [animation-delay:0.5s]" aria-hidden />
            </>
          )}

          {/* آیکون با چرخش هنگام باز/بسته شدن */}
          <span className="relative flex h-6 w-6 items-center justify-center">
            <AnimatePresence mode="wait" initial={false}>
              {open ? (
                <motion.span
                  key="close"
                  initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.22 }}
                  className="absolute"
                >
                  <span className="flex h-6 w-6 items-center justify-center">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </span>
                </motion.span>
              ) : (
                <motion.span
                  key="headset"
                  initial={{ rotate: 90, opacity: 0, scale: 0.6 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: -90, opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.22 }}
                  className="absolute"
                >
                  <Headset className="h-6 w-6 icon-wiggle" aria-hidden />
                </motion.span>
              )}
            </AnimatePresence>
          </span>

          {/* نقطه اعلان کهربایی */}
          {!open && (
            <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-background bg-amber-400" aria-hidden />
          )}
        </motion.button>
      </div>
    </div>
  );
}
