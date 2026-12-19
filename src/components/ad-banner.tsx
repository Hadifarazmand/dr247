"use client";

/* ============================================================
   مودال تبلیغ سایت — بازطراحی کامل طبق خواست مدیر:
   • تبلیغ «وسط صفحه» در یک کادر کوچک و زیبا با افکت نرم ظاهر می‌شود
   • پشت مودال، صفحهٔ اصلی حالت blur و کمرنگ می‌گیرد
   • دکمهٔ ضربدر برای بستن
   • شمارش نمایش «بر اساس تعداد تعیین‌شدهٔ ادمین و برای هر دستگاه»:
     هر بار کاربر وارد صفحهٔ اصلی می‌شود (یا از سایت خارج و برمی‌گردد)
     تبلیغ «یک بار» در همان ورود نشان داده می‌شود؛ جمع دفعات نمایش
     در localStorage همین دستگاه نگه‌داری می‌شود و بعد از رسیدن به سقف
     (مثلاً ۳ بار) دیگر نشان داده نمی‌شود (۰ = همیشه نمایش بده).
   ============================================================ */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Megaphone, X } from "lucide-react";

interface SiteAd {
  id: string;
  title: string;
  text: string;
  maxImpressions: number;
  hasImage: boolean;
}

const impressionKey = (id: string) => `dr247-ad-views-${id}`;

function readImpressions(id: string): number {
  try {
    const raw = localStorage.getItem(impressionKey(id));
    const n = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function bumpImpressions(id: string): number {
  try {
    const next = readImpressions(id) + 1;
    localStorage.setItem(impressionKey(id), String(next));
    return next;
  } catch {
    return 0;
  }
}

export function AdModal() {
  const [ad, setAd] = useState<SiteAd | null>(null);
  const [visible, setVisible] = useState(false);
  /* هر بار «ورود به صفحهٔ اصلی» فقط یک بار شمرده شود */
  const countedRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    /* تأخیر کوتاه تا صفحهٔ اصلی اول کامل بنشیند، بعد تبلیغ با افکت بیاید */
    const t = setTimeout(() => {
      fetch("/api/ads", { cache: "no-store" })
        .then((r) => r.json())
        .then((r: { ad: SiteAd | null }) => {
          if (!mounted || !r.ad) return;
          /* سقف نمایش برای این دستگاه — بعد از سقف دیگر نشان داده نمی‌شود */
          const seen = readImpressions(r.ad.id);
          if (r.ad.maxImpressions > 0 && seen >= r.ad.maxImpressions) return;
          /* شمارش این «ورود» فقط یک بار — حتی اگر رندر دوباره اجرا شود */
          if (countedRef.current !== r.ad.id) {
            countedRef.current = r.ad.id;
            bumpImpressions(r.ad.id);
          }
          setAd(r.ad);
          setVisible(true);
        })
        .catch(() => {});
    }, 1400);
    return () => {
      mounted = false;
      clearTimeout(t);
    };
  }, []);

  return (
    <AnimatePresence>
      {ad && visible && (
        <motion.div
          key="ad-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="no-print fixed inset-0 z-[110] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تبلیغات دکتر ۲۴۷"
        >
          {/* پس‌زمینهٔ صفحه کمی blur و کمرنگ می‌شود */}
          <div
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-md"
            onClick={() => setVisible(false)}
            aria-hidden
          />

          {/* کادر تبلیغ — وسط صفحه، با قاب گرادیانی زیبا و افکت ورود */}
          <motion.div
            initial={{ opacity: 0, y: 26, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="relative z-10 w-full max-w-sm overflow-hidden rounded-[1.75rem] border border-amber-400/50 bg-card shadow-2xl shadow-amber-900/25 sm:max-w-md"
          >
            {/* نوار گرادیان بالای کادر + حباب‌های نرم */}
            <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-amber-500 via-orange-400 to-amber-400" aria-hidden />
            <span className="blob pointer-events-none absolute -top-12 -left-10 h-36 w-36 bg-amber-400/20" aria-hidden />
            <span className="blob pointer-events-none absolute -bottom-14 -right-12 h-40 w-40 bg-orange-400/15" aria-hidden />

            {/* دکمهٔ ضربدر بستن */}
            <button
              type="button"
              onClick={() => setVisible(false)}
              aria-label="بستن تبلیغ"
              className="absolute left-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-background/90 text-muted-foreground shadow-md ring-1 ring-border transition-all hover:scale-110 hover:bg-rose-500 hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            <div className="relative flex flex-col items-center gap-3 p-6 pt-7 text-center">
              {/* نشان تبلیغات */}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-amber-500 to-orange-500 px-3 py-1 text-[10px] font-black text-white shadow-md shadow-amber-500/30">
                <Megaphone className="h-3.5 w-3.5" />
                تبلیغات
              </span>

              {/* پوستر تبلیغ — کلیک روی پوستر هم تبلیغ را می‌بندد */}
              {ad.hasImage && (
                <button
                  type="button"
                  onClick={() => setVisible(false)}
                  className="group relative w-full overflow-hidden rounded-2xl border border-amber-400/40 shadow-lg"
                  aria-label="بستن تبلیغ"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/api/ads/image"
                    alt={ad.title}
                    loading="lazy"
                    decoding="async"
                    className="max-h-64 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </button>
              )}

              <h3 className="text-base font-black leading-7">{ad.title}</h3>
              {ad.text && (
                <p className="text-[12px] font-semibold leading-6 text-muted-foreground">{ad.text}</p>
              )}

              <button
                type="button"
                onClick={() => setVisible(false)}
                className="mt-1 rounded-full bg-gradient-to-l from-amber-500 to-orange-500 px-7 py-2.5 text-xs font-black text-white shadow-lg shadow-amber-500/30 transition-transform hover:scale-105 active:scale-95"
              >
                بستن
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
