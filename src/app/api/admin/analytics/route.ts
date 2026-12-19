import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import type {
  AnalyticsResponse,
  ByDayEntry,
  ByDeviceEntry,
  ByViewEntry,
  ByReferrerEntry,
  ByHourEntry,
  VisitorEntry,
} from "@/lib/analytics-types";

/* ============================================================
   الزام ۱۰ — آمار بازدید سایت (فقط ادمین)
   GET /api/admin/analytics?days=7[&date=yyyy-mm-dd]
   - days: طول بازه به روز (۱ تا ۹۰ — پیش‌فرض ۷)؛ از «امروزِ تهران» به عقب.
   - date: اگر داده شود (yyyy-mm-dd)، جزئیات همان روز هم در پاسخ می‌آید (dayDetail).
   همهٔ تجمیع‌ها با Prisma groupBy روی جدول PageView انجام می‌شود و
   «روز» همان کلید میلادی yyyy-mm-dd به وقت تهران است (مثل مسیر ثبت بازدید).
   پاسخ هرگز کش نمی‌شود (دادهٔ زنده).

   آپدیت «آمار دقیق‌تر» (خواست ۲ کاربر) — در کنار آمار قبلی:
   - uniqueVisitors : بازدیدکنندهٔ یکتا (شناسهٔ ناشناس مرورگر)
   - newVisitors / returningVisitors: اولین بازدید در این بازه یا قبلتر
   - avgPerDay     : میانگین بازدید روزانهٔ بازه
   - byReferrer    : منابع ورود (گوگل/اینستاگرام/direct/internal)
   - byHour        : توزیع ساعتی بازدید کل بازه (۰ تا ۲۳ به وقت تهران)
   - dayDetail     : + بازدیدکنندهٔ یکتا و نمودار ساعتی همان روز
   ============================================================ */

export const dynamic = "force-dynamic";
export const revalidate = 0;

/* قالب‌گر «yyyy-mm-dd» به وقت تهران — locale ان-CA دقیقاً همین قالب را می‌دهد */
const TEHRAN_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** امروزِ تهران به شکل «yyyy-mm-dd» */
function tehranTodayKey(): string {
  return TEHRAN_FMT.format(new Date());
}

/** از کلید «yyyy-mm-dd» به‌اندازهٔ n روز کم می‌کند و کلید جدید می‌دهد.
    محاسبه با UTC انجام می‌شود (ظهر UTC) تا هیچ‌وقت با جابه‌جایی ساعت/DST
    یک روز جابه‌جا نشود. */
function minusDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  dt.setUTCDate(dt.getUTCDate() - n);
  return dt.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  /* فقط ادمین — کوکی/هدر نشست ادمین بررسی می‌شود */
  if (!(await isAdmin())) return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  try {
    /* ---------- پارس و اعتبارسنجی پارامترهای کوئری ---------- */
    const sp = req.nextUrl.searchParams;
    const daysRaw = Number(sp.get("days"));
    /* طول بازه: عدد صحیح ۱ تا ۹۰؛ در غیر این صورت پیش‌فرض ۷ */
    const days =
      Number.isFinite(daysRaw) && daysRaw >= 1 && daysRaw <= 90 ? Math.floor(daysRaw) : 7;
    /* پارامتر اختیاری «date» برای جزئیات یک روز مشخص — فقط قالب استاندارد پذیرفته می‌شود */
    const dateParam = sp.get("date");
    const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : null;

    /* بازه: از «امروزِ تهران» به عقبِ (days - ۱) روز */
    const today = tehranTodayKey();
    const from = minusDays(today, days - 1);
    const rangeWhere = { day: { gte: from } };

    /* ---------- تجمیع‌های بازه (همه با یک Promise.all) ----------
       total      → شمارش کل رکوردهای بازه
       dayRows    → بازدید هر روز (مرتب صعودی)
       deviceRows → بازدید هر دستگاه
       viewRows   → بازدید هر صفحه (فهرست کامل؛ ۱۵ تای اول جواب می‌روند)
       visitorRows→ بازدیدکننده‌های یکتا (شناسهٔ غیرخالی) */
    const [total, dayRows, deviceRows, viewRows, visitorRows, referrerRows, hourRows] =
      await Promise.all([
        db.pageView.count({ where: rangeWhere }),
        db.pageView.groupBy({ by: ["day"], _count: { _all: true }, where: rangeWhere, orderBy: { day: "asc" } }),
        db.pageView.groupBy({ by: ["device"], _count: { _all: true }, where: rangeWhere }),
        db.pageView.groupBy({ by: ["view"], _count: { _all: true }, where: rangeWhere }),
        /* بازدیدکنندهٔ یکتا: شناسهٔ غیرخالی — رکوردهای قدیمی‌تر از این آپدیت شناسهٔ خالی دارند و شمرده نمی‌شوند */
        db.pageView.groupBy({ by: ["visitorId"], where: { ...rangeWhere, visitorId: { not: "" } } }),
        db.pageView.groupBy({ by: ["referrer"], _count: { _all: true }, where: { ...rangeWhere, referrer: { not: "" } } }),
        db.pageView.groupBy({ by: ["hour"], _count: { _all: true }, where: { ...rangeWhere, hour: { gte: 0 } } }),
      ]);

    /* سطرهای روز — همان ترتیب صعودی groupBy حفظ می‌شود */
    const byDay: ByDayEntry[] = dayRows.map((r) => ({ day: r.day, count: r._count._all }));

    /* دستگاه‌ها و صفحات — مرتب‌سازی نزولی بر اساس تعداد بازدید */
    const byDevice: ByDeviceEntry[] = deviceRows
      .map((r) => ({ device: r.device, count: r._count._all }))
      .sort((a, b) => b.count - a.count);
    const allViews: ByViewEntry[] = viewRows
      .map((r) => ({ view: r.view, count: r._count._all }))
      .sort((a, b) => b.count - a.count);
    const byView: ByViewEntry[] = allViews.slice(0, 15); // فقط ۱۵ صفحهٔ پر‌بازدید

    /* ---------- آمار بازدیدکننده یکتا + جدید/بازگشتی ----------
       uniqueVisitors = تعداد شناسه‌های متمایز در بازه؛
       برای تفکیک جدید/بازگشتی، «اولین روز دیدنِ» هر شناسه در کل تاریخ خوانده می‌شود؛
       اگر اولین دیدنِ شناسه داخل همین بازه باشد → جدید، وگرنه بازگشتی. */
    const uniqueVisitors = visitorRows.length;
    let newVisitors = 0;
    if (uniqueVisitors > 0) {
      const ids = visitorRows.map((r) => r.visitorId);
      /* _min day برای هر شناسه در کل تاریخ — چانک‌بندی برای جلوگیری از کوئری خیلی بزرگ */
      let firstRows: { visitorId: string; day: string }[] = [];
      for (let i = 0; i < ids.length; i += 400) {
        const chunk = ids.slice(i, i + 400);
        const rows = await db.pageView.groupBy({
          by: ["visitorId"],
          _min: { day: true },
          where: { visitorId: { in: chunk } },
        });
        firstRows = firstRows.concat(
          rows.map((r) => ({ visitorId: r.visitorId, day: r._min.day ?? "" }))
        );
      }
      newVisitors = firstRows.filter((r) => r.day >= from).length;
    }
    const returningVisitors = Math.max(0, uniqueVisitors - newVisitors);

    /* ---------- بازدیدکننده‌های تفکیک‌شده (تغییر ۲ کاربر) ----------
       هر شناسهٔ ناشناس مرورگر = یک دستگاه/گوشی. سطرِ هر دستگاه:
       تعداد بازدید، اولین/آخرین روز، دستگاه اصلی و صفحه‌های دیده‌شده.
       همهٔ رکوردهای بازه با ۴ فیلد سبک خوانده می‌شوند و در جاوااسکریپت
       تجمیع می‌شوند — حجم جدول بازدید سایت کوچک است و کوئری سبک است. */
    const rangeVisitorRows = await db.pageView.findMany({
      where: { ...rangeWhere, visitorId: { not: "" } },
      select: { visitorId: true, day: true, device: true, view: true },
      orderBy: { createdAt: "asc" },
    });
    const visitorMap = new Map<
      string,
      { visits: number; firstDay: string; lastDay: string; devices: Map<string, number>; views: Set<string> }
    >();
    for (const r of rangeVisitorRows) {
      let v = visitorMap.get(r.visitorId);
      if (!v) {
        v = { visits: 0, firstDay: r.day, lastDay: r.day, devices: new Map(), views: new Set() };
        visitorMap.set(r.visitorId, v);
      }
      v.visits += 1;
      if (r.day < v.firstDay) v.firstDay = r.day;
      if (r.day > v.lastDay) v.lastDay = r.day;
      v.devices.set(r.device, (v.devices.get(r.device) ?? 0) + 1);
      v.views.add(r.view);
    }
    /* دستگاه اصلی هر بازدیدکننده = پربسامدترین دستگاهش */
    const visitors: VisitorEntry[] = [...visitorMap.entries()]
      .map(([id, v]) => ({
        id: id.slice(-6).toUpperCase(),
        device: [...v.devices.entries()].sort((a, b) => b[1] - a[1])[0][0],
        visits: v.visits,
        firstDay: v.firstDay,
        lastDay: v.lastDay,
        views: [...v.views].slice(0, 6),
      }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 60); // حداکثر ۶۰ دستگاهِ پرسر و گرد در پاسخ — شناسهٔ کامل هرگز ارسال نمی‌شود
    /* «چند دستگاه/نفر» به تفکیک نوع دستگاه */
    const visitorDeviceCount = new Map<string, number>();
    for (const v of visitorMap.values()) {
      const d = [...v.devices.entries()].sort((a, b) => b[1] - a[1])[0][0];
      visitorDeviceCount.set(d, (visitorDeviceCount.get(d) ?? 0) + 1);
    }
    const visitorsByDevice: ByDeviceEntry[] = [...visitorDeviceCount.entries()]
      .map(([device, count]) => ({ device, count }))
      .sort((a, b) => b.count - a.count);

    /* منابع ورود — مرتب نزولی، حداکثر ۸ منبع */
    const byReferrer: ByReferrerEntry[] = referrerRows
      .map((r) => ({ referrer: r.referrer, count: r._count._all }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    /* توزیع ساعتی — ۲۴ خانهٔ کامل (ساعت‌های بدون بازدید = صفر) */
    const hourMap = new Map<number, number>(hourRows.map((r) => [r.hour, r._count._all] as [number, number]));
    const byHour: ByHourEntry[] = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      count: hourMap.get(h) ?? 0,
    }));

    /* ---------- جزئیات یک روز مشخص (اختیاری) ----------
       وقتی پارامتر date معتبر داده شده باشد، شکستِ همان روز بر اساس
       صفحه، دستگاه، ساعت و بازدیدکنندهٔ یکتا محاسبه می‌شود */
    let dayDetail: AnalyticsResponse["dayDetail"] = undefined;
    if (date) {
      const [dayTotal, dayViewRows, dayDeviceRows, dayVisitorRows, dayHourRows] = await Promise.all([
        db.pageView.count({ where: { day: date } }),
        db.pageView.groupBy({ by: ["view"], _count: { _all: true }, where: { day: date } }),
        db.pageView.groupBy({ by: ["device"], _count: { _all: true }, where: { day: date } }),
        db.pageView.groupBy({ by: ["visitorId"], where: { day: date, visitorId: { not: "" } } }),
        db.pageView.groupBy({ by: ["hour"], _count: { _all: true }, where: { day: date, hour: { gte: 0 } } }),
      ]);
      const dayHourMap = new Map<number, number>(
        dayHourRows.map((r) => [r.hour, r._count._all] as [number, number])
      );
      dayDetail = {
        date,
        total: dayTotal,
        uniqueVisitors: dayVisitorRows.length,
        byView: dayViewRows
          .map((r) => ({ view: r.view, count: r._count._all }))
          .sort((a, b) => b.count - a.count),
        byDevice: dayDeviceRows
          .map((r) => ({ device: r.device, count: r._count._all }))
          .sort((a, b) => b.count - a.count),
        byHour: Array.from({ length: 24 }, (_, h) => ({ hour: h, count: dayHourMap.get(h) ?? 0 })),
      };
    }

    /* ---------- شکل نهایی پاسخ ---------- */
    const payload: AnalyticsResponse = {
      range: { from, to: today, days },
      total,
      distinctViews: allViews.length, // تعداد صفحات متمایز بازدیدشده در بازه
      uniqueVisitors,
      newVisitors,
      returningVisitors,
      avgPerDay: Math.round((total / days) * 10) / 10,
      byDay,
      byDevice,
      byView,
      byReferrer,
      byHour,
      visitors,
      visitorsByDevice,
      ...(dayDetail ? { dayDetail } : {}),
    };

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("GET /api/admin/analytics error:", error);
    return NextResponse.json({ error: "خطا در خواندن آمار بازدید سایت" }, { status: 500 });
  }
}
