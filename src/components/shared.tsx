"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { SEVERITY_META, STATUS_META, type Severity } from "@/lib/types";

/* ---------- scroll reveal wrapper ---------- */
export function FadeIn({
  children,
  delay = 0,
  className,
  y = 24,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ---------- section heading ---------- */
export function SectionTitle({
  badge,
  title,
  subtitle,
  center = true,
}: {
  badge?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: string;
  center?: boolean;
}) {
  return (
    <FadeIn className={cn("mb-10", center && "text-center")}>
      {badge && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary mb-4">
          {badge}
        </span>
      )}
      <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-[1.4]">{title}</h2>
      {subtitle && (
        <p className={cn("mt-3 text-muted-foreground leading-8 max-w-2xl text-[15px]", center && "mx-auto")}>
          {subtitle}
        </p>
      )}
    </FadeIn>
  );
}

/* ---------- severity badge ---------- */
export function SeverityBadge({ severity, className }: { severity: string; className?: string }) {
  const meta = SEVERITY_META[(severity as Severity) in SEVERITY_META ? (severity as Severity) : "pending"];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold",
        meta.className,
        className
      )}
    >
      <span aria-hidden>{meta.emoji}</span>
      {meta.label}
    </span>
  );
}

/* ---------- record status badge ---------- */
export function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? STATUS_META.waiting;
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold", meta.className)}>
      {meta.label}
    </span>
  );
}

/* ---------- doctor avatar with initials ---------- */
const AVATAR_GRADIENTS = [
  "from-teal-500 to-emerald-400",
  "from-cyan-500 to-teal-400",
  "from-emerald-500 to-lime-400",
  "from-teal-400 to-cyan-400",
  "from-green-500 to-teal-400",
  "from-teal-600 to-green-400",
];

export function DoctorAvatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const initials = name
    .replace("دکتر", "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("‌");
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const gradient = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  const sizes = {
    sm: "w-9 h-9 text-sm",
    md: "w-12 h-12 text-lg",
    lg: "w-16 h-16 text-xl",
    xl: "w-20 h-20 text-2xl",
  };
  return (
    <div
      className={cn(
        "avatar-shine shrink-0 rounded-full bg-gradient-to-br flex items-center justify-center text-white font-bold shadow-lg",
        gradient,
        sizes[size],
        className
      )}
      aria-label={name}
    >
      {initials}
    </div>
  );
}

/* ---------- patient initials avatar (softer palette) ---------- */
export function PatientAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("‌");
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const gradient = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  return (
    <div
      className={cn(
        "shrink-0 rounded-full bg-gradient-to-br flex items-center justify-center text-white font-bold w-11 h-11 text-base",
        gradient,
        className
      )}
      aria-label={name}
    >
      {initials}
    </div>
  );
}

/* ============================================================
   مورد ۴/۵ — آواتار پزشک با عکس پروفایل واقعی
   اگر ادمین عکس ثبت کرده باشد، از /api/doctors/[id]/photo لود می‌شود
   (حلقه گرادیانی زیبا)؛ در غیر این صورت آواتار حروف اول نام نشان داده می‌شود.
   نکته مهم: عکس و آواتار حروف اول «دقیقاً» هم‌اندازه رندر می‌شوند —
   عرض/ارتفاع با پیکسل ثابت تعیین می‌شود تا عکس هرگز به اندازه واقعی
   فایل منفجر نشود و متن کنارش به‌هم نریزد.
   size: نام سایز استاندارد یا عدد پیکسل
   ============================================================ */
const PHOTO_SIZE_PX: Record<"sm" | "md" | "lg" | "xl", number> = {
  sm: 36,
  md: 48,
  lg: 64,
  xl: 76,
};

export function DoctorPhotoAvatar({
  doctorId,
  name,
  hasPhoto,
  size = "md",
  className,
  ring = true,
}: {
  doctorId: string;
  name: string;
  hasPhoto?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | number;
  className?: string;
  ring?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(hasPhoto) && !failed;

  /* همه سایزها در نهایت یک عدد پیکسل می‌شوند — عکس و fallback یکنواخت */
  const px: number = typeof size === "number" ? size : PHOTO_SIZE_PX[size] ?? PHOTO_SIZE_PX.md;
  const fallbackSize: "sm" | "md" | "lg" | "xl" =
    px >= 72 ? "xl" : px >= 56 ? "lg" : px >= 40 ? "md" : "sm";

  if (showPhoto) {
    /* حلقه گرادیان با border ثابت؛ تصویر داخل آن با اندازه محاسبه‌شده قفل می‌شود */
    const borderWidth = px >= 56 ? 3 : 2;
    const inner = px - borderWidth * 2;
    return (
      <span
        className={cn(
          "relative inline-block shrink-0 overflow-hidden rounded-full",
          ring &&
            "bg-gradient-to-br from-teal-400 via-emerald-400 to-sky-500 shadow-lg shadow-teal-500/25",
          className
        )}
        style={{ width: px, height: px, padding: ring ? borderWidth : 0 }}
        aria-label={name}
      >
        <img
          src={`/api/doctors/${doctorId}/photo`}
          alt={name}
          onError={() => setFailed(true)}
          className="h-full w-full rounded-full bg-secondary object-cover object-top"
          style={{ width: inner, height: inner }}
          loading="lazy"
        />
      </span>
    );
  }
  return <DoctorAvatar name={name} size={fallbackSize} className={className} />;
}

/* ============================================================
   مورد ۴/۱ — قاب عکس پروفایل پزشک: «کوچک، نرمال و زیبا»
   قبلاً عکس در کادر بنر عریض (۴:۳ تمام‌عرض کارت) رندر می‌شد و خیلی بزرگ
   به نظر می‌رسید. حالا قاب پرتره جمع‌وجور با گوشه‌های گرد است که داخل
   سرصفحه افقی کارت می‌نشیند: حلقه گرادیانی، سایه نرم و درخشش ملایم.
   عرض با پیکسل ثابت قفل می‌شود (ارتفاع = عرض × ۱٫۲۵) تا عکس هرگز به
   اندازه فایل منفجر نشود؛ در موبایل هم همین اندازه جمع‌وجور می‌ماند.
   ============================================================ */
export function DoctorPhotoCard({
  doctorId,
  name,
  hasPhoto,
  className,
  size = 84,
}: {
  doctorId: string;
  name: string;
  hasPhoto?: boolean;
  className?: string;
  /** عرض قاب به پیکسل — ارتفاع با نسبت پرتره ۴:۵ ساخته می‌شود */
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(hasPhoto) && !failed;
  const initials = name
    .replace("دکتر", "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("‌");
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const gradient = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];

  const height = Math.round(size * 1.25);
  const borderWidth = size >= 84 ? 2.5 : 2;
  const inner = size - borderWidth * 2;

  return (
    <span
      className={cn(
        "relative inline-block shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-teal-400 via-emerald-400 to-sky-500 shadow-lg shadow-teal-500/20 transition-shadow duration-300 group-hover:shadow-xl group-hover:shadow-teal-500/30",
        className
      )}
      style={{ width: size, height, padding: borderWidth }}
      aria-label={name}
    >
      {showPhoto ? (
        <img
          src={`/api/doctors/${doctorId}/photo`}
          alt={name}
          onError={() => setFailed(true)}
          className="h-full w-full rounded-xl bg-secondary object-cover object-top"
          style={{ width: inner, height: height - borderWidth * 2 }}
          loading="lazy"
        />
      ) : (
        <span
          className={cn(
            "flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br text-white",
            gradient
          )}
        >
          <span className="font-black tracking-wider" style={{ fontSize: Math.max(14, size / 4) }}>
            {initials}
          </span>
        </span>
      )}
      {/* درخشش ملایم روی قاب هنگام هاور */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-t from-white/15 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
    </span>
  );
}

/* ---------- visit code display ---------- */
export function CodeBox({ code, size = "md" }: { code: string; size?: "md" | "lg" }) {
  return (
    <span
      className={cn(
        "inline-block rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 font-bold tracking-[0.25em] text-primary select-all",
        size === "lg" ? "text-3xl px-8 py-4" : "text-base px-4 py-1.5"
      )}
      style={{ direction: "ltr" }}
    >
      {code}
    </span>
  );
}
