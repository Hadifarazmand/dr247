import { NextResponse } from "next/server";
import { isAccountant } from "@/lib/auth";
import { db } from "@/lib/db";
import { INVOICE_SERVICES } from "@/lib/invoice";
import { addDaysKey } from "@/lib/jalali";

/* داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** کلید تاریخ تهران از یک لحظه — برای تجمیع روزانه */
const tehranKeyOf = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

/**
 * GET /api/accountant/ledger — دفتر کامل حسابداری سایت (مورد ۱۹/۱۸).
 * همه ریزحساب‌ها به‌صورت جدا و قابل پیگیری:
 *  - invoices: فاکتورهای رسمی خدمات (درآمد قطعی + سهم بیمه + تخفیف)
 *  - visits: ویزیت‌های انجام‌شده هر پزشک (حضوری/آنلاین) با نرخ
 *  - orders: سفارش‌های داروخانه و پیک (وضعیت پرداخت)
 *  - medRequests: سفارش‌های مستقل دارو (بدون ویزیت)
 *  - onlineSessions: نشست‌های تماس تصویری/صوتی
 *  - staff: پرونده مالی هر پرسنل/پزشک (جمع ویزیت و درآمد)
 * فقط-خواندنی: حسابدار چیزی را تغییر نمی‌دهد، فقط رصد و گزارش است.
 */
export async function GET() {
  if (!(await isAccountant())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }

  try {
    const [invoices, records, orders, medRequests, sessions, doctors] = await Promise.all([
      db.invoice.findMany({ orderBy: { issuedAt: "desc" }, take: 500 }),
      db.patientRecord.findMany({
        where: { status: { in: ["in_visit", "done"] } },
        orderBy: { createdAt: "desc" },
        take: 800,
        select: {
          id: true,
          code: true,
          status: true,
          source: true,
          createdAt: true,
          updatedAt: true,
          doctorId: true,
          doctor: { select: { id: true, name: true, specialty: true, visitRate: true } },
        },
      }),
      db.medicineOrder.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
        select: {
          id: true,
          code: true,
          status: true,
          paymentMethod: true,
          paymentStatus: true,
          createdAt: true,
          record: { select: { code: true } },
        },
      }),
      db.medRequest.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
        /* اصلاح باگ ۱۸: فیلد درست مدل «address» است نه deliveryAddress */
        select: {
          id: true,
          code: true,
          status: true,
          createdAt: true,
          address: true,
          fullName: true,
        },
      }),
      db.onlineVisitSession.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
        select: {
          id: true,
          code: true,
          mode: true,
          status: true,
          createdAt: true,
          doctorId: true,
          doctor: { select: { name: true } },
          record: { select: { code: true } },
        },
      }),
      db.doctor.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          specialty: true,
          username: true,
          visitRate: true,
          isOnline: true,
          isInPerson: true,
        },
      }),
    ]);

    /* ---------- خلاصه کل ---------- */
    const issuedInvoices = invoices.filter((i) => i.status === "issued");
    const totalRevenue = issuedInvoices.reduce((s, i) => s + i.totalPayable, 0);
    const totalDiscount = invoices.reduce((s, i) => s + i.totalDiscount, 0);
    const totalInsurance = invoices.reduce((s, i) => s + i.totalInsurance, 0);
    const totalBase = invoices.reduce((s, i) => s + i.totalBase, 0);

    /* ---------- مورد ۱۱-۶: تفکیک درآمد ثبت‌شده بر اساس زیرمجموعه‌های فاکتور ----------
       هر قلم فاکتور (ویزیت آنلاین/حضوری، سرویس دارو و…) با مبلغ و فرد مربوطه */
    const catAgg = new Map<string, { total: number; count: number }>();
    const incomeDetails: {
      category: string;
      person: string;
      code: string;
      title: string;
      amount: number;
      at: string;
    }[] = [];
    for (const inv of issuedInvoices) {
      let items: { kind?: string; title?: string; payable?: number }[] = [];
      try {
        const parsed = JSON.parse(inv.items) as unknown;
        if (Array.isArray(parsed)) items = parsed as typeof items;
      } catch {
        /* items رمزنگاری‌شده قبلاً در لایه db باز شده؛ فقط JSON نامعتبر را رد کن */
      }
      for (const it of items) {
        const key = String(it.kind ?? "other");
        const label = INVOICE_SERVICES[key]?.title ?? key;
        const agg = catAgg.get(key) ?? { total: 0, count: 0 };
        agg.total += Number(it.payable) || 0;
        agg.count += 1;
        catAgg.set(key, agg);
        incomeDetails.push({
          category: label,
          person: inv.patientName,
          code: inv.code,
          title: String(it.title ?? label).slice(0, 160),
          amount: Number(it.payable) || 0,
          at: inv.issuedAt.toISOString(),
        });
      }
    }
    const incomeBreakdown = [...catAgg.entries()].map(([key, v]) => ({
      key,
      title: INVOICE_SERVICES[key]?.title ?? key,
      total: v.total,
      count: v.count,
    }));

    /* ---------- مورد ۱۱-۱: درآمد ثبت‌شده روزانه (۳۰ روز اخیر، تاریخ تهران) ---------- */
    const dayMap = new Map<string, { revenue: number; invoiceCount: number }>();
    for (const inv of issuedInvoices) {
      const key = tehranKeyOf(inv.issuedAt);
      const agg = dayMap.get(key) ?? { revenue: 0, invoiceCount: 0 };
      agg.revenue += inv.totalPayable;
      agg.invoiceCount += 1;
      dayMap.set(key, agg);
    }
    const todayKey = tehranKeyOf(new Date());
    const dailyIncome: { dateKey: string; revenue: number; invoiceCount: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const key = addDaysKey(todayKey, -i);
      const agg = dayMap.get(key);
      dailyIncome.push({ dateKey: key, revenue: agg?.revenue ?? 0, invoiceCount: agg?.invoiceCount ?? 0 });
    }
    const todayRevenue = dayMap.get(todayKey)?.revenue ?? 0;
    const todayInvoiceCount = dayMap.get(todayKey)?.invoiceCount ?? 0;


    /* پارامترهای دارو و پیک */
    const paidOrders = orders.filter((o) => o.paymentStatus === "paid").length;
    const unpaidOrders = orders.length - paidOrders;
    const doneOrders = orders.filter((o) => o.status === "delivered").length;
    const activeOrders = orders.filter((o) => !["delivered", "cancelled"].includes(o.status)).length;

    /* ---------- ویزیت‌های هر پزشک (پرونده پرسنل) ---------- */
    const staff = doctors.map((d) => {
      const own = records.filter((r) => r.doctorId === d.id);
      const done = own.filter((r) => r.status === "done");
      const online = sessions.filter((s) => s.doctorId === d.id).length;
      /* درآمد ثبت‌شدهٔ ویزیت‌ها — نرخ پزشک × ویزیت‌های تمام‌شده */
      const rate = d.visitRate || 0;
      const revenue = done.length * rate;
      const last = done[0]?.createdAt ?? null;
      return {
        doctorId: d.id,
        name: d.name,
        specialty: d.specialty,
        username: d.username,
        visitRate: rate,
        isOnline: d.isOnline,
        isInPerson: d.isInPerson,
        doneVisits: done.length,
        activeVisits: own.length - done.length,
        onlineVisits: online,
        revenue,
        lastVisitAt: last ? last.toISOString() : null,
      };
    });

    const staffRevenue = staff.reduce((s, d) => s + d.revenue, 0);

    return NextResponse.json(
      {
        summary: {
          totalRevenue,
          totalDiscount,
          totalInsurance,
          totalBase,
          todayRevenue,
          todayInvoiceCount,
          staffRevenue,
          invoiceCount: invoices.length,
          doneVisits: records.filter((r) => r.status === "done").length,
          activeVisits: records.filter((r) => r.status === "in_visit").length,
          orderCount: orders.length + medRequests.length,
          onlineOrderCount: orders.length,
          directOrderCount: medRequests.length,
          doneOrders,
          activeOrders,
          paidOrders,
          unpaidOrders,
          onlineSessionCount: sessions.length,
          videoSessionCount: sessions.filter((s) => s.mode === "video").length,
          audioSessionCount: sessions.filter((s) => s.mode !== "video").length,
          staffCount: doctors.length,
        },
        incomeBreakdown,
        incomeDetails,
        dailyIncome,
        invoices: invoices.map((i) => ({
          code: i.code,
          patientName: i.patientName,
          totalBase: i.totalBase,
          totalInsurance: i.totalInsurance,
          totalDiscount: i.totalDiscount,
          totalPayable: i.totalPayable,
          status: i.status,
          issuedAt: i.issuedAt.toISOString(),
        })),
        visits: records.map((r) => ({
          code: r.code,
          status: r.status,
          source: r.source,
          createdAt: r.createdAt.toISOString(),
          /* مورد ۱۱-۲: زمان دقیق نهایی‌شدن ویزیت برای گزارش کارکرد روز */
          doneAt: r.updatedAt.toISOString(),
          doctorName: r.doctor?.name ?? null,
          doctorId: r.doctorId,
          visitRate: r.doctor?.visitRate ?? 0,
        })),
        orders: [
          ...orders.map((o) => ({
            code: o.code,
            kind: "visit" as const,
            status: o.status,
            paymentMethod: o.paymentMethod,
            paymentStatus: o.paymentStatus,
            recordCode: (o.record?.code ?? null) as string | null,
            createdAt: o.createdAt.toISOString(),
          })),
          ...medRequests.map((m) => ({
            code: m.code,
            kind: "direct" as const,
            status: m.status,
            paymentMethod: "cash",
            paymentStatus: "unpaid",
            recordCode: null as string | null,
            createdAt: m.createdAt.toISOString(),
          })),
        ],
        onlineSessions: sessions.map((s) => ({
          code: s.code,
          mode: s.mode,
          status: s.status,
          doctorId: s.doctorId,
          doctorName: s.doctor?.name ?? null,
          recordCode: s.record?.code ?? null,
          createdAt: s.createdAt.toISOString(),
        })),
        staff,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/accountant/ledger error:", error);
    return NextResponse.json({ error: "خطا در خواندن دفتر حسابداری" }, { status: 500 });
  }
}
