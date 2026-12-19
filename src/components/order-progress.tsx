"use client";

import { motion } from "framer-motion";
import {
  Bike,
  CheckCircle2,
  ClipboardList,
  Home,
  PackageOpen,
  SearchCheck,
} from "lucide-react";
import { ORDER_STAGES } from "@/lib/pharmacy";
import { cn } from "@/lib/utils";

/* آیکون اختصاصی هر مرحله سفارش دارو — همراه با انیمیشن مرحله فعال */
const STAGE_ICONS = [ClipboardList, SearchCheck, PackageOpen, Bike, Home];
const STAGE_COLORS = [
  "from-sky-500 to-cyan-400",
  "from-amber-500 to-orange-400",
  "from-violet-500 to-purple-400",
  "from-indigo-500 to-blue-400",
  "from-emerald-500 to-teal-400",
];

/**
 * نوار پیشرفت پنج‌مرحله‌ای سفارش دارو — مشترک بین «پیگیری مرسوله» و
 * صفحه موفقیت «سفارش دارو»؛ با نوار رنگی متحرک و آیکون زنده.
 */
export function OrderProgress({ status }: { status: string }) {
  if (status === "cancelled") {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-500/10 p-4 text-center text-sm font-black text-rose-600 dark:text-rose-300">
        این سفارش لغو شده است؛ اگر اشتباهی بوده با پشتیبانی تماس بگیر یا دوباره سفارش بده.
      </div>
    );
  }
  const idx = Math.max(0, ORDER_STAGES.findIndex((s) => s.key === status));
  const pct = ((idx + 1) / ORDER_STAGES.length) * 100;
  const done = status === "delivered";
  return (
    <div className="pt-2">
      {/* نوار رنگی پیشرفت */}
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-primary/10">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "h-full rounded-full bg-gradient-to-l",
            done ? "from-emerald-600 to-teal-400" : "from-sky-600 via-violet-500 to-emerald-500"
          )}
        />
        {!done && (
          <motion.span
            className="absolute inset-y-0 w-16 bg-white/40 blur-sm"
            animate={{ x: ["120%", "-160%"] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut", repeatDelay: 0.6 }}
            style={{ right: 0 }}
          />
        )}
      </div>
      {/* مراحل با آیکون متحرک */}
      <div className="mt-3 grid grid-cols-5 gap-1">
        {ORDER_STAGES.map((s, i) => {
          const Icon = STAGE_ICONS[i];
          const reached = i <= idx;
          const current = i === idx && !done;
          return (
            <div key={s.key} className="flex flex-col items-center gap-1.5 text-center">
              <motion.span
                animate={
                  current
                    ? { scale: [1, 1.14, 1], y: [0, -3, 0] }
                    : reached
                      ? { scale: 1 }
                      : { scale: 0.94 }
                }
                transition={current ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-2xl border-2 shadow-sm transition-colors duration-500",
                  current
                    ? `border-transparent bg-gradient-to-br text-white ${STAGE_COLORS[i]} shadow-lg`
                    : reached
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                      : "border-border bg-card text-muted-foreground/50"
                )}
              >
                {reached && !current ? <CheckCircle2 className="h-4.5 w-4.5" /> : <Icon className="h-4.5 w-4.5" />}
              </motion.span>
              <span
                className={cn(
                  "text-[9.5px] font-black leading-4 sm:text-[10.5px]",
                  current ? "text-foreground" : reached ? "text-emerald-600 dark:text-emerald-300" : "text-muted-foreground/60"
                )}
              >
                {s.label}
              </span>
              {current && (
                <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[8.5px] font-black text-primary">در جریان</span>
              )}
              {i === 4 && done && (
                <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[8.5px] font-black text-emerald-600 dark:text-emerald-300">تحویل شد ✓</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
