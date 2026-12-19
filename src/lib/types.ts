/* Shared types for Dr247 */

export type Severity = "pending" | "low" | "moderate" | "urgent" | "critical";

export const SEVERITY_META: Record<
  Severity,
  { label: string; emoji: string; className: string; order: number }
> = {
  critical: {
    label: "بحرانی",
    emoji: "🔴",
    className:
      "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    order: 0,
  },
  urgent: {
    label: "فوری",
    emoji: "🟠",
    className:
      "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
    order: 1,
  },
  moderate: {
    label: "متوسط",
    emoji: "🟡",
    className:
      "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    order: 2,
  },
  low: {
    label: "غیرفوری",
    emoji: "🟢",
    className:
      "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    order: 3,
  },
  pending: {
    label: "در حال ارزیابی",
    emoji: "⚪",
    className:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
    order: 4,
  },
};

export const STATUS_META: Record<string, { label: string; className: string }> = {
  waiting: {
    label: "در انتظار ویزیت",
    className:
      "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
  },
  in_visit: {
    label: "در حال ویزیت",
    className:
      "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  done: {
    label: "ویزیت شده",
    className:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
  },
};

export interface ChatEntry {
  role: "user" | "assistant";
  content: string;
  ts: number;
}

export interface PublicDoctor {
  id: string;
  slug: string;
  name: string;
  specialty: string;
  bio: string;
  experienceYears: number;
  rating: number;
  /* مورد ۳: نرخ ویزیت پزشک (تومان) — صفر یعنی تعرفه پیش‌فرض */
  visitRate?: number;
  /* نام کاربری ورود پزشک — برای نمایش در پنل پزشک (تغییر نام کاربری) */
  username?: string;
  isOnShift: boolean;
  clinicCode: string;
  clinicName: string;
  /* مورد ۱۸: پزشک فقط-آنلاین — همیشه در دسترس، بدون شیفت حضوری */
  isOnlineOnly?: boolean;
  /* قاعدهٔ مدیر: پزشک آنلاین تا وقتی ادمین غیرفعالش نکرده همیشه در سایت است
     (isOnline=true) — مستقل از شیفت حضوری */
  isOnlineNow?: boolean;
  /* خواست مدیر: اگر برای پزشک اصلاً شیفت ثبت نشده، در لیست پزشکان حضوری نیست */
  hasShifts?: boolean;
  /* آیا برای امروز شیفت ثبت شده است؟ */
  hasShiftToday?: boolean;
  /* مورد ۴: عکس پروفایل پزشک — از /api/doctors/[id]/photo سرو می‌شود */
  hasPhoto?: boolean;
  /* مورد ۶: وضعیت شیفتِ محاسبه‌شده از زمان‌بندی امروز (تهران) — فقط در /api/doctor/me */
  onShiftNow?: boolean;
  todayShiftRanges?: string[];
}

export interface PatientListItem {
  id: string;
  code: string;
  fullName: string;
  age: number;
  gender: string;
  complaint: string;
  severity: Severity;
  status: string;
  source: string;
  /* مورد ۵: نوع ویزیت — "inperson" پیش ویزیت حضوری، "online" ویزیت آنلاین غیرحضوری */
  visitKind?: "inperson" | "online";
  /* گیت پرداخت حق ویزیت — unpaid | submitted | verified | rejected */
  payStatus?: string;
  createdAt: string;
  hasSummary: boolean;
  attachmentCount?: number;
  hasPrescription?: boolean;
}

export interface AttachmentMeta {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  kind: string;
  uploadedBy: string;
  createdAt: string;
}

export interface PatientMe {
  id: string;
  fullName: string;
  phone: string;
  createdAt: string;
}

/** fa digits helper */
export function toFaDigits(input: string | number): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(input).replace(/[0-9]/g, (d) => fa[Number(d)]);
}

/** Persian/Arabic digits → Latin digits (client-safe) */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** Relative time in Persian */
export function timeAgoFa(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "همین حالا";
  if (min < 60) return `${toFaDigits(min)} دقیقه پیش`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${toFaDigits(hr)} ساعت پیش`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${toFaDigits(day)} روز پیش`;
  return new Date(iso).toLocaleDateString("fa-IR");
}
