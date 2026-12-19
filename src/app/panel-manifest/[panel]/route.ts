import { NextRequest, NextResponse } from "next/server";

/* ============================================================
   مانیفست اختصاصی هر پنل — خواست صاحب سایت (مورد ۱۳):
   وقتی لینک پنل (ادمین/پزشک/حسابدار/روانشناس) روی هوم‌اسکرین موبایل
   ذخیره می‌شود، برنامهٔ نصب‌شده باید «همان پنل» را باز کند، نه صفحهٔ
   اصلی سایت را. هر پنل مانیفست خودش را با start_url اختصاصی دارد؛
   کامپوننت PwaRegister به‌صورت خودکار لینک مانیفست صفحه را با ورود
   به هر پنل عوض می‌کند و رنگ نوار مرورگر هم رنگ همان پنل می‌شود.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const ICONS = [
  { src: "/dr247-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/dr247-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "/dr247-icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
  { src: "/dr247-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

const PANELS: Record<string, { name: string; short: string; start: string; color: string; desc: string }> = {
  admin: {
    name: "دکتر ۲۴۷ — پنل مدیریت",
    short: "پنل مدیریت",
    start: "/?view=admin",
    color: "#7c3aed",
    desc: "مدیریت درمانگاه‌ها، پزشکان، شیفت‌ها و سفارش‌های سامانه دکتر ۲۴۷",
  },
  doctor: {
    name: "دکتر ۲۴۷ — پنل پزشک",
    short: "پنل پزشک",
    start: "/?view=doctor",
    color: "#4f46e5",
    desc: "پروندهٔ بیماران، تماس صوتی/تصویری و شیفت پزشک در دکتر ۲۴۷",
  },
  accountant: {
    name: "دکتر ۲۴۷ — پنل حسابداری",
    short: "پنل حسابداری",
    start: "/?view=accountant",
    color: "#d97706",
    desc: "دفتر تراکنش‌ها و پروندهٔ مالی سامانه دکتر ۲۴۷",
  },
  psych: {
    name: "دکتر ۲۴۷ — پنل مشاور و روانشناس",
    short: "پنل مشاور",
    start: "/?view=psych",
    color: "#c026d3",
    desc: "مراجعین و گفت‌وگوی صوتی امن مشاوره در دکتر ۲۴۷",
  },
};

export async function GET(_req: NextRequest, { params }: { params: Promise<{ panel: string }> }) {
  const { panel } = await params;
  const conf = PANELS[panel];
  if (!conf) {
    return NextResponse.json({ error: "پنل یافت نشد" }, { status: 404 });
  }
  return NextResponse.json(
    {
      name: conf.name,
      short_name: conf.short,
      description: conf.desc,
      lang: "fa-IR",
      dir: "rtl",
      start_url: conf.start,
      scope: "/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#f5fbfa",
      theme_color: conf.color,
      icons: ICONS,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
