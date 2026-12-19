/* ============================================================
   پرداخت حق ویزیت بدون درگاه بانکی (کارت‌به‌کارت + رسید)
   - بیمار در گام نخست پذیرش هوشمند، عکس رسید + شماره رسید واریز را می‌فرستد
   - ادمین در پنل «تایید پرداخت‌ها» رسید را می‌بیند و تایید/رد می‌کند
   - تا تایید ادمین، پزشک نمی‌تواند ویزیت را شروع کند (گیت سرور)
   - شماره کارت و نام صاحب حساب از تنظیمات ادمین خوانده می‌شود
     و در حالت سکون با AES-256-GCM رمزنگاری می‌شوند
   ============================================================ */
import { db } from "@/lib/db";
import { encField, decField } from "@/lib/crypto-fields";
import { DEFAULT_ONLINE_VISIT_RATE } from "@/lib/payments";

/* ---------------- کلیدهای تنظیمات ---------------- */

/** شماره کارت دریافت حق ویزیت — حساب اختصاصی ویزیت‌ها (مدیریت سایت) */
export const SETTING_VISIT_CARD = "visit_card_number";
/** نام صاحب حساب کارت ویزیت */
export const SETTING_CARD_HOLDER = "visit_card_holder";
/** شماره کارت اختصاصی داروخانه — سفارش دارو (مستقل و بعد از ویزیت) به حساب جداگانه واریز می‌شود */
export const SETTING_PHARMACY_CARD = "pharmacy_card_number";
/** نام صاحب حساب کارت داروخانه */
export const SETTING_PHARMACY_HOLDER = "pharmacy_card_holder";
/** کلید خاموش/روشن الزام پرداخت — «0» یعنی گیت پرداخت غیرفعال */
export const SETTING_PAY_REQUIRED = "visit_payment_required";

/* ---------------- وضعیت‌ها ---------------- */

export const PAY_STATUS = {
  unpaid: "unpaid",
  submitted: "submitted",
  verified: "verified",
  rejected: "rejected",
} as const;

export type PayStatus = (typeof PAY_STATUS)[keyof typeof PAY_STATUS];

export function payStatusLabel(s: string): string {
  if (s === PAY_STATUS.verified) return "پرداخت تایید شد";
  if (s === PAY_STATUS.submitted) return "رسید در انتظار بررسی";
  if (s === PAY_STATUS.rejected) return "رسید رد شد";
  return "در انتظار پرداخت";
}

/* ---------------- تنظیمات کارت ---------------- */

async function readSetting(key: string): Promise<string | null> {
  const row = await db.setting.findUnique({ where: { key } });
  if (!row) return null;
  /* مقدارها ممکن است با encField رمز شده باشند — decField مقادیر خام را هم دست‌نخورده برمی‌گرداند */
  return decField(row.value);
}

async function writeSetting(key: string, value: string): Promise<void> {
  /* مقدارهای حساس (کارت و نام صاحب حساب) در حالت سکون رمزنگاری می‌شوند */
  await db.setting.upsert({
    where: { key },
    update: { value: encField(value) ?? "" },
    create: { key, value: encField(value) ?? "" },
  });
}

/** شماره کارت + نام صاحب حساب برای نمایش به بیمار در صفحه پرداخت ویزیت */
export async function getVisitPayConfig(): Promise<{ cardNumber: string; holderName: string }> {
  const card = (await readSetting(SETTING_VISIT_CARD)) ?? "";
  const holder = (await readSetting(SETTING_CARD_HOLDER)) ?? "";
  return { cardNumber: card.trim(), holderName: holder.trim() };
}

/**
 * شماره کارت + نام صاحب حساب اختصاصی داروخانه — سفارش دارو (مستقل و بعد از ویزیت)
 * کاملاً جدا از کارت ویزیت است؛ هر سرویس حساب بانکی مخصوص خودش را دارد.
 */
export async function getPharmacyPayConfig(): Promise<{ cardNumber: string; holderName: string }> {
  const card = (await readSetting(SETTING_PHARMACY_CARD)) ?? "";
  const holder = (await readSetting(SETTING_PHARMACY_HOLDER)) ?? "";
  return { cardNumber: card.trim(), holderName: holder.trim() };
}

/** ذخیره تنظیمات کارت ویزیت توسط ادمین — فقط مقادیر پرشده ذخیره می‌شوند */
export async function saveVisitPayConfig(cardNumber: string, holderName: string): Promise<void> {
  if (cardNumber.trim()) await writeSetting(SETTING_VISIT_CARD, cardNumber.trim().slice(0, 34));
  if (holderName.trim()) await writeSetting(SETTING_CARD_HOLDER, holderName.trim().slice(0, 80));
}

/** ذخیره تنظیمات کارت داروخانه توسط ادمین — جدا از کارت ویزیت */
export async function savePharmacyPayConfig(cardNumber: string, holderName: string): Promise<void> {
  if (cardNumber.trim()) await writeSetting(SETTING_PHARMACY_CARD, cardNumber.trim().slice(0, 34));
  if (holderName.trim()) await writeSetting(SETTING_PHARMACY_HOLDER, holderName.trim().slice(0, 80));
}

/** گیت پرداخت روشن است؟ — پیش‌فرض روشن؛ ادمین می‌تواند خاموش کند */
export async function visitPaymentRequired(): Promise<boolean> {
  const v = await readSetting(SETTING_PAY_REQUIRED);
  return v !== "0";
}

/* ---------------- مبلغ ویزیت ---------------- */

/** مبلغ ویزیت از نرخ پزشک؛ اگر نداشت تعرفه پیش‌فرض سامانه */
export async function resolveVisitAmount(doctorId: string | null | undefined): Promise<number> {
  if (doctorId) {
    const doc = await db.doctor.findUnique({ where: { id: doctorId }, select: { visitRate: true } });
    if (doc?.visitRate && doc.visitRate > 0) return doc.visitRate;
  }
  return DEFAULT_ONLINE_VISIT_RATE;
}

/* ---------------- اعتبارسنجی رسید ---------------- */

/** فرمت‌های مجاز عکس رسید + سقف حجم */
export const RECEIPT_MAX_BYTES = 8 * 1024 * 1024;
export const RECEIPT_ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];

/** شماره رسید واریز: فقط رقم، حداقل ۴ و حداکثر ۲۴ رقم (بعد از تبدیل ارقام فارسی) */
export function normalizeTracking(raw: string): string | null {
  const digits = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\D/g, "");
  if (digits.length < 4 || digits.length > 24) return null;
  return digits;
}
