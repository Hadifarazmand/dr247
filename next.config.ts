import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* اجرای لوکال: خروجی استاندارد next start — بدون standalone/کلاود */
  reactStrictMode: false,
  /* توجه: Next.js فایل .env را همیشه داخل پوشه standalone کپی می‌کند؛ چون URL
     نسبی دیتابیس در آن محیط خراب می‌شود، resolver داخل src/lib/db.ts مسیر را
     همیشه مطلق می‌کند و به فایل واقعی پروژه می‌رسد */
  /* pdf-parse و pdfjs-dist باید در زمان اجرا مستقیماً از node_modules لود شوند؛
     باندل‌شدن داخل Turbopack باعث خطای worker فایل PDF می‌شود.
     qrcode هم باید خارج از باندل بماند (بافرهای بومی PNG)
     tesseract.js (OCR محلی تحلیل آزمایش) هم worker داخلی دارد و باید
     در زمان اجرا از node_modules لود شود — موتور رایگان بدون کلید.
     موتور PDF اسناد رسمی: WeasyPrint (پایون) — بدون کتابخانه pdfkit */
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "qrcode", "tesseract.js"],
  /* ===== خوانش OCR تحلیل آزمایش در خروجی standalone =====
     tesseract.js هنگام اجرا یک worker از node_modules راه می‌اندازد که فایل‌های
     خودش را با require داینامیک می‌خواند؛ ردیاب فایل Next این فایل‌ها را کامل
     کپی نمی‌کند و روی سرور با خطای «Cannot find module '..'» می‌شکند
     (علت واقعی «تحلیل آزمایش نمایش داده نمی‌شود»). با این تنظیم کل بستهٔ
     tesseract.js + هستهٔ wasm آن عیناً در خروجی standalone کپی می‌شود.
     برای اطمینان صددرصدی، update.sh هم بعد از بیلد همان پوشه‌ها را کپی می‌کند. */
  outputFileTracingIncludes: {
    "/api/lab/analyze": [
      "./node_modules/tesseract.js/**/*",
      "./node_modules/tesseract.js-core/**/*",
      "./node_modules/wasm-feature-detect/**/*",
      "./node_modules/node-fetch/**/*",
    ],
  },
  /* ===== ضدلگ / روان‌سازی ===== */
  compress: true,
  poweredByHeader: false,
  /* ایموجی/آیکون‌های lucide فقط موردِ استفاده باندل شوند */
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
    /* سرعت جابه‌جایی بین صفحه‌ها: پاسخ سرور برای مسیرهای داینامیک تا ۳۰ ثانیه
       در کش مرورگر می‌ماند — بازگشت به صفحه‌های قبلی فوری می‌شود. داده‌های زنده
       (لیست پزشکان، آمار، اعلان‌ها) خودشان با fetch تازه می‌آیند و تحت‌تأثیر نیستند */
    staleTimes: { dynamic: 30, static: 180 },
  },
  /* کش هدرها برای فایل‌های عمومی + هدرهای امنیتی (مورد ۶ب) */
  headers: async () => [
    {
      /* جلوگیری از کش‌شدن HTML صفحهٔ اصلی در مرورگر — اگر HTML قدیمی کش شود
         به فایل‌های JS نسخهٔ قبل ارجاع می‌دهد که دیگر روی سرور نیستند و
         روی موبایل خطای «Application error» می‌دهد */
      source: "/",
      headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
    },
    {
      /* سرعت: آیکون‌های سایت — یک هفته در مرورگر کش شوند (نسخه با نام فایل عوض می‌شود) */
      source: "/dr247-icon-32.png",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, immutable" }],
    },
    {
      source: "/dr247-icon-192.png",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, immutable" }],
    },
    {
      source: "/dr247-icon-512.png",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, immutable" }],
    },
    {
      source: "/dr247-icon-180.png",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, immutable" }],
    },
    {
      source: "/favicon.svg",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
    },
    {
      /* هدرهای امنیتی روی همه مسیرها — مقاوم‌سازی در برابر کلیک‌جک/اسنیف/تزریق */
      source: "/(.*)",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
        { key: "X-DNS-Prefetch-Control", value: "on" },
        {
          key: "Strict-Transport-Security",
          value: "max-age=15552000; includeSubDomains",
        },
      ],
    },
  ],
};

export default nextConfig;
