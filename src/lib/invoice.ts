/* ============================================================
   فاکتور دیجیتال خدمات — کاتالوگ خدمات، سهم بیمه، تخفیف و سریالایز
   (client-safe؛ محاسبات و PDF در invoice-server.ts و روت API)

   مورد ۳: نرخ ویزیت هر پزشک از پنل ادمین (Doctor.visitRate) خوانده می‌شود؛
           مبلغ این جدول فقط «تعرفه پیش‌فرض» وقتی پزشک نرخ ندارد است.
   مورد ۴: سرویس سفارش آنلاین دارو بدون تخفیف و با هزینه پایه ۱۰۰٬۰۰۰ تومان.
   مورد ۵: ویزیت آنلاین بدون لحاظ شدن بیمه (سهم بیمه = صفر)؛
           زیرساخت درگاه پرداخت برای توسعه آینده در payments.ts پیش‌بینی شده.
   ============================================================ */
import { toFaDigits } from "@/lib/types";

/* ---------- کاتالوگ خدمات قابل صدور فاکتور ----------
   مبلغ‌ها به تومان — insuranceShare سهم پوشش بیمه (۰ تا ۱) */
export interface InvoiceServiceKind {
  key: string;
  title: string;
  basePrice: number;
  /** سهم پوشش بیمه وقتی بیمار تیک «لحاظ شدن بیمه» می‌زند */
  insuranceShare: number;
  desc: string;
}

export const MED_SERVICE_BASE_PRICE = 100000;

export const INVOICE_SERVICES: Record<string, InvoiceServiceKind> = {
  visit_online: {
    key: "visit_online",
    title: "ویزیت آنلاین (پذیرش هوشمند + ویزیت پزشک)",
    basePrice: 180000,
    /* مورد ۵: ویزیت آنلاین — بیمه محاسبه نمی‌شود */
    insuranceShare: 0,
    desc: "پرونده ویزیت آنلاین که توسط پزشک کامل شده است (بدون پوشش بیمه)",
  },
  visit_clinic: {
    key: "visit_clinic",
    title: "ویزیت حضوری درمانگاه",
    basePrice: 120000,
    insuranceShare: 0.7,
    desc: "پذیرش حضوری که توسط پزشک درمانگاه کامل شده است",
  },
  med_order: {
    key: "med_order",
    title: "سرویس سفارش آنلاین دارو (تحویل درب منزل)",
    /* مورد ۴: هزینه پایه ثابت — بدون تخفیف و بدون بیمه */
    basePrice: MED_SERVICE_BASE_PRICE,
    insuranceShare: 0,
    desc: "سرویس بررسی، آماده‌سازی و تحویل سفارش داروخانه متصل به پرونده",
  },
  med_request: {
    key: "med_request",
    title: "سرویس سفارش دارو (درخواست مستقل)",
    basePrice: MED_SERVICE_BASE_PRICE,
    insuranceShare: 0,
    desc: "سرویس تحویل درخواست داروی مستقل با یا بدون نسخه",
  },
};

/** برچسب‌های خدمات برای پنل ادمین و انتخاب کد تخفیف */
export const DISCOUNT_SERVICE_OPTIONS: { key: string; label: string }[] = [
  { key: "all", label: "همه خدمات ویزیت" },
  { key: "visit_online", label: "ویزیت آنلاین" },
  { key: "visit_clinic", label: "ویزیت حضوری درمانگاه" },
];

/** لیبل‌های وضعیت فاکتور */
export const INVOICE_STATUS_META: Record<string, { label: string; className: string }> = {
  issued: {
    label: "صادرشده",
    className:
      "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
  },
  cancelled: {
    label: "لغوشده",
    className:
      "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  },
};

export function invoiceDocNumber(id: number): string {
  return `INV-${String(id).padStart(6, "0")}`;
}

/* ---------- آیتم‌ها و سریالایز ---------- */

export interface InvoiceItem {
  kind: string;
  refId: string;
  refCode: string;
  title: string;
  date: string;
  basePrice: number;
  insuranceApplied: boolean;
  insuranceDiscount: number;
  /* مورد ۶: تخفیف کد تخفیف */
  discountCode?: string;
  discountPercent?: number;
  discountAmount?: number;
  payable: number;
}

export interface SerializedInvoice {
  id: number;
  code: string;
  patientName: string;
  phone: string | null;
  nationalId: string | null;
  insurance: string | null;
  items: InvoiceItem[];
  totalBase: number;
  totalInsurance: number;
  totalDiscount: number;
  totalPayable: number;
  status: string;
  statusLabel: string;
  hasPdf: boolean;
  issuedAt: string;
}

function parseItems(raw: string): InvoiceItem[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as InvoiceItem[]) : [];
  } catch {
    return [];
  }
}

export function serializeInvoice(r: {
  id: number;
  code: string;
  patientName: string;
  phone?: string | null;
  nationalId?: string | null;
  insurance?: string | null;
  items: string;
  totalBase: number;
  totalInsurance: number;
  totalDiscount?: number;
  totalPayable: number;
  status: string;
  pdfSize?: number | null;
  issuedAt: Date;
}): SerializedInvoice {
  return {
    id: r.id,
    code: r.code || invoiceDocNumber(r.id),
    patientName: r.patientName,
    phone: r.phone ?? null,
    nationalId: r.nationalId ?? null,
    insurance: r.insurance ?? null,
    items: parseItems(r.items),
    totalBase: r.totalBase,
    totalInsurance: r.totalInsurance,
    totalDiscount: r.totalDiscount ?? 0,
    totalPayable: r.totalPayable,
    status: INVOICE_STATUS_META[r.status] ? r.status : "issued",
    statusLabel: INVOICE_STATUS_META[r.status]?.label ?? r.status,
    hasPdf: Boolean(r.pdfSize && r.pdfSize > 0),
    issuedAt: r.issuedAt.toISOString(),
  };
}

/* ---------- قالب‌بندی مبلغ ---------- */

/** 1234567 → «۱٬۲۳۴٬۵۶۷ تومان» */
export function faToman(n: number): string {
  const grouped = n.toLocaleString("en-US").replace(/,/g, "٬");
  return `${toFaDigits(grouped)} تومان`;
}
