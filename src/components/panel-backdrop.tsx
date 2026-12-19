/* ============================================================
 *  بک‌گراند متحرک اختصاصی هر بخش — با CSS خالص (بدون JS)
 *  برای کارایی بالا: فقط transform/opacity، GPU-friendly، عنصر کم.
 *  پالت‌ها: پزشک (نیلی/آبی)، مدیریت (بنفش)، بیمار (فیروزه‌ای)،
 *  مورد ۱۹: حسابدار (طلایی/کهربایی).
 * ============================================================ */

import { cn } from "@/lib/utils";

export type BackdropVariant = "doctor" | "admin" | "patient" | "accountant" | "psychologist";

interface BlobSpec {
  cls: string;
  anim: string;
  delay: string;
}

const PALETTES: Record<BackdropVariant, { blobs: BlobSpec[]; wash: string; mesh: string }> = {
  doctor: {
    wash: "bg-[linear-gradient(135deg,oklch(0.96_0.03_250)_0%,oklch(0.98_0.015_220)_45%,oklch(0.95_0.035_260)_100%)] dark:bg-[linear-gradient(135deg,oklch(0.22_0.05_260)_0%,oklch(0.18_0.04_240)_50%,oklch(0.2_0.06_270)_100%)]",
    mesh: "bg-[radial-gradient(ellipse_60%_50%_at_20%_10%,oklch(0.9_0.08_250/35%),transparent),radial-gradient(ellipse_50%_40%_at_85%_75%,oklch(0.9_0.07_200/30%),transparent)]",
    blobs: [
      { cls: "h-72 w-72 bg-sky-400/25 -top-16 -right-20", anim: "drift-a", delay: "0s" },
      { cls: "h-80 w-80 bg-indigo-400/20 top-1/3 -left-24", anim: "drift-b", delay: "1.2s" },
      { cls: "h-64 w-64 bg-cyan-300/20 -bottom-14 right-1/4", anim: "drift-c", delay: "2.1s" },
    ],
  },
  admin: {
    wash: "bg-[linear-gradient(135deg,oklch(0.96_0.03_300)_0%,oklch(0.98_0.012_280)_45%,oklch(0.95_0.04_320)_100%)] dark:bg-[linear-gradient(135deg,oklch(0.22_0.06_300)_0%,oklch(0.18_0.05_280)_50%,oklch(0.21_0.07_330)_100%)]",
    mesh: "bg-[radial-gradient(ellipse_60%_50%_at_80%_15%,oklch(0.88_0.09_320/30%),transparent),radial-gradient(ellipse_50%_40%_at_15%_80%,oklch(0.9_0.08_280/28%),transparent)]",
    blobs: [
      { cls: "h-72 w-72 bg-violet-400/25 -top-16 -left-20", anim: "drift-b", delay: "0.4s" },
      { cls: "h-80 w-80 bg-fuchsia-400/20 top-1/4 -right-24", anim: "drift-c", delay: "1.6s" },
      { cls: "h-64 w-64 bg-purple-300/20 -bottom-14 left-1/4", anim: "drift-a", delay: "2.6s" },
    ],
  },
  patient: {
    wash: "bg-[linear-gradient(150deg,oklch(0.97_0.02_180)_0%,oklch(0.985_0.01_160)_45%,oklch(0.955_0.03_190)_100%)] dark:bg-[linear-gradient(150deg,oklch(0.23_0.04_190)_0%,oklch(0.19_0.03_170)_50%,oklch(0.21_0.05_200)_100%)]",
    mesh: "bg-[radial-gradient(ellipse_55%_45%_at_25%_20%,oklch(0.92_0.07_180/32%),transparent),radial-gradient(ellipse_45%_40%_at_85%_70%,oklch(0.93_0.06_150/26%),transparent)]",
    blobs: [
      { cls: "h-72 w-72 bg-teal-400/20 -top-20 -right-16", anim: "drift-c", delay: "0.8s" },
      { cls: "h-80 w-80 bg-emerald-300/20 top-1/2 -left-20", anim: "drift-a", delay: "1.9s" },
      { cls: "h-60 w-60 bg-amber-200/25 -bottom-12 right-1/3", anim: "drift-b", delay: "3s" },
    ],
  },
  /* مورد ۱۹: پالت حسابدار — طلایی/کهربایی + سبز پول */
  accountant: {
    wash: "bg-[linear-gradient(135deg,oklch(0.97_0.03_80)_0%,oklch(0.98_0.02_60)_45%,oklch(0.95_0.04_95)_100%)] dark:bg-[linear-gradient(135deg,oklch(0.23_0.05_80)_0%,oklch(0.19_0.04_60)_50%,oklch(0.21_0.06_95)_100%)]",
    mesh: "bg-[radial-gradient(ellipse_60%_50%_at_20%_15%,oklch(0.9_0.09_85/30%),transparent),radial-gradient(ellipse_50%_40%_at_85%_75%,oklch(0.9_0.07_150/25%),transparent)]",
    blobs: [
      { cls: "h-72 w-72 bg-amber-400/25 -top-16 -right-20", anim: "drift-a", delay: "0.5s" },
      { cls: "h-80 w-80 bg-yellow-300/20 top-1/3 -left-24", anim: "drift-c", delay: "1.7s" },
      { cls: "h-64 w-64 bg-emerald-300/20 -bottom-14 right-1/4", anim: "drift-b", delay: "2.8s" },
    ],
  },
  /* پنل روانشناس/مشاور — بنفش ارکیده‌ای/سرخابی؛ کاملاً متمایز از پزشک و ادمین */
  psychologist: {
    wash: "bg-[linear-gradient(135deg,oklch(0.96_0.04_330)_0%,oklch(0.975_0.02_300)_45%,oklch(0.95_0.045_350)_100%)] dark:bg-[linear-gradient(135deg,oklch(0.23_0.06_330)_0%,oklch(0.19_0.05_300)_50%,oklch(0.21_0.07_355)_100%)]",
    mesh: "bg-[radial-gradient(ellipse_60%_50%_at_15%_20%,oklch(0.9_0.09_335/32%),transparent),radial-gradient(ellipse_50%_40%_at_85%_70%,oklch(0.9_0.08_295/28%),transparent)]",
    blobs: [
      { cls: "h-72 w-72 bg-fuchsia-400/25 -top-16 -right-20", anim: "drift-a", delay: "0.6s" },
      { cls: "h-80 w-80 bg-rose-300/20 top-1/3 -left-24", anim: "drift-b", delay: "1.8s" },
      { cls: "h-64 w-64 bg-purple-300/20 -bottom-14 right-1/4", anim: "drift-c", delay: "2.9s" },
    ],
  },
};

/**
 * بک‌گراند متحرک تمام‌صفحه — در root هر بخش با -z-10 قرار می‌گیرد.
 * prefers-reduced-motion هم رعایت می‌شود (کلاس blob-anim خودش خاموش می‌شود).
 */
export function PanelBackdrop({ variant }: { variant: BackdropVariant }) {
  const p = PALETTES[variant];
  return (
    <div className={cn("pointer-events-none fixed inset-0 -z-10 overflow-hidden", p.wash)} aria-hidden>
      <div className={cn("absolute inset-0", p.mesh)} />
      {p.blobs.map((b, i) => (
        <div
          key={i}
          className={cn("blob-anim absolute rounded-full blur-3xl", b.cls, b.anim)}
          style={{ animationDelay: b.delay }}
        />
      ))}
      {/* بافت نقطه‌ای خیلی ظریف برای عمق */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,oklch(0.5_0.05_200/6%)_1px,transparent_0)] [background-size:26px_26px]" />
    </div>
  );
}
