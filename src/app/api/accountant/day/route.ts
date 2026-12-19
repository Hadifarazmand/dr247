import { NextRequest, NextResponse } from "next/server";
import { isAccountant } from "@/lib/auth";
import { db } from "@/lib/db";

/* داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/accountant/day?date=YYYY-MM-DD — مورد ۱۱-۱ و ۱۱-۲
 * گزارش کارکرد یک روز مشخص (کلید میلادی با مرز ساعت تهران) با ساعت دقیق هر رخداد:
 *  - invoices: فاکتورهای صادرشده آن روز (مبلغ پایه/بیمه/تخفیف/نهایی)
 *  - visits: ویزیت‌های تغییر وضعیت‌یافته آن روز (تمام‌شده/در جریان) با نرخ پزشک
 *  - orders: سفارش‌های داروخانه + سفارش مستقل آن روز
 *  - sessions: تماس‌های تصویری/صوتی آن روز
 * همه ساعت‌ها با ساعت رسمی ایران (Asia/Tehran) قید می‌شود.
 */

const TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** مرز UTC یک روز تهران — ایران بدون ساعت تابستانی و ثابت UTC+3:30 است */
function tehranDayRange(dateKey: string): { start: Date; end: Date } {
  const start = new Date(`${dateKey}T00:00:00+03:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

const HOUR_OF = (d: Date) => TIME_FMT.format(d);

export async function GET(req: NextRequest) {
  if (!(await isAccountant())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }

  const date = (req.nextUrl.searchParams.get("date") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "تاریخ نامعتبر است" }, { status: 400 });
  }

  try {
    const { start, end } = tehranDayRange(date);

    const [invoices, records, orders, medRequests, sessions] = await Promise.all([
      db.invoice.findMany({
        where: { issuedAt: { gte: start, lt: end } },
        orderBy: { issuedAt: "asc" },
        select: { code: true, patientName: true, totalBase: true, totalInsurance: true, totalDiscount: true, totalPayable: true, status: true, issuedAt: true },
      }),
      db.patientRecord.findMany({
        where: { updatedAt: { gte: start, lt: end }, status: { in: ["in_visit", "done"] } },
        orderBy: { updatedAt: "asc" },
        select: {
          code: true, status: true, source: true, createdAt: true, updatedAt: true,
          doctor: { select: { name: true, visitRate: true } },
        },
      }),
      db.medicineOrder.findMany({
        where: { createdAt: { gte: start, lt: end } },
        orderBy: { createdAt: "asc" },
        select: { code: true, status: true, paymentMethod: true, paymentStatus: true, createdAt: true, record: { select: { code: true } } },
      }),
      db.medRequest.findMany({
        where: { createdAt: { gte: start, lt: end } },
        orderBy: { createdAt: "asc" },
        select: { code: true, fullName: true, status: true, createdAt: true },
      }),
      db.onlineVisitSession.findMany({
        where: { createdAt: { gte: start, lt: end } },
        orderBy: { createdAt: "asc" },
        select: { code: true, mode: true, status: true, createdAt: true, doctor: { select: { name: true } }, record: { select: { code: true } } },
      }),
    ]);

    const issued = invoices.filter((i) => i.status === "issued");
    const dayIncome = issued.reduce((s, i) => s + i.totalPayable, 0);
    const dayInsurance = issued.reduce((s, i) => s + i.totalInsurance, 0);
    const dayDiscount = issued.reduce((s, i) => s + i.totalDiscount, 0);
    const doneVisits = records.filter((r) => r.status === "done");
    const doneVisitsRevenue = doneVisits.reduce((s, r) => s + (r.doctor?.visitRate ?? 0), 0);

    return NextResponse.json(
      {
        date,
        totals: {
          income: dayIncome,
          insurance: dayInsurance,
          discount: dayDiscount,
          invoiceCount: issued.length,
          visitsDone: doneVisits.length,
          visitsRevenue: doneVisitsRevenue,
          activeVisits: records.length - doneVisits.length,
          orderCount: orders.length + medRequests.length,
          sessionCount: sessions.length,
        },
        invoices: invoices.map((i) => ({
          code: i.code,
          patientName: i.patientName,
          totalBase: i.totalBase,
          totalInsurance: i.totalInsurance,
          totalDiscount: i.totalDiscount,
          totalPayable: i.totalPayable,
          status: i.status,
          at: i.issuedAt.toISOString(),
          hour: HOUR_OF(i.issuedAt),
        })),
        visits: records.map((r) => ({
          code: r.code,
          status: r.status,
          source: r.source,
          doctorName: r.doctor?.name ?? null,
          visitRate: r.doctor?.visitRate ?? 0,
          at: r.updatedAt.toISOString(),
          hour: HOUR_OF(r.updatedAt),
        })),
        orders: [
          ...orders.map((o) => ({
            code: o.code,
            kind: "visit" as const,
            patientName: (o.record?.code ?? null) as string | null,
            status: o.status,
            paymentStatus: o.paymentStatus,
            at: o.createdAt.toISOString(),
            hour: HOUR_OF(o.createdAt),
          })),
          ...medRequests.map((m) => ({
            code: m.code,
            kind: "direct" as const,
            patientName: m.fullName,
            status: m.status,
            paymentStatus: "unpaid",
            at: m.createdAt.toISOString(),
            hour: HOUR_OF(m.createdAt),
          })),
        ],
        sessions: sessions.map((s) => ({
          code: s.code,
          mode: s.mode,
          status: s.status,
          doctorName: s.doctor?.name ?? null,
          recordCode: s.record?.code ?? null,
          at: s.createdAt.toISOString(),
          hour: HOUR_OF(s.createdAt),
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/accountant/day error:", error);
    return NextResponse.json({ error: "خطا در گزارش روز" }, { status: 500 });
  }
}
