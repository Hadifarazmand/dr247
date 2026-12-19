"use client";

import { motion } from "framer-motion";
import {
  BookHeart,
  ClipboardPlus,
  Cross,
  FileText,
  HeartPulse,
  Pill,
  PillBottle,
  Smartphone,
  Stethoscope,
  Syringe,
  TestTube2,
  Thermometer,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- المان‌های تزئینی متحرک دکتر ۲۴۷ ----------
 * آیکون‌ها و قرص/کپسول‌های مینیمال که آرام پشت بخش قهرمان شنا می‌کنند؛
 * کاملاً تزئینی است: pointer-events-none و پشت محتوا.
 */

interface FloatItem {
  icon?: typeof Cross;
  style: React.CSSProperties;
  size: number;
  cls?: string;
  duration?: number;
  delay?: number;
  drift?: number;
  rotate?: number;
}

/* قرص‌گرد (تبلت) — دایره با خط شکاف وسط */
function TabletShape({ size, cls }: { size: number; cls?: string }) {
  return (
    <span
      className={cn("relative block rounded-full bg-gradient-to-br shadow-sm", cls)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <span className="absolute inset-x-[18%] top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/70 dark:bg-white/50" />
    </span>
  );
}

/* کپسول دو‌رنگ — قرص کشیده با نیمه‌های متفاوت */
function CapsuleShape({ size, cls }: { size: number; cls?: string }) {
  return (
    <span
      className={cn("relative block rounded-full shadow-sm", cls)}
      style={{ width: size, height: size * 0.44 }}
      aria-hidden
    >
      <span className="absolute inset-0 overflow-hidden rounded-full">
        <span className="absolute inset-y-0 right-0 w-1/2 bg-white/75 dark:bg-white/40" />
      </span>
    </span>
  );
}

const ITEMS: FloatItem[] = [
  /* قرص‌ها و کپسول‌ها */
  { style: { top: "6%", left: "3%" }, size: 34, cls: "from-teal-400 to-emerald-500", duration: 7, drift: 14, rotate: 24 },
  { style: { top: "58%", left: "5%" }, size: 46, cls: "from-violet-400 to-fuchsia-500", duration: 9, drift: 12, rotate: -18 },
  { style: { top: "12%", right: "4%" }, size: 40, cls: "from-amber-400 to-orange-500", duration: 8, drift: 16, rotate: 30 },
  { style: { top: "72%", right: "8%" }, size: 28, cls: "from-sky-400 to-indigo-500", duration: 6.5, drift: 10, rotate: -26 },
  { style: { top: "84%", left: "38%" }, size: 22, cls: "from-rose-400 to-pink-500", duration: 7.5, drift: 9, rotate: 14 },
  /* آیکون‌های مینیمال پزشکی */
  { icon: Cross, style: { top: "22%", left: "13%" }, size: 26, cls: "text-emerald-500/50", duration: 8.5, drift: 12, rotate: -12 },
  { icon: Pill, style: { top: "40%", left: "8%" }, size: 30, cls: "text-teal-500/45", duration: 9.5, drift: 14, rotate: 16 },
  { icon: Stethoscope, style: { top: "8%", right: "14%" }, size: 32, cls: "text-sky-500/45", duration: 10, drift: 13, rotate: -14 },
  { icon: Thermometer, style: { top: "46%", right: "4%" }, size: 28, cls: "text-rose-500/45", duration: 8, drift: 11, rotate: 18 },
  { icon: Syringe, style: { top: "90%", right: "22%" }, size: 26, cls: "text-violet-500/45", duration: 9, drift: 12, rotate: -20 },
  { icon: HeartPulse, style: { top: "30%", left: "26%" }, size: 24, cls: "text-amber-500/50", duration: 7, drift: 10, rotate: 12 },
  { icon: ClipboardPlus, style: { top: "62%", right: "30%" }, size: 24, cls: "text-emerald-500/40", duration: 8.5, drift: 9, rotate: -16 },
  { icon: BookHeart, style: { top: "4%", left: "42%" }, size: 22, cls: "text-sky-500/40", duration: 7.5, drift: 11, rotate: 14 },
];

export function HeroDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 select-none" aria-hidden>
      {ITEMS.map((item, i) => {
        const Icon = item.icon;
        return (
          <motion.div
            key={i}
            className="absolute"
            style={item.style}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{
              opacity: 1,
              scale: 1,
              y: [0, -(item.drift ?? 12), 0],
              rotate: [0, (item.rotate ?? 12), -(item.rotate ?? 12) * 0.6, 0],
            }}
            transition={{
              opacity: { duration: 1.2, delay: 0.3 + i * 0.08 },
              scale: { duration: 1.2, delay: 0.3 + i * 0.08 },
              y: { duration: item.duration ?? 8, repeat: Infinity, ease: "easeInOut", delay: i * 0.35 },
              rotate: { duration: item.duration ?? 8, repeat: Infinity, ease: "easeInOut", delay: i * 0.35 },
            }}
          >
            {Icon ? (
              <Icon className={cn("drop-shadow-sm", item.cls)} style={{ width: item.size, height: item.size }} />
            ) : (
              <TabletShape size={item.size} cls={item.cls} />
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

/* ---------- شناورهای کوچک پشت دکمه‌های اکشن ---------- */

const BUTTON_DECOR = [
  { icon: PillBottle, style: { top: -14, right: -22 }, size: 18, cls: "text-teal-500/50", duration: 5.5, drift: 7, rotate: 22 },
  { icon: Pill, style: { bottom: -12, left: -26 }, size: 16, cls: "text-emerald-500/50", duration: 6.5, drift: 6, rotate: -18 },
  { icon: Cross, style: { top: -18, left: -30 }, size: 14, cls: "text-amber-500/55", duration: 7, drift: 8, rotate: 14 },
  { icon: Thermometer, style: { bottom: -16, right: -30 }, size: 15, cls: "text-rose-500/50", duration: 6, drift: 7, rotate: -12 },
] as const;

export function ButtonDecor({ index = 0 }: { index?: number }) {
  const items = [
    BUTTON_DECOR,
    [...BUTTON_DECOR].reverse(),
  ][index % 2];
  return (
    <span className="pointer-events-none absolute inset-0 select-none" aria-hidden>
      {items.map((item, i) => {
        const Icon = item.icon;
        return (
          <motion.span
            key={i}
            className="absolute"
            style={item.style}
            animate={{
              y: [0, -item.drift, 0],
              rotate: [0, item.rotate, 0],
              opacity: [0.5, 1, 0.5],
            }}
            transition={{ duration: item.duration, repeat: Infinity, ease: "easeInOut", delay: i * 0.6 }}
          >
            <Icon className={item.cls} style={{ width: item.size, height: item.size }} />
          </motion.span>
        );
      })}
    </span>
  );
}

/* ---------- کپسول‌های شناور پیش‌نمایش (پشت کارت ویترین) ---------- */

const PREVIEW_DECOR = [
  { style: { top: "-3%", left: "-6%" }, size: 44, cls: "from-teal-400 to-emerald-500", duration: 7, drift: 14, rotate: 20 },
  { style: { top: "38%", left: "-9%" }, size: 30, cls: "from-violet-400 to-fuchsia-500", duration: 8.5, drift: 12, rotate: -16 },
  { style: { top: "-5%", right: "-5%" }, size: 34, cls: "from-amber-400 to-orange-500", duration: 7.5, drift: 13, rotate: 26 },
  { style: { bottom: "6%", right: "-8%" }, size: 38, cls: "from-sky-400 to-indigo-500", duration: 9, drift: 15, rotate: -22 },
  { style: { bottom: "-4%", left: "12%" }, size: 24, cls: "from-rose-400 to-pink-500", duration: 6.5, drift: 10, rotate: 16 },
] as const;

export function PreviewDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 select-none" aria-hidden>
      {PREVIEW_DECOR.map((item, i) => (
        <motion.span
          key={i}
          className="absolute"
          style={item.style}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{
            opacity: 0.9,
            scale: 1,
            y: [0, -item.drift, 0],
            rotate: [0, item.rotate, 0],
          }}
          transition={{
            opacity: { duration: 1, delay: 0.4 + i * 0.1 },
            scale: { duration: 1, delay: 0.4 + i * 0.1 },
            y: { duration: item.duration, repeat: Infinity, ease: "easeInOut", delay: i * 0.4 },
            rotate: { duration: item.duration, repeat: Infinity, ease: "easeInOut", delay: i * 0.4 },
          }}
        >
          {i % 2 === 0 ? (
            <TabletShape size={item.size} cls={item.cls} />
          ) : (
            <CapsuleShape size={item.size} cls={item.cls} />
          )}
        </motion.span>
      ))}
    </div>
  );
}

/* ============================================================
 *  تزئین بخش‌های صفحه اصلی — آیکون‌های پزشکی مینیمال شناور
 * ============================================================
 * قرص، گوشی پزشکی، آمپول، برگه پرونده بیمار، گوشی، دماسنج و ضربان
 * قلب؛ حرکت نرم و آرام در حاشیه هر بخش — فقط صفحه اصلی (نه ویزیت آنلاین).
 */

/* گوشی پزشکی: اسمارتفون با نشان صلیب پزشکی */
function MedPhone({ size, cls }: { size: number; cls?: string }) {
  return (
    <span className={cn("relative inline-block", cls)} style={{ width: size, height: size }} aria-hidden>
      <Smartphone className="h-full w-full" />
      <span className="absolute inset-0 flex items-center justify-center">
        <Cross className="h-[45%] w-[45%]" strokeWidth={2.6} />
      </span>
    </span>
  );
}

interface SectionItem {
  icon?: typeof Pill;
  shape?: "tablet" | "capsule" | "medphone";
  style: React.CSSProperties;
  size: number;
  cls?: string;
  duration?: number;
  drift?: number;
  rotate?: number;
  hideOnMobile?: boolean;
}

const SECTION_PRESETS: SectionItem[][] = [
  /* الگوی A — سمت راست بالا + چپ پایین */
  [
    { shape: "capsule", style: { top: "10%", left: "2%" }, size: 34, cls: "from-teal-400 to-emerald-500", duration: 8, drift: 12, rotate: 18 },
    { icon: Syringe, style: { top: "55%", right: "2.5%" }, size: 26, cls: "text-violet-500/40", duration: 9, drift: 11, rotate: -16, hideOnMobile: true },
    { icon: FileText, style: { bottom: "8%", left: "5%" }, size: 24, cls: "text-sky-500/40", duration: 7.5, drift: 9, rotate: 12 },
    { shape: "tablet", style: { top: "30%", right: "1.5%" }, size: 24, cls: "from-amber-400 to-orange-500", duration: 8.5, drift: 10, rotate: -14, hideOnMobile: true },
  ],
  /* الگوی B — گوشی پزشکی + برگه + آمپول */
  [
    { shape: "medphone", style: { top: "12%", right: "3%" }, size: 30, cls: "text-teal-600/40", duration: 9, drift: 13, rotate: 10 },
    { icon: Pill, style: { top: "62%", left: "2%" }, size: 26, cls: "text-rose-500/40", duration: 7.5, drift: 10, rotate: -18, hideOnMobile: true },
    { icon: TestTube2, style: { bottom: "10%", right: "6%" }, size: 24, cls: "text-emerald-500/40", duration: 8, drift: 9, rotate: 14 },
    { shape: "capsule", style: { top: "38%", left: "1.5%" }, size: 30, cls: "from-sky-400 to-indigo-500", duration: 9.5, drift: 12, rotate: -20, hideOnMobile: true },
  ],
  /* الگوی C — گوشی + ضربان + قرص */
  [
    { shape: "medphone", style: { bottom: "12%", left: "3%" }, size: 28, cls: "text-emerald-600/40", duration: 8.5, drift: 11, rotate: -10 },
    { icon: HeartPulse, style: { top: "14%", right: "2%" }, size: 26, cls: "text-rose-500/45", duration: 7, drift: 9, rotate: 12, hideOnMobile: true },
    { shape: "tablet", style: { top: "45%", left: "2%" }, size: 26, cls: "from-teal-400 to-emerald-500", duration: 9, drift: 10, rotate: 16, hideOnMobile: true },
    { icon: Stethoscope, style: { bottom: "40%", right: "1.5%" }, size: 26, cls: "text-sky-500/35", duration: 10, drift: 12, rotate: -12 },
  ],
  /* الگوی D — برگه پرونده + کپسول + دماسنج */
  [
    { icon: FileText, style: { top: "16%", left: "2.5%" }, size: 26, cls: "text-violet-500/40", duration: 8, drift: 10, rotate: -10 },
    { shape: "capsule", style: { top: "55%", right: "2%" }, size: 32, cls: "from-teal-400 to-emerald-500", duration: 9, drift: 12, rotate: 22, hideOnMobile: true },
    { icon: Thermometer, style: { bottom: "12%", right: "7%" }, size: 24, cls: "text-amber-500/45", duration: 7.5, drift: 9, rotate: -14 },
    { icon: Pill, style: { bottom: "45%", left: "1.5%" }, size: 22, cls: "text-emerald-500/40", duration: 8.5, drift: 8, rotate: 14, hideOnMobile: true },
  ],
];

/**
 * شناورهای مینیمال برای هر بخش صفحه اصلی.
 * seed عدد بخش است؛ الگوها چرخشی بین بخش‌ها پخش می‌شوند تا تکراری دیده نشوند.
 */
export function SectionDecor({ seed = 0 }: { seed?: number }) {
  const items = SECTION_PRESETS[seed % SECTION_PRESETS.length];
  return (
    <div className="pointer-events-none absolute inset-0 select-none" aria-hidden>
      {items.map((item, i) => {
        const Icon = item.icon;
        return (
          <motion.span
            key={i}
            className={cn("absolute", item.hideOnMobile && "hidden sm:block")}
            style={item.style}
            initial={{ opacity: 0, scale: 0.6 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1, delay: 0.15 + i * 0.1 }}
          >
            <motion.span
              className="block"
              animate={{
                y: [0, -(item.drift ?? 10), 0],
                rotate: [0, (item.rotate ?? 10), -(item.rotate ?? 10) * 0.6, 0],
              }}
              transition={{
                y: { duration: item.duration ?? 8, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 },
                rotate: { duration: item.duration ?? 8, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 },
              }}
            >
              {Icon ? (
                <Icon className={cn("drop-shadow-sm", item.cls)} style={{ width: item.size, height: item.size }} />
              ) : item.shape === "medphone" ? (
                <MedPhone size={item.size} cls={item.cls} />
              ) : item.shape === "capsule" ? (
                <CapsuleShape size={item.size} cls={item.cls} />
              ) : (
                <TabletShape size={item.size} cls={item.cls} />
              )}
            </motion.span>
          </motion.span>
        );
      })}
    </div>
  );
}
