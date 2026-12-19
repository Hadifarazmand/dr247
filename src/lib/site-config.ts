/* ============================================================
   مورد ۲۲ — پیکربندی برند سایت (قابلیت فروش/تحویل به درمانگاه دیگر)
   هر نسخه مستقل سایت فقط با تغییر همین متغیرها در .env یک برند
   جدید می‌شود (نام، لوگوی متنی، شماره تماس، ایمیل، آدرس، بنیان‌گذار).
   پیش‌فرض‌ها برند Dr247 هستند.
   در .env نسخه جدید مثلاً:
     NEXT_PUBLIC_BRAND_NAME=درمانگاه آرام
     NEXT_PUBLIC_BRAND_LATIN=Aram247
     NEXT_PUBLIC_SUPPORT_PHONE=+985511234567
   ============================================================ */

export const SITE = {
  /** آدرس رسمی سایت — مبنای canonical/sitemap/OpenGraph (سئو) */
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://dr247.ir",
  /** نام فارسی برند — هدر، فوتر، لودر، متادیتا */
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "دکتر ۲۴۷",
  /** نام لاتین برند — کنار لوگو و اسناد */
  latin: process.env.NEXT_PUBLIC_BRAND_LATIN || "Dr247",
  /** شعار زیر لوگو در لودر */
  tagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE || "پزشکی که همیشه آنلاینه",
  /** توضیح متادیتای سایت */
  description:
    process.env.NEXT_PUBLIC_BRAND_DESCRIPTION ||
    "دکتر ۲۴۷ (Dr247)؛ قبل از مراجعه به پزشک، شرح‌حال شما را هوش مصنوعی با سؤال‌های حیاتی و دقیق می‌گیرد و پرونده آماده با کد یکتا تحویل پزشک می‌دهد.",
  /** تماس */
  phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE || "+989130372811",
  phoneFa: process.env.NEXT_PUBLIC_SUPPORT_PHONE_FA || "۰۹۱۳ ۰۳۷ ۲۸۱۱",
  email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "dr247@gmail.com",
  address: process.env.NEXT_PUBLIC_SUPPORT_ADDRESS || "استان اصفهان",
  /** بنیان‌گذار — در درباره ما و فوتر */
  founder: process.env.NEXT_PUBLIC_FOUNDER || "محمدهادی فرازمند",
  /** نام کوتاه سازنده — امضای فوتر */
  founderShort: process.env.NEXT_PUBLIC_FOUNDER_SHORT || "H.F",
} as const;
