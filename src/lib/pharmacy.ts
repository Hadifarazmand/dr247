import type { MedicineOrder } from "@prisma/client";

export interface OrderItem {
  name: string;
  qty: number;
}

export type MedicineOrderWithRecord = MedicineOrder & {
  record?: { code: string; fullName: string } | null;
};

/** پارس امن اقلام JSON */
function parseItems(raw: string): OrderItem[] {
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((it) => it && typeof (it as OrderItem).name === "string")
      .map((it) => ({ name: String((it as OrderItem).name).slice(0, 140), qty: Number((it as OrderItem).qty) || 1 }));
  } catch {
    return [];
  }
}

/** خروجی استاندارد سفارش دارو برای کلاینت */
export function serializeOrder(o: MedicineOrderWithRecord) {
  return {
    id: o.id,
    code: o.code,
    /* اقلام نسخه پزشک */
    items: parseItems(o.items),
    /* داروهای متفرقه (OTC) — درخواست شخصی بیمار، جزو نسخه نیست */
    otcItems: parseItems(o.otcItems),
    deliveryAddress: o.deliveryAddress,
    phone: o.phone,
    note: o.note,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    status: o.status,
    statusNote: o.statusNote,
    /* فیش کارت به کارت — متادیتا فقط؛ خود فایل از مسیر جداگانه دریافت می‌شود */
    receiptStatus: o.receiptStatus ?? "none",
    receiptName: o.receiptName ?? null,
    receiptMime: o.receiptMime ?? null,
    receiptSize: o.receiptSize ?? null,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    record: o.record ? { code: o.record.code, fullName: o.record.fullName } : null,
  };
}

/** برچسب فارسی روش پرداخت دارو — فقط دو روش: کارتخوان در محل، کارت به کارت */
export function paymentMethodLabel(m: string): string {
  if (m === "card" || m === "online") return "کارت به کارت + ارسال فیش";
  return "در محل با کارتخوان";
}

/* ============================================================
 *  چرخه ۵ مرحله‌ای سفارش دارو — دقیقاً همان مسیری که بیمار می‌بیند:
 *   ۱) placed     → ثبت درخواست دارو
 *   ۲) reviewing  → در حال تایید و بررسی توسط داروخانه
 *   ۳) packing    → تایید شد و در حال نسخه‌پیچی
 *   ۴) delivering → تحویل به پیک و ارسال
 *   ۵) delivered  → اتمام فرایند و تحویل به بیمار
 *   +) cancelled  → لغو (خارج از مسیر)
 * ============================================================ */
export const ORDER_STATUSES = ["placed", "reviewing", "packing", "delivering", "delivered", "cancelled"] as const;
export const PAYMENT_STATUSES = ["unpaid", "paid"] as const;

/** سفارش‌های در جریان که هنوز به دست بیمار نرسیده‌اند */
export const ACTIVE_ORDER_STATUSES = ["placed", "reviewing", "packing", "delivering"] as const;

export const ORDER_STATUS_LABELS: Record<string, string> = {
  placed: "ثبت درخواست دارو",
  reviewing: "در حال تایید و بررسی داروخانه",
  packing: "تایید شد — در حال نسخه‌پیچی",
  delivering: "تحویل به پیک و ارسال",
  delivered: "تحویل شد — اتمام فرایند",
  cancelled: "لغو شد",
};

export const ORDER_STATUS_CLASSES: Record<string, string> = {
  placed: "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/30",
  reviewing: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30",
  packing: "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/30",
  delivering: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/30",
  delivered: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30",
  cancelled: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30",
};

/** ترتیب مراحل برای نوار پیشرفت بیمار (بدون لغو) */
export const ORDER_STAGES: { key: string; label: string }[] = [
  { key: "placed", label: "ثبت درخواست دارو" },
  { key: "reviewing", label: "تایید و بررسی داروخانه" },
  { key: "packing", label: "نسخه‌پیچی داروها" },
  { key: "delivering", label: "تحویل به پیک" },
  { key: "delivered", label: "تحویل به بیمار" },
];
