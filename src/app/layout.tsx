import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { SITE } from "@/lib/site-config";

/* ============================================================
   سئو — متادیتای کامل ریشه سایت (مورد درخواست صاحب سایت)
   canonical + OpenGraph + Twitter + robots + manifest + JSON-LD
   ============================================================ */
const SITE_URL = SITE.url.replace(/\/$/, "");
const FULL_TITLE = `${SITE.name} | پذیرش هوشمند پزشکی با هوش مصنوعی`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: FULL_TITLE,
  description: SITE.description,
  keywords: [
    SITE.name, SITE.latin, "پذیرش هوشمند", "هوش مصنوعی پزشکی", "ویزیت آنلاین",
    "ویزیت آنلاین پزشک", "نوبت‌دهی آنلاین", "تحلیل آزمایش", "سفارش دارو آنلاین",
    "پرستاری در منزل", "خدمات درمانی در منزل", "پیش‌ویزیت", "dr247", "dr247.ir",
  ],
  applicationName: SITE.name,
  authors: [{ name: SITE.founder }],
  creator: SITE.founder,
  publisher: SITE.latin,
  category: "healthcare",
  alternates: {
    canonical: "/",
    languages: { "fa-IR": "/" },
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "/",
    siteName: SITE.name,
    title: FULL_TITLE,
    description: SITE.description,
  },
  twitter: {
    card: "summary",
    title: FULL_TITLE,
    description: SITE.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/dr247-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/dr247-icon-180.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
  formatDetection: { telephone: true },
};

export const viewport: Viewport = {
  themeColor: [
    /* مورد ۱۱: تم پیش‌فرض روشن است — رنگ نوار مرورگر هم روشن پیش‌فرض می‌شود */
    { media: "(prefers-color-scheme: light)", color: "#f5fbfa" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1519" },
  ],
};

/* ---------- دادهٔ ساخت‌یافته (JSON-LD) برای گوگل و نشنال ----------
 * MedicalBusiness + WebSite — نمایش بهتر نتایج جست‌وجو (rich results) */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "MedicalBusiness",
      "@id": `${SITE_URL}/#business`,
      name: SITE.name,
      alternateName: SITE.latin,
      description: SITE.description,
      url: SITE_URL,
      telephone: SITE.phone,
      email: SITE.email,
      address: {
        "@type": "PostalAddress",
        addressCountry: "IR",
        addressRegion: "اصفهان",
        addressLocality: SITE.address,
      },
      availableService: [
        { "@type": "MedicalProcedure", name: "پذیرش و پیش‌ویزیت هوشمند آنلاین" },
        { "@type": "MedicalProcedure", name: "ویزیت آنلاین پزشک" },
        { "@type": "MedicalProcedure", name: "تحلیل هوشمند برگه آزمایش" },
        { "@type": "MedicalProcedure", name: "سفارش دارو و تحویل در منزل" },
        { "@type": "MedicalProcedure", name: "پرستاری و خدمات درمانی در منزل" },
        { "@type": "MedicalProcedure", name: "روانکاوی، مشاوره و روانشناسی آنلاین" },
      ],
      medicalSpecialty: ["GeneralPractice", "Nursing", "Psychiatric"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE.name,
      alternateName: SITE.latin,
      inLanguage: "fa-IR",
      publisher: { "@id": `${SITE_URL}/#business` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      /* مورد ۲ کاربر: صفحه تا پایان لودینگ پنهان است؛ لودر با کلاس dr247-reveal
         سایت را با افکت آرام نمایان می‌کند (fail-safe در CSS هم هست) */
      className="dr247-boot"
    >
      <head>
        {/* پیش‌بارگذاری فونت اصلی برای سرعت بیشتر رندر متن */}
        <link rel="preload" href="/fonts/Vazirmatn-Regular.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/Vazirmatn-Bold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* دادهٔ ساخت‌یافته سئو */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body className="antialiased bg-background text-foreground min-h-screen flex flex-col">
        <ThemeProvider
          attribute="class"
          /* مورد ۱۱: تم پیش‌فرض سایت برای همه «روشن» است؛ بیمار خودش دستی از دکمه تم
             در هدر، تم را تاریک می‌کند. تم سیستم دیگر خودکار اعمال نمی‌شود. */
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange={false}
        >
          {children}
          <Toaster position="top-center" richColors closeButton dir="rtl" />
        </ThemeProvider>
      </body>
    </html>
  );
}
