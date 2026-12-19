import { NextRequest, NextResponse } from "next/server";

/* ============================================================
   پاسخ ۴۰۳ مناسب کانالِ درخواست
   ------------------------------------------------------------
   لینک‌های مستقیم سند (PDF معرفی‌نامه، فایل پیوست، فاکتور) با کلیک
   مرورگر باز می‌شوند و هدر X-Session-Token ندارند؛ اگر نشست (کوکی)
   نبود، قبلاً JSON خام در «صفحهٔ سیاه» نشان داده می‌شد.
   حالا: اگر درخواست یک ناوبری مرورگر است (Sec-Fetch-Mode: navigate)
   یک صفحهٔ HTML خوانا و برنددار نشان می‌دهیم که راهنمایی می‌کند؛
   اگر فراخوانی برنامه‌ای (fetch) است، مثل قبل JSON برمی‌گردد.
   ============================================================ */

function deniedPage(hint: string): string {
  const safeHint = hint
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>دسترسی به سند — دکتر ۲۴۷</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
         font-family: Vazirmatn, Tahoma, sans-serif; background:#f1f5f9; color:#1e293b; padding:16px; }
  .card { max-width:26rem; width:100%; background:#fff; border-radius:1.25rem; padding:2rem 1.75rem;
          box-shadow:0 18px 50px rgba(15,118,110,.14); text-align:center; border-top:5px solid #0d9488; }
  .icon { width:3.5rem; height:3.5rem; margin:0 auto 1rem; border-radius:1rem; background:#ecfdf5;
          display:flex; align-items:center; justify-content:center; font-size:1.6rem; }
  h1 { font-size:1.15rem; font-weight:800; margin:0 0 .6rem; color:#0f766e; }
  p { font-size:.92rem; line-height:2; margin:.35rem 0; color:#475569; }
  a.btn { display:inline-block; margin-top:1.1rem; background:linear-gradient(90deg,#0d9488,#10b981);
          color:#fff; text-decoration:none; font-weight:800; font-size:.9rem;
          padding:.65rem 1.5rem; border-radius:999px; }
  .small { font-size:.75rem; color:#94a3b8; margin-top:1rem; }
</style>
</head>
<body>
  <div class="card">
    <div class="icon">🔒</div>
    <h1>دسترسی به این سند ندارید</h1>
    <p>${safeHint}</p>
    <p>اگر این سند متعلق به شماست، اول از صفحهٔ اصلی وارد «حساب کاربری» خود شوید و سپس دوباره روی فایل بزنید.</p>
    <a class="btn" href="/">بازگشت به سایت و ورود به حساب</a>
    <p class="small">دکتر ۲۴۷ — سامانه نوبت‌دهی و ویزیت آنلاین</p>
  </div>
</body>
</html>`;
}

/** اگر درخواست ناوبری مرورگر بود صفحهٔ HTML می‌دهد، وگرنه JSON مثل قبل */
export function accessDeniedResponse(req: NextRequest, hint: string): NextResponse {
  const isNavigation = (req.headers.get("sec-fetch-mode") || "").toLowerCase() === "navigate";
  if (!isNavigation) {
    return NextResponse.json({ error: hint }, { status: 403 });
  }
  return new NextResponse(deniedPage(hint), {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
