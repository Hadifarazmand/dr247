/**
 * برچسب فارسی هر رخداد برای نمایش در زنگوله — این فایل فقط ثابت‌های سبک است
 * و نباید هیچ وابستگی سمت سرور (Prisma و…) داشته باشد تا در باندل مرورگر امن باشد.
 */
export const NOTIFICATION_KIND_META: Record<string, { label: string; tint: string }> = {
  record_open: { label: "ویزیت", tint: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
  prescription: { label: "نسخه", tint: "bg-amber-500/15 text-amber-600 dark:text-amber-300" },
  visit_done: { label: "ویزیت", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  order_placed: { label: "سفارش", tint: "bg-teal-500/15 text-teal-600 dark:text-teal-300" },
  order_reviewing: { label: "داروخانه", tint: "bg-amber-500/15 text-amber-600 dark:text-amber-300" },
  order_packing: { label: "داروخانه", tint: "bg-violet-500/15 text-violet-600 dark:text-violet-300" },
  order_delivering: { label: "پیک", tint: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300" },
  order_delivered: { label: "تحویل", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  order_cancelled: { label: "سفارش", tint: "bg-rose-500/15 text-rose-600 dark:text-rose-300" },
  order_paid: { label: "پرداخت", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  visit_requested: { label: "ویزیت آنلاین", tint: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
  /* مورد ۱۶: پزشک روم تماس ساخت */
  call_invite: { label: "تماس پزشک", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  /* پرداخت حق ویزیت */
  payment_submitted: { label: "پرداخت", tint: "bg-amber-500/15 text-amber-600 dark:text-amber-300" },
  payment_verified: { label: "پرداخت", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  payment_rejected: { label: "پرداخت", tint: "bg-rose-500/15 text-rose-600 dark:text-rose-300" },
  info: { label: "پیام", tint: "bg-primary/10 text-primary" },
};
