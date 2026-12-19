import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { serializeOrder, ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/pharmacy";
import { notifyRecord, type NotificationKind } from "@/lib/notifications";

/** برچسب فارسی هر مرحله برای اعلان بیمار */
const STATUS_NOTIFY: Record<string, { kind: NotificationKind; title: string; body: string }> = {
  reviewing: {
    kind: "order_reviewing",
    title: "داروخانه درخواست شما را بررسی می‌کند",
    body: "سفارش داروی شما به داروخانه رسید و در حال بررسی است.",
  },
  packing: {
    kind: "order_packing",
    title: "سفارش تایید شد — در حال نسخه‌پیچی",
    body: "داروخانه سفارش شما را تایید کرد و داروها در حال آماده‌سازی است.",
  },
  delivering: {
    kind: "order_delivering",
    title: "سفارش به پیک تحویل داده شد",
    body: "مرسوله داروی شما روی دست پیک است؛ در راه است!",
  },
  delivered: {
    kind: "order_delivered",
    title: "سفارش شما تحویل شد",
    body: "داروهای شما به دستتان رسید؛ امیدواریم حالتان خوب باشد.",
  },
  cancelled: {
    kind: "order_cancelled",
    title: "سفارش دارو لغو شد",
    body: "سفارش داروی شما لغو شد؛ در صورت نیاز با پشتیبانی تماس بگیرید یا دوباره سفارش دهید.",
  },
};

/**
 * GET /api/admin/pharmacy/orders — فهرست همه سفارش‌های دارو برای پنل مدیریت
 */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const orders = await db.medicineOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: { record: { select: { code: true, fullName: true } } },
      take: 200,
    });
    return NextResponse.json({ orders: orders.map(serializeOrder) });
  } catch (error) {
    console.error("GET /api/admin/pharmacy/orders error:", error);
    return NextResponse.json({ error: "خطا در دریافت سفارش‌ها" }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/pharmacy/orders — تغییر وضعیت سفارش/پرداخت
 * body: { id, status?, paymentStatus?, statusNote? }
 */
export async function PATCH(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const status = String(body.status ?? "").trim();
    const paymentStatus = String(body.paymentStatus ?? "").trim();
    const statusNote = String(body.statusNote ?? "").trim() || null;

    if (!id) {
      return NextResponse.json({ error: "شناسه سفارش الزامی است" }, { status: 400 });
    }
    if (status && !ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
      return NextResponse.json({ error: "وضعیت نامعتبر است" }, { status: 400 });
    }
    if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus as (typeof PAYMENT_STATUSES)[number])) {
      return NextResponse.json({ error: "وضعیت پرداخت نامعتبر است" }, { status: 400 });
    }

    const order = await db.medicineOrder.update({
      where: { id },
      data: {
        ...(status ? { status } : {}),
        ...(paymentStatus ? { paymentStatus } : {}),
        ...(statusNote ? { statusNote: statusNote.slice(0, 300) } : {}),
      },
      include: { record: { select: { code: true, fullName: true } } },
    });

    /* اعلان زنگوله بیمار برای هر تغییر وضعیت — مورد ۱۷ */
    if (status && STATUS_NOTIFY[status]) {
      const n = STATUS_NOTIFY[status];
      await notifyRecord(order.recordId, n.kind, n.title, n.body);
    } else if (paymentStatus === "paid") {
      await notifyRecord(order.recordId, "order_paid", "پرداخت سفارش ثبت شد", "پرداخت هزینه سفارش دارو توسط داروخانه ثبت شد.");
    }

    return NextResponse.json({ order: serializeOrder(order) });
  } catch (error) {
    console.error("PATCH /api/admin/pharmacy/orders error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی سفارش" }, { status: 500 });
  }
}
