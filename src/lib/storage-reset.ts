/* ============================================================
   پاک‌سازی خودکار داده‌های قدیمی مرورگر (تغییر ۹ کاربر)
   ----------------------------------------------------------------
   مشکل: بعد از آپدیت سایت، داده‌های نسخهٔ قبلی (کلیدهای localStorage
   و کش سرویس‌ورکر) در مرورگر باقی می‌ماند؛ گاهی با شکلِ جدید داده‌ها
   ناسازگار است و یک صفحه روی یک دستگاه باز نمی‌شود (مثلاً روانکاوی
   روی ویندوز) در حالی که روی دستگاه دیگر درست است.

   راه‌حل: یک «نسخهٔ نگهداری داده» (STORAGE_VER). با هر آپدیتِ نیازمند
   پاک‌سازی، این نسخه بالا می‌رود؛ در اولین باز شدن سایت:
   • همهٔ کلیدهای dr247_* قدیمی حذف می‌شوند (به‌جز شناسهٔ ناشناس آمار)
   • کش‌های سرویس‌ورکرِ نسخه‌های قبلی حذف می‌شوند
   نتیجه: سایت همیشه با دادهٔ تازه بالا می‌آید و هیچ وابستگی به
   «داده‌های قبلی» باقی نمی‌ماند.
   ============================================================ */

/** نسخهٔ فعلی نگهداری داده — با هر پاک‌سازیِ لازم این را بالا ببر */
export const STORAGE_VER = "v3-2026-12-19";

/** کلیدهایی که نباید پاک شوند — شناسهٔ ناشناس آمار بازدید باید ادامه پیدا کند */
const KEEP_KEYS = new Set(["dr247_visitor_id", "dr247_storage_ver"]);

/** اجرای یک‌باره در اولین بارگذاری سایت در هر نسخهٔ جدید */
export function runStorageReset(): void {
  try {
    if (typeof window === "undefined") return;
    const cur = window.localStorage.getItem("dr247_storage_ver");
    const isFresh = cur === STORAGE_VER;
    if (!isFresh) {
      /* حذف کلیدهای قدیمی dr247_* (غیر از شناسهٔ آمار) */
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k) keys.push(k);
      }
      for (const k of keys) {
        if (k.startsWith("dr247_") && !KEEP_KEYS.has(k)) {
          window.localStorage.removeItem(k);
        }
      }
      window.localStorage.setItem("dr247_storage_ver", STORAGE_VER);
    }
    /* حذف کش‌های سرویس‌ورکر قدیمی — کش فعلی پسوند v3 دارد و می‌ماند */
    if ("caches" in window) {
      window.caches
        .keys()
        .then((ks) =>
          Promise.all(
            ks
              .filter((k) => !k.includes("v3") && k.startsWith("dr247"))
              .map((k) => window.caches.delete(k))
          )
        )
        .catch(() => {});
    }
    /* کوکی ترجمهٔ گوگلِ باقی‌مانده از نسخه‌های قبل هم پاک می‌شود — بخش ترجمه کلاً حذف شده */
    const host = window.location.hostname;
    document.cookie = "googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 UTC";
    document.cookie = "googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 UTC;domain=" + host;
    document.cookie = "googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 UTC;domain=." + host;
  } catch {
    /* پاک‌سازی هرگز نباید سایت را بشکند */
  }
}
