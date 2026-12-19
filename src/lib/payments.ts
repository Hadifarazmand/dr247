/* ============================================================
   مورد ۱۱ — زیرساخت درگاه پرداخت (آماده اتصال؛ فعلاً غیرفعال)
   معماری «نقطه اتصال واحد»: هر پرداخت سایت (فاکتور، ویزیت آنلاین،
   سفارش دارو) فقط از همین فایل عبور می‌کند. بعداً برای اتصال
   زرین‌پال / IDPay / زیبال فقط توابع این فایل پیاده‌سازی می‌شوند
   و هیچ روت یا UI دیگری تغییر نمی‌کند.
   ============================================================ */

export type PaymentPurpose = "invoice" | "online_visit" | "medicine_order";

export interface PaymentIntentInput {
  /** هدف پرداخت — فاکتور خدمات، ویزیت آنلاین یا سفارش دارو */
  purpose: PaymentPurpose;
  /** کد مرجع: INV-… (فاکتور) یا DR247-… (ویزیت) یا RX-/PH-… (دارو) */
  refCode: string;
  /** مبلغ به تومان */
  amountToman: number;
  /** شماره موبایل پرداخت‌کننده */
  phone: string;
  /** توضیح برای درگاه */
  description: string;
  /** آدرس برگشت از درگاه (callback) — فقط برای درگاه واقعی */
  callbackUrl?: string;
}

export interface PaymentIntentResult {
  /** pending | disabled */
  status: "pending" | "disabled" | "paid" | "failed";
  /** آدرس ریدایرکت به درگاه — در نسخه فعلی خالی */
  redirectUrl?: string;
  /** توکن/شناسه پرداخت در درگاه — نسخه فعلی خالی */
  authority?: string;
  /** پیام فارسی برای نمایش */
  message: string;
}

export interface PaymentVerifyInput {
  purpose: PaymentPurpose;
  refCode: string;
  /** شناسه‌ای که درگاه در callback برگردانده */
  authority: string;
  status: string;
}

export interface PaymentVerifyResult {
  status: "paid" | "failed" | "disabled" | "pending";
  message: string;
  refCode: string;
}

/* وضعیت اتصال درگاه — از env خوانده می‌شود */
export const PAYMENT_GATEWAY_ENABLED = process.env.PAYMENT_GATEWAY_ENABLED === "1";

/* مبلغ پیش‌فرض ویزیت آنلاین در نبود نرخ پزشک — مورد ۵: بدون بیمه، بی‌واسطه */
export const DEFAULT_ONLINE_VISIT_RATE = 150_000;

/** برچسب فارسی هدف پرداخت — برای پیام‌ها و رهگیری حسابدار */
export function paymentPurposeLabel(p: PaymentPurpose): string {
  if (p === "invoice") return "فاکتور خدمات";
  if (p === "online_visit") return "ویزیت آنلاین";
  return "سفارش دارو";
}

/**
 * نقطه اتصال درگاه — گام ۱: ایجاد درخواست پرداخت.
 * فعلاً با پیام شفاف «غیرفعال» پاسخ می‌دهد و هیچ ریدایرکتی رخ نمی‌دهد.
 * راهنمای اتصال آینده (بدون تغییر سایر فایل‌ها):
 *  1) این تابع را به درگاه وصل کنید و redirectUrl + authority برگردانید.
 *  2) verifyPayment را در callback درگاه صدا بزنید و وضعیت refCode را «paid» کنید.
 *  3) کلیدها فقط از env: PAYMENT_GATEWAY_MERCHANT_ID و …
 */
export async function createPaymentIntent(
  input: PaymentIntentInput
): Promise<PaymentIntentResult> {
  if (!PAYMENT_GATEWAY_ENABLED) {
    return {
      status: "disabled",
      /* مورد ۷: پیام فنی به بیمار نمایش داده نمی‌شود؛ پاسخ خنثی و بدون جزئیات تنظیمات */
      message: "پرداخت این خدمت فعلاً به‌صورت حضوری/در محل انجام می‌شود.",
    };
  }
  /* پیاده‌سازی درگاه در نسخه بعدی — نقطه تعویض واحد */
  void input;
  return { status: "pending", message: "اتصال درگاه در حال راه‌اندازی است." };
}

/**
 * نقطه اتصال درگاه — گام ۲: تایید پرداخت پس از برگشت از درگاه.
 */
export async function verifyPayment(
  input: PaymentVerifyInput
): Promise<PaymentVerifyResult> {
  if (!PAYMENT_GATEWAY_ENABLED) {
    return {
      status: "disabled",
      message: "پرداخت این خدمت فعلاً به‌صورت حضوری/در محل انجام می‌شود.",
      refCode: input.refCode,
    };
  }
  void input;
  return {
    status: "pending",
    message: "تایید پرداخت پس از اتصال درگاه فعال می‌شود.",
    refCode: input.refCode,
  };
}
