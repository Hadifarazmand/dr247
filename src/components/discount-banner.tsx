"use client";

/* ============================================================
   مورد ۶ — ویترین کدهای تخفیف فعال (طراحی جدید «بلیت هدیه»)
   ----------------------------------------------------------------
   خواست کاربر: نمایش تخفیف‌ها به شکل جدید و جذاب.
   • هر تخفیف یک «بلیت» با لبه‌های کنگره‌ای (نهچ سمت چپ/راست) است —
     مثل بلیت سینما؛ درصد تخفیف در مدال دایره‌ای براق سمت راست.
   • شمارش معکوس زندهٔ پایان تخفیف (روز/ساعت) تا حس فوریت بدهد.
   • کد با یک کلیک کپی می‌شود و مدال به حالت «کپی شد» سبز تبدیل می‌شود.
   • خط براق عبوری + ذرات شناور داخل بلیت، در حالتReduced Motion خنثی است.
   فقط برای کدهای فعالِ همین لحظه نمایش داده می‌شود و هر ۵ دقیقه بروز می‌شود.
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BadgePercent, Copy, Check, Ticket, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useSiteContent } from "@/components/site-content-provider";
import { cn } from "@/lib/utils";

interface ActiveDiscount {
  id: string;
  code: string;
  serviceKey: string;
  serviceLabel: string;
  percent: number;
  endsAt: string;
}

async function copyCode(code: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(code);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = code;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

/** شمارش معکوس زنده تا پایان تخفیف — «X روز و Y ساعت» یا «Z دقیقه» */
function remainingText(endsAt: string): string {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return "پایان یافته";
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) return `${toFa(days)} روز و ${toFa(hours)} ساعت باقی‌مانده`;
  if (hours > 0) return `${toFa(hours)} ساعت و ${toFa(minutes)} دقیقه باقی‌مانده`;
  return `${toFa(Math.max(1, minutes))} دقیقه باقی‌مانده`;
}

function DiscountTicket({
  d,
  index,
  copied,
  codeMessage,
  onCopy,
  onClose,
}: {
  d: ActiveDiscount;
  index: number;
  copied: string | null;
  codeMessage: string;
  onCopy: (code: string) => void;
  onClose: (id: string) => void;
}) {
  const [, setTick] = useState(0);
  /* هر ۳۰ ثانیه شمارش معکوس بروز می‌شود */
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const remaining = remainingText(d.endsAt);
  const isCopied = copied === d.code;

  return (
    <motion.div
      initial={{ opacity: 0, y: -16, scale: 0.96, rotate: -0.5 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0, scale: 0.9 }}
      transition={{ delay: index * 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
    >
      {/* تغییر ۱۱ کاربر: شناوری نرم کل بلیت — خیلی آرام بالا و پایین می‌رود */}
      <motion.div
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut", delay: index * 0.7 }}
        className="relative"
      >
      {/* بدنهٔ بلیت — گرادیان گرم + لبهٔ کنگره‌ای + هالهٔ شیشه‌ای شناور */}
      <div className="relative overflow-hidden rounded-[1.65rem] bg-gradient-to-l from-rose-600 via-rose-500 to-orange-400 text-white shadow-xl shadow-rose-500/30 ring-1 ring-rose-300/50">
        {/* هالهٔ نور شناور دور بلیت — حس «بلیت زنده» */}
        <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-[1.8rem] bg-gradient-to-l from-rose-500/30 via-orange-400/30 to-amber-300/30 blur-xl" />
        {/* دو دایرهٔ بریده در بالا و پایین لبهٔ چپ — حس بلیت واقعی */}
        <span aria-hidden className="absolute -left-3.5 -top-3.5 h-7 w-7 rounded-full bg-card shadow-inner" />
        <span aria-hidden className="absolute -left-3.5 -bottom-3.5 h-7 w-7 rounded-full bg-card shadow-inner" />
        {/* خط‌چین جداکنندهٔ بخش مدال */}
        <span aria-hidden className="absolute inset-y-6 left-[7.2rem] hidden border-l-2 border-dashed border-white/40 sm:block" />

        {/* ذرات شناور کوچک قلب/ستاره داخل بلیت — تغییر ۱۱ کاربر */}
        {["8%", "26%", "55%", "78%"].map((left, i) => (
          <motion.span
            key={left}
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-3 text-[10px]",
              i % 2 === 0 ? "text-white/35" : "text-amber-200/40"
            )}
            style={{ left }}
            animate={{ y: [0, -14, 0], opacity: [0.15, 0.5, 0.15] }}
            transition={{ duration: 4 + i, repeat: Infinity, ease: "easeInOut", delay: i * 1.1 }}
          >
            {i % 2 === 0 ? "✦" : "♥"}
          </motion.span>
        ))}

        {/* جلوه‌های متحرک */}
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -top-10 -left-10 h-36 w-36 rounded-full bg-white/15 blur-xl"
          animate={{ scale: [1, 1.4, 1], x: [0, 18, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-1/4 skew-x-12 bg-gradient-to-l from-transparent via-white/15 to-transparent"
          animate={{ x: ["-160%", "360%"] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut", repeatDelay: 2.6 }}
        />

        <div className="relative flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-x-4 sm:p-5">
          {/* مدال درصد — دایرهٔ براق چرخان */}
          <motion.span
            className="relative flex h-[4.4rem] w-[4.4rem] shrink-0 flex-col items-center justify-center rounded-full bg-gradient-to-br from-white/30 to-white/10 backdrop-blur-sm ring-2 ring-white/50 shadow-lg sm:mr-2"
            animate={{ rotate: [0, -3, 3, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="text-xl font-black leading-none sm:text-2xl">
              {toFa(d.percent)}٪
            </span>
            <span className="mt-0.5 text-[8.5px] font-black tracking-wide text-white/85">تخفیف</span>
            <BadgePercent className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-amber-400 p-0.5 text-white shadow" />
          </motion.span>

          <div className="w-full min-w-0 sm:flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2 text-base font-black leading-7 sm:text-lg">
              <span>ویژه {d.serviceLabel}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-black text-white">
                <Sparkles className="h-3 w-3" />
                هدیهٔ دکتر۲۴۷
              </span>
            </p>
            <p className="mt-1 flex items-start gap-1.5 text-[11px] font-bold leading-5 text-white/95 sm:text-xs">
              <Ticket className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {remaining}
                {" — "}
                {/* تغییر ۱۱ کاربر: متن راهنما از پنل ادمین (کلید discount.codeMessage) خوانده می‌شود؛
                    خودِ مدیر هر چه بنویسد همین‌جا نمایش داده می‌شود */}
                {codeMessage || "کد را کپی کن و هنگام ویزیت وارد کن"}
              </span>
            </p>
          </div>

          {/* دکمه کپی کد — استایل بخش بلیت */}
          <button
            type="button"
            onClick={() => onCopy(d.code)}
            className={`group flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3 backdrop-blur transition-all hover:scale-[1.03] active:scale-95 sm:w-auto sm:justify-start ${
              isCopied
                ? "bg-emerald-500/90 shadow-lg shadow-emerald-600/30"
                : "bg-white/15 hover:bg-white/30"
            }`}
            aria-label={`کپی کد تخفیف ${d.code}`}
          >
            <span className="font-mono text-base font-black tracking-[0.18em]" style={{ direction: "ltr" }}>
              {d.code}
            </span>
            {isCopied ? (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex items-center gap-1 text-xs font-black">
                <Check className="h-4 w-4" /> کپی شد!
              </motion.span>
            ) : (
              <span className="flex items-center gap-1 text-xs font-black opacity-90 transition-opacity group-hover:opacity-100">
                <Copy className="h-4 w-4" /> کپی
              </span>
            )}
          </button>

          {/* بستن این بلیت */}
          <button
            type="button"
            onClick={() => onClose(d.id)}
            className="absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-sm font-black text-white/90 transition-colors hover:bg-white/30"
            aria-label="بستن اطلاع‌رسانی تخفیف"
          >
            ✕
          </button>
        </div>
      </div>
      </motion.div>
    </motion.div>
  );
}

export function DiscountBanner() {
  const [discounts, setDiscounts] = useState<ActiveDiscount[] | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [closed, setClosed] = useState<string[]>([]);
  /* تغییر ۱۱ کاربر: پیام راهنمای کد تخفیف — از پنل مدیریت محتوا قابل تغییر است */
  const content = useSiteContent();
  const codeMessage = content("discount.codeMessage", "کد را کپی کن و هنگام ویزیت وارد کن");

  const load = useCallback(() => {
    fetch("/api/discounts/active")
      .then((r) => r.json())
      .then((d) => setDiscounts(Array.isArray(d.discounts) ? d.discounts : []))
      .catch(() => setDiscounts([]));
  }, []);

  useEffect(load, [load]);

  /* هر ۵ دقیقه یک‌بار بروزرسانی تا پایان تخفیف بنر را هم به‌روز کند */
  useEffect(() => {
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [load]);

  if (discounts === null || discounts.length === 0) return null;

  const visible = discounts.filter((d) => !closed.includes(d.id));
  if (visible.length === 0) return null;

  const copy = async (code: string) => {
    const ok = await copyCode(code);
    if (ok) {
      setCopied(code);
      toast.success(`کد تخفیف «${code}» کپی شد — هنگام ویزیت وارد کن`);
      setTimeout(() => setCopied(null), 2500);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-3 px-4 pt-4 sm:px-6">
      <AnimatePresence>
        {visible.map((d, i) => (
          <DiscountTicket
            key={d.id}
            d={d}
            index={i}
            copied={copied}
            codeMessage={codeMessage}
            onCopy={copy}
            onClose={(id) => setClosed((prev) => [...prev, id])}
          />
        ))}
      </AnimatePresence>
      <p className="sr-only">کدهای تخفیف فعال سامانه</p>
    </div>
  );
}

function toFa(n: number): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(n).replace(/[0-9]/g, (d) => fa[Number(d)]);
}
