import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { serializeMedRequest } from "@/lib/med-order";
import { ORDER_STATUSES } from "@/lib/pharmacy";
import { createPatientNotification, type NotificationKind } from "@/lib/notifications";

/** برچسب فارسی هر مرحله برای اعلان زنگوله بیمار */
const STATUS_NOTIFY: Record<string, { kind: NotificationKind; title: string; body: string }> = {
  reviewing: {
    kind: "order_reviewing",
    title: "درخواست داروی شما در حال بررسی است",
    body: "درخواست سفارش داروی شما به داروخانه رسید و در حال بررسی است.",
  },
  packing: {
    kind: "order_packing",
    title: "درخواست تایید شد — در حال آماده‌سازی داروها",
    body: "داروخانه درخواست شما را تایید کرد و داروها در حال آماده‌سازی است.",
  },
  delivering: {
    kind: "order_delivering",
    title: "مرسوله دارو به پیک تحویل داده شد",
    body: "مرسوله داروی شما روی دست پیک است؛ در راه است!",
  },
  delivered: {
    kind: "order_delivered",
    title: "سفارش داروی شما تحویل شد",
    body: "داروهای شما به دستتان رسید؛ امیدواریم حالتان خوب باشد.",
  },
  cancelled: {
    kind: "order_cancelled",
    title: "درخواست سفارش دارو لغو شد",
    body: "درخواست داروی شما لغو شد؛ در صورت نیاز با پشتیبانی تماس بگیرید یا دوباره سفارش دهید.",
  },
};

/**
 * GET /api/admin/med-orders — فهرست همه «سفارش‌های مستقل دارو» برای پنل مدیریت
 */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const orders = await db.medRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ orders: orders.map(serializeMedRequest) });
  } catch (error) {
    console.error("GET /api/admin/med-orders error:", error);
    return NextResponse.json({ error: "خطا در دریافت سفارش‌ها" }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/med-orders — تغییر وضعیت سفارش مستقل دارو یا تایید پرداخت
 * body: { id, status?, statusNote?, paymentStatus? }
 *  - paymentStatus: "paid" → تایید فیش کارت به کارت؛ بیمار برخط مطلع می‌شود
 */
export async function PATCH(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const status = String(body.status ?? "").trim();
    const statusNote = String(body.statusNote ?? "").trim() || null;
    const paymentStatus = String(body.paymentStatus ?? "").trim();

    if (!id) {
      return NextResponse.json({ error: "شناسه سفارش الزامی است" }, { status: 400 });
    }
    if (status && !ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
      return NextResponse.json({ error: "وضعیت نامعتبر است" }, { status: 400 });
    }
    if (paymentStatus && paymentStatus !== "paid" && paymentStatus !== "unpaid") {
      return NextResponse.json({ error: "وضعیت پرداخت نامعتبر است" }, { status: 400 });
    }
    if (paymentStatus === "paid") {
      const order = await db.medRequest.findUnique({ where: { id }, select: { paymentMethod: true, receiptStatus: true } });
      if (!order) {
        return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
      }
      if (order.paymentMethod !== "card") {
        return NextResponse.json({ error: "روش پرداخت این سفارش کارت به کارت نیست" }, { status: 400 });
      }
      if (order.receiptStatus !== "uploaded") {
        return NextResponse.json({ error: "هنوز فیشی برای این سفارش ثبت نشده است" }, { status: 400 });
      }
    }

    const updated = await db.medRequest.update({
      where: { id },
      data: {
        ...(status ? { status } : {}),
        ...(statusNote ? { statusNote: statusNote.slice(0, 300) } : {}),
        ...(paymentStatus ? { paymentStatus } : {}),
      },
    });

    /* اعلان زنگوله بیمار برای هر تغییر وضعیت */
    if (status && STATUS_NOTIFY[status]) {
      const n = STATUS_NOTIFY[status];
      await createPatientNotification({
        patientId: updated.patientId,
        kind: n.kind,
        title: n.title,
        body: n.body,
      });
    }
    /* اعلان برخط تایید فیش سفارش دارو */
    if (paymentStatus === "paid") {
      await createPatientNotification({
        patientId: updated.patientId,
        kind: "order_paid",
        title: "پرداخت سفارش دارو شما تایید شد",
        body: "فیش واریز سفارش شما تایید شد؛ روند آماده‌سازی و ارسال ادامه پیدا می‌کند.",
      });
    }

    return NextResponse.json({ order: serializeMedRequest(updated) });
  } catch (error) {
    console.error("PATCH /api/admin/med-orders error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی سفارش" }, { status: 500 });
  }
}
