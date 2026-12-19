/* ============================================================
   فهرست رسمی خدمات سایت — دکتر۲۴۷
   خواست صاحب سایت: ادمین در پنل مدیریت هر خدمت را می‌تواند
   فعال/غیرفعال کند؛ خدمتِ غیرفعال در کل سایت (منو، کارت‌های
   دسترسی سریع، صفحات) با نشان «به‌زودی» دیده می‌شود تا مشخص
   باشد در حال بررسی و فعال‌سازی است.

   • key هر خدمت = کلید ویوی همان صفحه (مسیر ?view=...)
   • این فایل مشترک است: هم API سرور و هم رابط کاربری از آن
     استفاده می‌کنند تا هیچ‌وقت فهرست‌ها از هم جدا نیفتند.
   • خدمتِ بدون رکورد در دیتابیس = فعال (fail-open).
   ============================================================ */

export interface ServiceDef {
  /** شناسه یکتا — همان کلید ویو */
  key: string;
  /** نام فارسی خدمت برای پنل ادمین */
  label: string;
  /** توضیح یک‌خطی برای پنل ادمین */
  desc: string;
  /** گروه‌بندی در پنل ادمین */
  group: "بالینی" | "دارو و پرستاری" | "محتوای سلامت";
}

export const SERVICE_CATALOG: ServiceDef[] = [
  {
    key: "triage",
    label: "پذیرش هوشمند AI",
    desc: "شرح‌حال خودکار قبل از ویزیت و صدور کد پذیرش",
    group: "بالینی",
  },
  {
    key: "online-visit",
    label: "ویزیت آنلاین",
    desc: "گفتگوی تصویری/متنی با پزشکان ویزیت آنلاین + صفحه‌های تخصص",
    group: "بالینی",
  },
  {
    key: "doctors",
    label: "لیست پزشکان (نوبت حضوری)",
    desc: "پزشکان درمانگاه، شیفت‌ها و نوبت‌دهی حضوری",
    group: "بالینی",
  },
  {
    key: "lab",
    label: "تحلیل آزمایش با AI",
    desc: "بارگذاری عکس برگه و تفسیر خودکار با هوش مصنوعی z.ai",
    group: "بالینی",
  },
  {
    key: "med-order",
    label: "دارو و داروخانه",
    desc: "سفارش آنلاین دارو با تحویل در منزل",
    group: "دارو و پرستاری",
  },
  {
    key: "home-services",
    label: "خدمات در منزل",
    desc: "سرم، تزریق، پانسمان و نمونه‌گیری در خانه",
    group: "دارو و پرستاری",
  },
  {
    key: "nursing",
    label: "پرستاری در منزل",
    desc: "فرم درخواست خدمات پرستاری",
    group: "دارو و پرستاری",
  },
  {
    key: "counseling",
    label: "روانکاوی و مشاوره",
    desc: "گفتگوی محرمانه با کارشناس و پنل مشاور",
    group: "بالینی",
  },
  {
    key: "symptom-guide",
    label: "راهنمای علائم",
    desc: "شناخت علائم بیماری‌های شایع",
    group: "محتوای سلامت",
  },
  {
    key: "bmi",
    label: "محاسبه BMI",
    desc: "شاخص توده بدنی با نمودار زنده",
    group: "محتوای سلامت",
  },
  {
    key: "breathing",
    label: "تمرین تنفس",
    desc: "آرام‌سازی تعاملی ۴-۷-۸",
    group: "محتوای سلامت",
  },
  {
    key: "articles",
    label: "مجله سلامت",
    desc: "مقالات آموزشی مبتنی بر شواهد",
    group: "محتوای سلامت",
  },
  {
    key: "tips",
    label: "راهکارهای سلامت",
    desc: "عادت‌های کوچک برای زندگی سالم‌تر",
    group: "محتوای سلامت",
  },
  {
    key: "partner",
    label: "همکاری با ما",
    desc: "فرم درخواست همکاری پزشکان و مراکز درمانی",
    group: "محتوای سلامت",
  },
];

/* ویوهایی که زیرمجموعهٔ یک خدمت هستند — با خاموشی خدمت، آن‌ها هم «به‌زودی» می‌شوند */
export const SERVICE_VIEW_ALIASES: Record<string, string> = {
  /* صفحه‌های تخصص ویزیت آنلاین زیرمجموعهٔ خدمت ویزیت آنلاین‌اند */
  "specialty-doctors": "online-visit",
  /* پذیرش هوشمند با ورود از پزشک خاص هم زیرمجموعهٔ همان خدمت است */
};

/** کلید خدمتِ یک ویو — ویوهایی که خدمت نیستند undefined می‌دهند (همیشه آزاد) */
export function serviceKeyOfView(view: string): string | undefined {
  if (SERVICE_CATALOG.some((s) => s.key === view)) return view;
  return SERVICE_VIEW_ALIASES[view];
}

/** نقشهٔ کلید→وضعیت با پیش‌فرض فعال؛ ورودی: رکوردهای ServiceFlag */
export function serviceMapFromFlags(
  flags: { key: string; enabled: boolean }[]
): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const s of SERVICE_CATALOG) map[s.key] = true;
  for (const f of flags) {
    if (f.key in map) map[f.key] = f.enabled;
  }
  return map;
}
