/* ============================================================
   انواع مشترک «آمار بازدید سایت» (الزام ۱۰)
   بین مسیر API ادمین (/api/admin/analytics) و پنل ادمین
   (src/components/admin/analytics-panel.tsx) مشترک است تا شکل
   داده‌ها همیشه تایپ‌شده و یکسان بماند.
   «روز» در همهٔ این انواع، کلید میلادی «yyyy-mm-dd» به وقت تهران است.
   ============================================================ */

/* یک سطر آمار روزانه — day: کلید میلادی روز، count: تعداد بازدید */
export interface ByDayEntry {
  day: string;
  count: number;
}

/* یک سطر آمار دستگاه — device: کلید انگلیسی دستگاه (android/iphone/ipad/windows/mac/linux/other) */
export interface ByDeviceEntry {
  device: string;
  count: number;
}

/* یک سطر آمار صفحه — view: کلید صفحهٔ عمومی سایت (home/online-visit/lab/...) */
export interface ByViewEntry {
  view: string;
  count: number;
}

/* یک سطر آمار منبع ورود — referrer: دامنهٔ بیرونی یا direct/internal */
export interface ByReferrerEntry {
  referrer: string;
  count: number;
}

/* یک سطر توزیع ساعتی — hour: ساعت روز به وقت تهران (۰ تا ۲۳) */
export interface ByHourEntry {
  hour: number;
  count: number;
}

/* جزئیات یک روز مشخص — وقتی پارامتر «date» به API داده شود برگردانده می‌شود */
export interface AnalyticsDayDetail {
  date: string;
  total: number;
  uniqueVisitors: number; // بازدیدکنندهٔ یکتای همان روز
  byView: ByViewEntry[];
  byDevice: ByDeviceEntry[];
  byHour: ByHourEntry[]; // نمودار ساعتی همان روز
}

/* شکل کامل پاسخ GET /api/admin/analytics */
export interface AnalyticsResponse {
  range: {
    from: string; // اولین روز بازه «yyyy-mm-dd» (به وقت تهران)
    to: string; // آخرین روز بازه (امروزِ تهران) «yyyy-mm-dd»
    days: number; // طول بازه (۱ تا ۹۰ روز)
  };
  total: number; // کل بازدیدهای ثبت‌شده در بازه
  distinctViews: number; // تعداد صفحات «متمایز» بازدیدشده در بازه (برای کارت سوم پنل)
  uniqueVisitors: number; // بازدیدکنندهٔ یکتا (شناسهٔ ناشناس مرورگر)
  newVisitors: number; // بازدیدکننده‌ای که اولین بازدیدش در همین بازه بوده
  returningVisitors: number; // بازدیدکنندهٔ بازگشتی (سابقهٔ بازدید قبل از بازه)
  avgPerDay: number; // میانگین بازدید روزانهٔ بازه (یک رقم اعشار)
  byDay: ByDayEntry[]; // بازدید هر روزِ بازه (مرتب صعودی بر اساس روز)
  byDevice: ByDeviceEntry[]; // بازدید هر دستگاه (مرتب نزولی)
  byView: ByViewEntry[]; // ۱۵ صفحهٔ پر‌بازدید (مرتب نزولی)
  byReferrer: ByReferrerEntry[]; // منابع ورود (حداکثر ۸ — مرتب نزولی)
  byHour: ByHourEntry[]; // توزیع ساعتی کل بازه (۲۴ خانهٔ کامل)
  /* بازدیدکننده‌های تفکیک‌شده (تغییر ۲ کاربر): هر دستگاه/مرورگر یک سطر */
  visitors?: VisitorEntry[]; // سطرِ هر دستگاه بازدیدکننده (حداکثر ۶۰ — مرتب نزولی بر اساس بازدید)
  visitorsByDevice?: ByDeviceEntry[]; // «چند دستگاه/نفر» به تفکیک نوع دستگاه
  dayDetail?: AnalyticsDayDetail; // فقط وقتی پارامتر date ارسال شده باشد
}

/* ============================================================
   یک سطرِ «بازدیدکنندهٔ تفکیک‌شده» — هر شناسهٔ ناشناس مرورگر
   (هر گوشی/کامپیوتر) یک سطر است تا مشخص شود چند نفر (نه چند بار)
   وارد سایت شده‌اند و هر دستگاه چند بار و کِی دیده شده است.
   شناسهٔ کامل هرگز ارسال نمی‌شود؛ فقط ۶ کاراکتر آخر به‌عنوان برچسب کوتاه.
   ============================================================ */
export interface VisitorEntry {
  id: string; // برچسب کوتاه ناشناس (۶ کاراکتر آخر شناسه)
  device: string; // دستگاه اصلی این بازدیدکننده (پربسامدترین)
  visits: number; // تعداد بازدید صفحه‌های ثبت‌شدهٔ همین دستگاه در بازه
  firstDay: string; // اولین روز بازدید در بازه «yyyy-mm-dd»
  lastDay: string; // آخرین روز بازدید در بازه «yyyy-mm-dd»
  views: string[]; // صفحه‌های متمایزی که دیده است (حداکثر ۶)
}

/* بازه‌های انتخابی پنل ادمین (بر حسب روز) */
export type AnalyticsRange = 1 | 7 | 30 | 90;
