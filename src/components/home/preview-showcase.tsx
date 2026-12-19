"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical, MessageCircleHeart, Stethoscope } from "lucide-react";
import { ChatPreview } from "@/components/home/chat-preview";
import { LabAnalysisPreview } from "@/components/home/lab-preview";
import { DoctorCarePreview } from "@/components/home/doctor-care-preview";
import { cn } from "@/lib/utils";

/* ---------- ویترین چرخان امکانات دکتر ۲۴۷ ----------
 * هر بار ورود، یکی از سه پیش‌نمایش زنده نشان داده می‌شود و بعد از آن
 * خودکار بین سه‌گانه می‌چرخد؛ کاربر می‌تواند خودش هم جابه‌جا کند.
 */

type Variant = "chat" | "lab" | "doctor";

const VARIANTS: { key: Variant; label: string; icon: typeof FlaskConical }[] = [
  { key: "chat", label: "پذیرش هوشمند", icon: MessageCircleHeart },
  { key: "lab", label: "تحلیل آزمایش", icon: FlaskConical },
  { key: "doctor", label: "پرونده و نسخه", icon: Stethoscope },
];

const AUTO_ADVANCE_MS = 7000;

/** شروع تصادفی — هر بار یکی از سه‌گانه */
function pickInitial(): Variant {
  const keys: Variant[] = ["chat", "lab", "doctor"];
  return keys[Math.floor(Math.random() * keys.length)];
}

export function PreviewShowcase() {
  const [variant, setVariant] = useState<Variant>("chat");
  const [hydrated, setHydrated] = useState(false);
  const [paused, setPaused] = useState(false);
  /* بعد از اولین کلیک کاربر، چرخش خودکار برای همیشه متوقف می‌شود تا بیمار همان صحنه را با تمرکز ببیند */
  const [userLocked, setUserLocked] = useState(false);

  /* بعد از mount، یکی تصادفی انتخاب می‌شود (بدون اختلاف سرور/کلاینت) */
  useEffect(() => {
    const t = setTimeout(() => {
      setVariant(pickInitial());
      setHydrated(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  /* چرخش خودکار هر چند ثانیه — روی هاور یا انتخاب دستی مکث/توقف می‌کند */
  useEffect(() => {
    if (paused || !hydrated || userLocked) return;
    const t = setTimeout(() => {
      setVariant((v) => {
        const i = VARIANTS.findIndex((x) => x.key === v);
        return VARIANTS[(i + 1) % VARIANTS.length].key;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(t);
  }, [variant, paused, hydrated, userLocked]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* جابجای نرم بین سه پیش‌نمایش */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={variant}
          initial={{ opacity: 0, y: 22, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -18, scale: 0.97 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {variant === "chat" && <ChatPreview />}
          {variant === "lab" && <LabAnalysisPreview />}
          {variant === "doctor" && <DoctorCarePreview />}
        </motion.div>
      </AnimatePresence>

      {/* انتخابگر امکانات — دکمه‌های کوچک زیر کارت */}
      <div
        className="mt-5 flex flex-wrap items-center justify-center gap-2"
        role="tablist"
        aria-label="پیش‌نمایش امکانات دکتر ۲۴۷"
      >
        {VARIANTS.map((v) => {
          const active = hydrated ? variant === v.key : false;
          const Icon = v.icon;
          return (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setVariant(v.key);
                setUserLocked(true); /* بیمار خودش انتخاب کرد → دیگر خودکار عوض نشود */
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all duration-300",
                active
                  ? "border-primary/50 bg-primary text-primary-foreground shadow-md shadow-primary/30"
                  : "border-border bg-card/80 text-muted-foreground hover:border-primary/40 hover:text-primary"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {v.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
