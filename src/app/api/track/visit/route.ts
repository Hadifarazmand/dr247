import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/* ============================================================
   الزام ۱۰ — ثبت بازدید صفحات عمومی سایت (مسیر عمومی، بدون احراز هویت)
   فرانت هنگام هر تغییر صفحه این مسیر را با بدنهٔ { view, path } صدا می‌زند؛
   سرور «دستگاه» را از User-Agent تشخیص می‌دهد، «روز» را به وقت تهران
   محاسبه می‌کند و یک رکورد در جدول PageView ثبت می‌کند.
   دو محافظ دارد:
   ۱) صفحات پنل (ادمین/پزشک/حسابدار/روانشناس) اصلاً ثبت نمی‌شوند؛
   ۲) ضداسپم — همان دستگاه+صفحه در همان روز، حداکثر هر ۶۰ ثانیه یک‌بار ثبت می‌شود.
   نکتهٔ حیاتی: ردیابی هرگز نباید سایت را بشکند؛ پس کل منطق داخل try/catch است
   و هر خطایی به‌صورت بی‌صدا با پاسخ ۲۰۰ خالی برگردانده می‌شود.

   آپدیت «آمار دقیق‌تر» (خواست ۲ کاربر):
   - visitorId: شناسه ناشناس مرورگر (localStorage) — برای «بازدیدکننده یکتا» و «جدید/بازگشتی»
   - referrer : منبع ورود (direct/internal/نام دامنهٔ بیرونی مثل google.com)
   - hour     : ساعت شمسیِ تهرانِ لحظهٔ بازدید — برای نمودار ساعات پربازدید
   ============================================================ */

export const dynamic = "force-dynamic";

/* دید‌هایی که «پنل داخلی» هستند و نباید در آمار بازدید عمومی حساب شوند */
const BLOCKED_VIEWS = new Set([
  "admin",
  "doctor-dashboard",
  "accountant",
  "psych-dashboard",
  "doctors-admin",
]);

/* ---------- تشخیص دستگاه از روی User-Agent ----------
   ترتیب چک‌ها مهم است: User-Agent اندروید همیشه «Linux» هم دارد،
   پس Android باید قبل از Linux چک شود؛ «لینوکسِ خالص» (غیر‌اندروید)
   تنها در همان مرحلهٔ آخر تشخیص داده می‌شود. تبلت اندرویدی هم
   از گوشی جدا می‌شود تا آمار دقیق‌تر باشد. */
function detectDevice(ua: string): string {
  const isTabletUA = /Tablet|Pad(?=.*Android)|Nexus 7|Nexus 10|SM-T/i.test(ua);
  if (ua.includes("iPhone") || ua.includes("iPod")) return "iphone";
  if (ua.includes("iPad")) return "ipad";
  if (ua.includes("Android") && isTabletUA) return "ipad"; /* تبلت اندرویدی کنار تبلت‌ها */
  if (ua.includes("Android")) return "android";
  if (ua.includes("Windows")) return "windows";
  if (ua.includes("Mac OS X") || ua.includes("Macintosh")) return "mac";
  if (ua.includes("Linux")) return "linux"; // فقط لینوکسِ غیراندروید به اینجا می‌رسد
  return "other";
}

/* روز جاری تهران به شکل «yyyy-mm-dd» — قالب locale فارسیِ کانادا (en-CA)
   دقیقاً همین قالب yyyy-mm-dd را می‌دهد و با منطقهٔ زمانی Asia/Tehran هماهنگ است */
function tehranDayKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/* ساعت جاری تهران (۰ تا ۲۳) — برای نمودار ساعات پربازدید */
function tehranHour(): number {
  const h = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    hour12: false,
  }).format(new Date());
  return Math.max(0, Math.min(23, Number(h) || 0));
}

/* پاک‌سازی منبع ورود — فقط نام دامنه (بدون مسیر و پارامترها) نگه داشته می‌شود
   تا هم معنادار باشد و هم حریم خصوصی کاربر رعایت شود */
function cleanReferrer(raw: string): string {
  try {
    if (!raw || !raw.startsWith("http")) return "";
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "").slice(0, 60);
    return host || "";
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  try {
    /* ---------- بدنهٔ درخواست: view و path — هر دو حداکثر ۱۲۰ کاراکتر ----------
       اگر فیلدی نامعتبر/غایب باشد مقدار پیش‌فرض منطقی جایگزین می‌شود */
    const body = (await req.json().catch(() => ({}))) as {
      view?: unknown;
      path?: unknown;
      visitorId?: unknown;
      referrer?: unknown;
    };
    const view =
      typeof body.view === "string" && body.view.trim().length > 0
        ? body.view.trim().slice(0, 120)
        : "home";
    const path =
      typeof body.path === "string" && body.path.trim().length > 0
        ? body.path.trim().slice(0, 120)
        : "/";

    /* محافظ ۱ — بازدید صفحات پنل در آمار عمومی ثبت نمی‌شود */
    if (BLOCKED_VIEWS.has(view)) {
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    }

    /* شناسهٔ ناشناس بازدیدکننده — فقط الگوی معتبر پذیرفته می‌شود (حروف/رقم/خط تیره) */
    const visitorId =
      typeof body.visitorId === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(body.visitorId)
        ? body.visitorId
        : "";
    /* منبع ورود — فرانت «internal» را برای جابه‌جایی داخل سایت می‌فرستد؛
       هر چیز دیگر اگر آدرس بیرونی باشد فقط دامنهٔ آن ذخیره می‌شود */
    const referrer =
      typeof body.referrer === "string" && body.referrer.length > 0
        ? body.referrer === "internal"
          ? "internal"
          : cleanReferrer(body.referrer)
        : "";

    /* دستگاه، روز و ساعتِ تهران — همه سمت سرور محاسبه می‌شوند تا قابل دستکاری نباشند */
    const device = detectDevice(req.headers.get("user-agent") ?? "");
    const day = tehranDayKey();
    const hour = tehranHour();

    /* محافظ ۲ — ضداسپم: اگر همان دستگاه+صفحه در همین روز، در ۶۰ ثانیهٔ گذشته
       ثبت شده باشد (رفرش‌ها و جابه‌جایی‌های پشت‌سرهم)، رکورد جدید درج نمی‌شود */
    const recent = await db.pageView.count({
      where: {
        device,
        view,
        day,
        createdAt: { gt: new Date(Date.now() - 60_000) },
      },
    });

    if (recent === 0) {
      await db.pageView.create({ data: { view, path, device, day, visitorId, referrer, hour } });
    }

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    /* ردیابی هرگز نباید سایت را بشکند — هر خطایی بی‌صدا با ۲۰۰ پاسخ داده می‌شود */
    return NextResponse.json({}, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
