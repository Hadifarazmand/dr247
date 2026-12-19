import type { MedRequest } from "@prisma/client";

/* ============================================================
   کتابخانه مشترک «سفارش مستقل دارو» — فلو جدید سفارش دارو بدون ویزیت
   روند پیگیری دقیقاً همان ۵ مرحله سفارش داروخانه (ORDER_STAGES) است.
   ============================================================ */

export interface MedItem {
  name: string;
  type: string;
  qty: number;
}

/** انواع دارو — لیست کشویی فرم سفارش دارو */
export const DRUG_TYPES = [
  "قرص",
  "قرص مکیدنی",
  "کپسول",
  "شربت",
  "آمپول",
  "قطره",
  "اسپری",
  "شیاف",
  "پماد",
  "کرم",
  "ژل",
  "پودر",
  "محلول",
  "لوسیون",
  "شامپو",
] as const;

/** گزینه‌های بیمه فرم «شخص دیگر» و مرحله بیمه */
export const INSURANCE_OPTIONS = [
  "تامین اجتماعی",
  "خدمات درمانی",
  "نیروهای مسلح",
  "بیمه خصوصی",
  "بدون بیمه",
] as const;

export interface MedRequestRecipient {
  name: string | null;
  nationalId: string | null;
  phone: string | null;
  gender: string | null;
  insurance: string | null;
}

/** خروجی استاندارد درخواست دارو برای کلاینت (بدون بایت‌های فایل) */
export interface MedRequestClient {
  id: string;
  code: string;
  kind: "direct";
  items: MedItem[];
  otcItems: MedItem[];
  deliveryAddress: string;
  phone: string;
  note: string | null;
  paymentMethod: string;
  paymentStatus: string;
  /* فیش کارت به کارت — مورد ۲ */
  receiptStatus?: string;
  receiptName?: string | null;
  receiptSize?: number | null;
  receiptTracking?: string | null;
  status: string;
  statusNote: string | null;
  createdAt: string;
  updatedAt: string;
  record: null;
  /* مخصوص سفارش مستقل */
  fullName: string;
  gender: string;
  age: number;
  recipientType: string;
  recipient: MedRequestRecipient | null;
  hasPrescription: boolean;
  prescriptionType: string | null;
  prescriptionCode: string | null;
  prescriptionFileName: string | null;
  insuranceName: string | null;
}

/** پارس امن اقلام JSON — [{name, type, qty}] */
function parseItems(raw: string): MedItem[] {
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((it) => it && typeof (it as MedItem).name === "string")
      .map((it) => ({
        name: String((it as MedItem).name).slice(0, 140),
        type: String((it as MedItem).type ?? "").slice(0, 40),
        qty: Math.min(99, Math.max(1, Number((it as MedItem).qty) || 1)),
      }));
  } catch {
    return [];
  }
}

export function serializeMedRequest(m: MedRequest): MedRequestClient {
  return {
    id: m.id,
    code: m.code,
    kind: "direct",
    items: parseItems(m.items),
    otcItems: [],
    deliveryAddress: m.address,
    phone: m.phone,
    note: m.notes,
    /* روش و وضعیت پرداخت — cash (کارتخوان در محل) یا card (کارت به کارت + فیش) */
    paymentMethod: m.paymentMethod ?? "cash",
    paymentStatus: m.paymentStatus ?? "unpaid",
    /* فیش کارت به کارت — متادیتا فقط؛ خود فایل از مسیر جداگانه دریافت می‌شود */
    receiptStatus: m.receiptStatus ?? "none",
    receiptName: m.receiptName ?? null,
    receiptSize: m.receiptSize ?? null,
    receiptTracking: m.receiptTracking ?? null,
    status: m.status,
    statusNote: m.statusNote,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
    record: null,
    fullName: m.fullName,
    gender: m.gender,
    age: m.age,
    recipientType: m.recipientType,
    recipient:
      m.recipientType === "other"
        ? {
            name: m.recipientName,
            nationalId: m.recipientNationalId,
            phone: m.recipientPhone,
            gender: m.recipientGender,
            insurance: m.recipientInsurance,
          }
        : null,
    hasPrescription: m.hasPrescription,
    prescriptionType: m.prescriptionType,
    prescriptionCode: m.prescriptionCode,
    prescriptionFileName: m.prescriptionFileName,
    insuranceName: m.insuranceName,
  };
}

/** کد یکتای سفارش مستقل دارو — PH-XXXXXX (مورد ۶: پسوند جدید PH) */
export async function generateMedRequestCode(
  exists: (code: string) => Promise<boolean>
): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const candidate = `PH-${suffix}`;
    if (!(await exists(candidate))) return candidate;
  }
  return `PH-${Date.now().toString(36).toUpperCase()}`;
}

/** برچسب فارسی نحوه سفارش — «این دارو چطور سفارش داده شده؟» */
export function medSourceLabel(m: {
  hasPrescription: boolean;
  prescriptionType: string | null;
}): string {
  if (!m.hasPrescription) return "فقط سفارش دارو — بدون نسخه";
  return m.prescriptionType === "electronic"
    ? "سفارش دارو با نسخه الکترونیک"
    : "سفارش دارو با نسخه کاغذی";
}

/** حداکثر حجم مجاز فایل نسخه کاغذی — ۸ مگابایت */
export const MAX_PRESCRIPTION_FILE_SIZE = 8 * 1024 * 1024;

const ALLOWED_FILE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
]);

export function isValidPrescriptionMime(mime: string): boolean {
  return ALLOWED_FILE_MIMES.has(mime);
}
