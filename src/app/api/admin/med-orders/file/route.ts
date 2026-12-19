import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/**
 * GET /api/admin/med-orders/file?id=...&kind=prescription|receipt
 *  - kind=prescription (پیش‌فرض): فایل نسخه کاغذی سفارش مستقل
 *  - kind=receipt: عکس فیش کارت به کارت سفارش مستقل
 * فقط برای ادمین؛ بایت‌های فایل از دیتابیس (رمزنگاری‌شده) خوانده و رمزگشایی می‌شود.
 */
export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const id = req.nextUrl.searchParams.get("id")?.trim();
    const kind = req.nextUrl.searchParams.get("kind") === "receipt" ? "receipt" : "prescription";
    if (!id) {
      return NextResponse.json({ error: "شناسه سفارش الزامی است" }, { status: 400 });
    }
    const order = await db.medRequest.findUnique({
      where: { id },
      select: {
        prescriptionFileData: true,
        prescriptionFileMime: true,
        prescriptionFileName: true,
        receiptData: true,
        receiptMime: true,
        receiptName: true,
        receiptTracking: true,
      },
    });
    if (kind === "receipt") {
      if (!order?.receiptData) {
        return NextResponse.json({ error: "فیشی برای این سفارش ثبت نشده است" }, { status: 404 });
      }
      const bytes = Buffer.from(order.receiptData);
      return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
          "Content-Type": order.receiptMime || "application/octet-stream",
          "Content-Length": String(bytes.length),
          "Content-Disposition": `inline; filename="receipt-${id}"`,
          "Cache-Control": "no-store",
        },
      });
    }
    if (!order?.prescriptionFileData) {
      return NextResponse.json({ error: "فایلی برای این سفارش ثبت نشده است" }, { status: 404 });
    }
    const bytes = Buffer.from(order.prescriptionFileData);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": order.prescriptionFileMime || "application/octet-stream",
        "Content-Length": String(bytes.length),
        "Content-Disposition": `inline; filename="prescription"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/admin/med-orders/file error:", error);
    return NextResponse.json({ error: "خطا در دریافت فایل سفارش" }, { status: 500 });
  }
}
