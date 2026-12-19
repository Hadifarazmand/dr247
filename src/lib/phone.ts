/** Normalize Iranian mobile numbers: ۰۹... / +989... / 9... → 09xxxxxxxxx */
export function normalizePhone(raw: string): string | null {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  let s = String(raw)
    .replace(/[۰-۹]/g, (d) => String(fa.indexOf(d)))
    .replace(/[^\d+]/g, "");
  if (s.startsWith("+98")) s = "0" + s.slice(3);
  else if (s.startsWith("98") && s.length === 12) s = "0" + s.slice(2);
  else if (s.startsWith("9") && s.length === 10) s = "0" + s;
  if (/^09\d{9}$/.test(s)) return s;
  return null;
}

/**
 * ورودی فیلد شماره موبایل را به «حداکثر ۱۱ رقم عددی» محدود می‌کند.
 * ارقام فارسی به لاتین تبدیل و هر کاراکتر غیرعددی حذف می‌شود؛
 * بیمار هر چه بزند فقط ۱۱ رقم اول می‌ماند (مورد ۱۳ خواسته کاربر).
 */
export function sanitizePhoneInput(raw: string): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  const digits = String(raw)
    .replace(/[۰-۹]/g, (d) => String(fa.indexOf(d)))
    .replace(/\D/g, "");
  return digits.slice(0, 11);
}

/** آیا شماره دقیقاً ۱۱ رقم و با ۰۹ شروع شده است؟ */
export function isValidMobile(raw: string): boolean {
  return /^09\d{9}$/.test(String(raw).trim());
}
