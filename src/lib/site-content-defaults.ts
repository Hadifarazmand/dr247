/**
 * رجیستری محتوای سایت (مورد ۱۱ب) — منبعِ یگانهٔ «مقادیر پیش‌فرض» متن‌های عمومی سایت.
 *
 * طراحی fail-open: اگر رکوردی در جدول SiteContent نباشد (یا کل جدول در دسترس نباشد)،
 * سایت دقیقاً با همین مقادیر ساخته می‌شود؛ یعنی صفحهٔ عمومی هیچ‌وقت به‌خاطر
 * خالی‌بودن دیتابیس یا خرابیِ /api/content نمی‌شکند.
 *
 * این فایل هیچ وابستگی سمت‌سرور ندارد — در کلاینت هم ایمپورت می‌شود
 * (پنل ادمین برای ساخت فرم و نمایش مقدار پیش‌فرض به‌عنوان placeholder).
 */

/** تعریف یک کلید محتوا: مقدار پیش‌فرض + نوع ادیتور + بخش + برچسب فارسی */
export interface SiteContentDef {
  key: string;
  value: string;
  kind: "text" | "textarea" | "toggle" | "link" | "icon";
  section: string;
  label: string;
}

/** بخش‌های پنل مدیریت — ترتیب نمایش کارت‌ها هم بر همین اساس است */
export const SITE_CONTENT_SECTIONS = [
  { key: "header", title: "سربرگ سایت (منوها و آیکون‌ها)" },
  { key: "home", title: "صفحهٔ اصلی — دسترسی سریع" },
  { key: "hero", title: "بالای صفحهٔ اصلی" },
  { key: "sections", title: "بخش‌های صفحهٔ اصلی" },
  { key: "footer", title: "پاورقی سایت" },
  { key: "services", title: "خدمات و راهنما" },
  { key: "contact", title: "اطلاعات تماس" },
  { key: "trust", title: "پیام‌های اعتمادساز" },
] as const;

export type SiteContentSectionKey = (typeof SITE_CONTENT_SECTIONS)[number]["key"];

/**
 * فهرست کامل کلیدهای محتوای سایت با مقادیر پیش‌فرض فارسی (سایت dr247.ir).
 * kind=text → ادیتور یک‌خطی | textarea → چندخطی | toggle → کلید روشن/خاموش | link → برچسب دکمه/لینک
 */
export const SITE_CONTENT_DEFAULTS: SiteContentDef[] = [
  /* ---------- سربرگ سایت ---------- */
  {
    key: "header.brandTitle",
    value: "دکتر ۲۴۷",
    kind: "text",
    section: "header",
    label: "نام برند در سربرگ و پاورقی",
  },
  {
    key: "header.brandTagline",
    value: "کلینیک هوشمند آنلاین",
    kind: "text",
    section: "header",
    label: "شعار کوتاه کنار نام برند",
  },
  {
    key: "header.ctaButton",
    value: "شروع پذیرش هوشمند",
    kind: "link",
    section: "header",
    label: "برچسب دکمهٔ اصلی سربرگ (به صفحهٔ ویزیت آنلاین می‌رود)",
  },
  {
    key: "header.showCta",
    value: "on",
    kind: "toggle",
    section: "header",
    label: "نمایش دکمهٔ اصلی در سربرگ",
  },
  {
    key: "header.consultTitle",
    value: "مشاوره با پزشک و متخصص",
    kind: "text",
    section: "header",
    label: "عنوان بلوک انتخاب تخصص در سربرگ",
  },
  {
    key: "header.consultDesc",
    value: "تخصص را انتخاب کن؛ پزشکان همان تخصص در صفحهٔ جداگانه نمایش داده می‌شوند",
    kind: "text",
    section: "header",
    label: "توضیح کوتاه بلوک انتخاب تخصص",
  },
  {
    key: "header.showConsult",
    value: "on",
    kind: "toggle",
    section: "header",
    label: "نمایش بلوک انتخاب تخصص در سربرگ",
  },
  {
    key: "header.servicesMenuLabel",
    value: "خدمات",
    kind: "text",
    section: "header",
    label: "برچسب منوی خدمات در سربرگ (زیرمنوی دسکتاپ)",
  },

  /* ---------- زیرمنوی خدمات سربرگ — عنوان/توضیح/آیکون هر آیتم ----------
     روشن‌خاموش هر خدمت در کارت جداگانهٔ «دروازهٔ خدمات» پنل ادمین مدیریت می‌شود */
  ...(
    [
      { view: "online-visit", title: "ویزیت آنلاین پزشک", desc: "انتخاب پزشک و شروع ویزیت از خانه", icon: "video" },
      { view: "symptom-guide", title: "راهنمای علائم", desc: "علائم بیماری‌های شایع را بشناس", icon: "clipboard" },
      { view: "lab", title: "تحلیل آزمایش با AI", desc: "۸ نوع تفسیر با هوش مصنوعی", icon: "flask" },
      { view: "bmi", title: "محاسبه BMI", desc: "شاخص توده بدنی با نمودار زنده", icon: "calculator" },
      { view: "breathing", title: "تمرین تنفس", desc: "آرام‌سازی تعاملی ۴-۷-۸", icon: "wind" },
      { view: "articles", title: "مجله سلامت", desc: "مقالات آموزشی مبتنی بر شواهد", icon: "book" },
      { view: "tips", title: "راهکارهای سلامت", desc: "عادت‌های کوچک، زندگی سالم‌تر", icon: "heartpulse" },
      { view: "home-services", title: "خدمات در منزل", desc: "خدمات پرستاری در منزل شما", icon: "house" },
      { view: "counseling", title: "روانکاوی و مشاوره", desc: "ثبت اطلاعات و تماس کارشناس با شما", icon: "brain" },
    ] as const
  ).flatMap((s) => [
    {
      key: `header.service.${s.view}.title`,
      value: s.title,
      kind: "text" as const,
      section: "header",
      label: `زیرمنوی «${s.title}» — عنوان`,
    },
    {
      key: `header.service.${s.view}.desc`,
      value: s.desc,
      kind: "text" as const,
      section: "header",
      label: `زیرمنوی «${s.title}» — توضیح کوتاه`,
    },
    {
      key: `header.service.${s.view}.icon`,
      value: s.icon,
      kind: "icon" as const,
      section: "header",
      label: `زیرمنوی «${s.title}» — آیکون`,
    },
  ]),

  /* ---------- دسترسی سریع صفحهٔ اصلی (دکتر و دارو) ---------- */
  {
    key: "home.quickTitle",
    value: "دسترسی سریع به دکتر و دارو",
    kind: "text",
    section: "home",
    label: "عنوان بخش دسترسی سریع در ابتدای صفحهٔ اصلی",
  },
  {
    key: "home.quickSubtitle",
    value: "همهٔ خدمات با یک کلیک — روی هر کارت بزنید و شروع کنید",
    kind: "text",
    section: "home",
    label: "زیرنویس بخش دسترسی سریع",
  },
  ...(
    [
      { key2: "online-visit", title: "ویزیت آنلاین", badge: "پرطرفدار" },
      { key2: "doctors", title: "پیش‌ویزیت حضوری", badge: "امروز" },
      { key2: "med-order", title: "دارو و داروخانه", badge: "آسان" },
      { key2: "lab", title: "تحلیل آزمایش", badge: "رایگان" },
      { key2: "counseling", title: "روانکاوی", badge: "محرمانه" },
    ] as const
  ).flatMap((c) => [
    {
      key: `home.quick.${c.key2}.title`,
      value: c.title,
      kind: "text" as const,
      section: "home",
      label: `کارت «${c.title}» — عنوان`,
    },
    {
      key: `home.quick.${c.key2}.badge`,
      value: c.badge,
      kind: "text" as const,
      section: "home",
      label: `کارت «${c.title}» — برچسب کوچک گوشهٔ کارت`,
    },
    {
      key: `home.quick.${c.key2}.show`,
      value: "on",
      kind: "toggle" as const,
      section: "home",
      label: `کارت «${c.title}» — نمایش در صفحهٔ اصلی`,
    },
  ]),

  /* ---------- بالای صفحهٔ اصلی (Hero) ---------- */
  {
    key: "hero.badge",
    value: "پذیرش آنلاین ۲۴ ساعته",
    kind: "text",
    section: "hero",
    label: "نشان کوچک بالای عنوان اصلی",
  },
  {
    key: "hero.title",
    value: "سلامت خودت را جدی بگیر",
    kind: "text",
    section: "hero",
    label: "عنوان اصلی بالای صفحه",
  },
  {
    key: "hero.subtitle",
    value:
      "بدون خروج از خانه، در هر ساعت از شبانه‌روز با پزشک متخصص گفتگو کن.\nویزیت آنلاین، تحلیل آزمایش و خرید دارو — همه در یک جا و در دسترسِ همیشه.",
    kind: "textarea",
    section: "hero",
    label: "متن معرفی دو خطی زیر عنوان اصلی",
  },
  {
    key: "hero.ctaPrimary",
    value: "شروع ویزیت آنلاین",
    kind: "text",
    section: "hero",
    label: "برچسب دکمهٔ اصلی بالای صفحه (ویزیت آنلاین)",
  },
  {
    key: "hero.ctaSecondary",
    value: "تحلیل آزمایش با AI",
    kind: "text",
    section: "hero",
    label: "برچسب دکمهٔ دوم بالای صفحه (تحلیل آزمایش)",
  },
  {
    key: "hero.showBadge",
    value: "on",
    kind: "toggle",
    section: "hero",
    label: "نمایش نشان بالای عنوان اصلی",
  },
  {
    key: "hero.showStats",
    value: "on",
    kind: "toggle",
    section: "hero",
    label: "نمایش آمار زندهٔ سایت در بالای صفحه",
  },
  {
    key: "hero.showCta",
    value: "on",
    kind: "toggle",
    section: "hero",
    label: "نمایش دکمه‌های اقدام در بالای صفحه",
  },

  /* ---------- بخش‌های صفحهٔ اصلی (کلیدهای نمایش) ---------- */
  {
    key: "sections.showOnlineVisit",
    value: "on",
    kind: "toggle",
    section: "sections",
    label: "نمایش بخش ویزیت آنلاین در صفحهٔ اصلی",
  },
  {
    key: "sections.showServices",
    value: "on",
    kind: "toggle",
    section: "sections",
    label: "نمایش شبکهٔ خدمات",
  },
  {
    key: "sections.showLabPreview",
    value: "on",
    kind: "toggle",
    section: "sections",
    label: "نمایش پیش‌نمایش تحلیل آزمایش",
  },
  {
    key: "sections.showDoctors",
    value: "on",
    kind: "toggle",
    section: "sections",
    label: "نمایش پزشکان درمانگاه",
  },
  {
    key: "sections.showFaq",
    value: "on",
    kind: "toggle",
    section: "sections",
    label: "نمایش پرسش‌های متداول",
  },
  {
    key: "sections.showArticles",
    value: "on",
    kind: "toggle",
    section: "sections",
    label: "نمایش مقالات سلامت",
  },
  {
    key: "sections.homeNote",
    value: "",
    kind: "textarea",
    section: "sections",
    label: "بنر اطلاع‌رسانی کوتاه زیر بالای صفحهٔ اصلی — خالی یعنی مخفی",
  },

  /* ---------- پاورقی سایت ---------- */
  {
    key: "footer.aboutTitle",
    value: "درباره دکتر ۲۴۷",
    kind: "text",
    section: "footer",
    label: "عنوان ستون معرفی در پاورقی",
  },
  {
    key: "footer.aboutText",
    value:
      "دکتر ۲۴۷ کلینیک هوشمند آنلاین است که خدمات پزشکی را بدون مراجعهٔ حضوری و در هر ساعت از شبانه‌روز در اختیار شما می‌گذارد.\nمأموریت ما دسترسی سریع، امن و سادهٔ همهٔ ایرانیان به پزشک متخصص است.",
    kind: "textarea",
    section: "footer",
    label: "متن معرفی دو جمله‌ای پاورقی",
  },
  {
    key: "footer.tagline",
    value: "سلامت شما، اولویت ماست",
    kind: "text",
    section: "footer",
    label: "شعار کوتاه پاورقی",
  },
  {
    key: "footer.contactTitle",
    value: "راه‌های ارتباطی",
    kind: "text",
    section: "footer",
    label: "عنوان ستون تماس در پاورقی",
  },
  {
    key: "footer.linksTitle",
    value: "دسترسی سریع",
    kind: "text",
    section: "footer",
    label: "عنوان ستون لینک‌ها در پاورقی",
  },
  {
    key: "footer.copyNote",
    value: "© دکتر ۲۴۷ — تمام حقوق محفوظ است.",
    kind: "text",
    section: "footer",
    label: "خط کپی‌رایت پایین پاورقی",
  },
  {
    key: "footer.showSupport",
    value: "on",
    kind: "toggle",
    section: "footer",
    label: "نمایش ابزار پشتیبانی در همهٔ صفحات",
  },
  {
    key: "footer.servicesTitle",
    value: "خدمات ما",
    kind: "text",
    section: "footer",
    label: "عنوان ستون خدمات ما در پاورقی",
  },
  {
    key: "footer.supportNote",
    value: "همه‌روزه از ساعت ۹ تا ۲۳",
    kind: "text",
    section: "footer",
    label: "متن «پاسخ‌گویی پشتیبانی» در ستون تماس پاورقی",
  },
  {
    key: "footer.makerCredit",
    value: "H.F",
    kind: "text",
    section: "footer",
    label: "نام سازنده در خط کپی‌رایت پایین پاورقی (کنار «ساخته‌شده با ❤️ توسط»)",
  },

  /* ---------- لینک‌های دسترسی سریع پاورقی — برچسب + نمایش ---------- */
  ...(
    [
      { view: "triage", label: "پذیرش هوشمند" },
      { view: "symptom-guide", label: "راهنمای علائم" },
      { view: "doctors", label: "پزشکان" },
      { view: "online-visit", label: "ویزیت آنلاین" },
      { view: "account", label: "حساب کاربری من" },
      { view: "track", label: "پیگیری پرونده" },
      { view: "feedback", label: "نظرسنجی" },
      { view: "about", label: "درباره ما" },
      { view: "partner", label: "همکاری با دکتر۲۴۷" },
    ] as const
  ).flatMap((l) => [
    {
      key: `footer.quick.${l.view}.label`,
      value: l.label,
      kind: "text" as const,
      section: "footer",
      label: `دسترسی سریع «${l.label}» — برچسب`,
    },
    {
      key: `footer.quick.${l.view}.show`,
      value: "on",
      kind: "toggle" as const,
      section: "footer",
      label: `دسترسی سریع «${l.label}» — نمایش`,
    },
  ]),

  /* ---------- لینک‌های ستون «خدمات ما» پاورقی ---------- */
  ...(
    [
      { view: "online-visit", label: "ویزیت آنلاین پزشک" },
      { view: "symptom-guide", label: "راهنمای علائم" },
      { view: "lab", label: "تحلیل آزمایش با AI" },
      { view: "bmi", label: "محاسبه BMI" },
      { view: "breathing", label: "تمرین تنفس" },
      { view: "articles", label: "مجله سلامت" },
      { view: "tips", label: "راهکارهای سلامت" },
      { view: "home-services", label: "خدمات در منزل" },
      { view: "counseling", label: "روانکاوی و مشاوره" },
    ] as const
  ).flatMap((l) => [
    {
      key: `footer.service.${l.view}.label`,
      value: l.label,
      kind: "text" as const,
      section: "footer",
      label: `خدمات ما «${l.label}» — برچسب`,
    },
  ]),

  /* ---------- خدمات و راهنما ---------- */
  {
    key: "services.title",
    value: "خدمات دکتر ۲۴۷",
    kind: "text",
    section: "services",
    label: "عنوان بخش خدمات در صفحهٔ اصلی",
  },
  {
    key: "services.onlineVisitTitle",
    value: "ویزیت آنلاین",
    kind: "text",
    section: "services",
    label: "عنوان کارت ویزیت آنلاین",
  },
  {
    key: "services.onlineVisitDesc",
    value: "گفتگوی تصویری یا متنی با پزشک، صدور نسخه و معرفینامه — بدون مراجعهٔ حضوری.",
    kind: "textarea",
    section: "services",
    label: "توضیح کارت ویزیت آنلاین",
  },
  {
    key: "services.labTitle",
    value: "تحلیل آزمایش با هوش مصنوعی",
    kind: "text",
    section: "services",
    label: "عنوان کارت تحلیل آزمایش",
  },
  {
    key: "services.labDesc",
    value: "نتیجهٔ آزمایش را بارگذاری کنید و در چند ثانیه تحلیل ساده و فارسی بگیرید.",
    kind: "textarea",
    section: "services",
    label: "توضیح کارت تحلیل آزمایش",
  },
  {
    key: "services.medOrderTitle",
    value: "خرید آنلاین دارو",
    kind: "text",
    section: "services",
    label: "عنوان کارت دارو",
  },
  {
    key: "services.medOrderDesc",
    value: "عکس نسخه را بفرستید و داروها را درب منزل تحویل بگیرید.",
    kind: "textarea",
    section: "services",
    label: "توضیح کارت دارو",
  },
  {
    key: "services.symptomGuideTitle",
    value: "راهنمای علائم",
    kind: "text",
    section: "services",
    label: "عنوان کارت راهنمای علائم",
  },
  {
    key: "services.symptomGuideDesc",
    value: "علامت‌ها را انتخاب کنید تا به تخصص و مسیر درمان مناسب هدایت شوید.",
    kind: "textarea",
    section: "services",
    label: "توضیح کارت راهنمای علائم",
  },
  {
    key: "services.nursingTitle",
    value: "پرستاری در منزل",
    kind: "text",
    section: "services",
    label: "عنوان کارت پرستاری",
  },
  {
    key: "services.counselingTitle",
    value: "مشاوره و روان‌شناسی",
    kind: "text",
    section: "services",
    label: "عنوان کارت مشاوره",
  },

  /* ---------- اطلاعات تماس ---------- */
  {
    key: "contact.phone",
    value: "۰۲۱-۹۱۰۰۲۴۷",
    kind: "text",
    section: "contact",
    label: "شمارهٔ تماس نمایشی",
  },
  {
    key: "contact.email",
    value: "info@dr247.ir",
    kind: "text",
    section: "contact",
    label: "ایمیل ارتباطی",
  },
  {
    key: "contact.telegram",
    value: "@dr247",
    kind: "text",
    section: "contact",
    label: "آیدی تلگرام",
  },
  {
    key: "contact.bale",
    value: "@dr247",
    kind: "text",
    section: "contact",
    label: "آیدی بله",
  },
  {
    key: "contact.instagram",
    value: "@dr247",
    kind: "text",
    section: "contact",
    label: "آیدی اینستاگرام",
  },
  {
    key: "contact.address",
    value: "تهران، ایران",
    kind: "textarea",
    section: "contact",
    label: "نشانی کلینیک",
  },
  {
    key: "contact.workingHours",
    value: "پاسخگویی ۲۴ ساعته، ۷ روز هفته",
    kind: "text",
    section: "contact",
    label: "ساعات پاسخگویی",
  },

  /* ---------- پیام‌های اعتمادساز ---------- */
  {
    key: "trust.privacyNote",
    value:
      "اطلاعات شما رمزنگاری‌شده و محرمانه نگه‌داری می‌شود؛ هیچ دادهٔ پزشکی بدون رضایت شما در اختیار شخص ثالث قرار نمی‌گیرد.",
    kind: "textarea",
    section: "trust",
    label: "پیام محرمانگی اطلاعات",
  },
  {
    key: "trust.disclaimer",
    value: "محتوای سایت جایگزین ویزیت پزشک نیست.",
    kind: "textarea",
    section: "trust",
    label: "سلب مسئولیت پزشکی",
  },
  {
    key: "trust.showPrivacyNote",
    value: "on",
    kind: "toggle",
    section: "trust",
    label: "نمایش پیام محرمانگی اطلاعات",
  },
  {
    key: "trust.showDisclaimer",
    value: "on",
    kind: "toggle",
    section: "trust",
    label: "نمایش سلب مسئولیت پزشکی",
  },
  /* ---------- تغییر ۱۱ کاربر: پیام راهنمای کد تخفیف — خودِ مدیر متنش را می‌نویسد ---------- */
  {
    key: "discount.codeMessage",
    value: "کد را کپی کن و هنگام ویزیت وارد کن",
    kind: "textarea",
    section: "trust",
    label: "پیام راهنمای استفاده از کد تخفیف (داخل بنر تخفیف سایت)",
  },
];

/** نقشهٔ کلید → تعریف (برای اعتبارسنجی API و placeholder در پنل ادمین) */
const DEF_BY_KEY: Map<string, SiteContentDef> = new Map(
  SITE_CONTENT_DEFAULTS.map((def) => [def.key, def])
);

/** یافتن تعریف یک کلید — اگر کلید در رجیستری تعریف نشده باشد undefined می‌دهد */
export function findSiteContentDef(key: string): SiteContentDef | undefined {
  return DEF_BY_KEY.get(key);
}

/** مقدار پیش‌فرض یک کلید (برای دکمهٔ «بازگشت به پیش‌فرض») */
export function defaultValueOf(key: string): string | undefined {
  return DEF_BY_KEY.get(key)?.value;
}
