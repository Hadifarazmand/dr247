import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/**
 * GET /api/admin/pharmacy/receipt?id=... — مورد ۲
 * مشاهده فایل فیش کارت به کارتِ سفارش دارو در پنل مدیریت (فقط ادمین).
 */
export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "شناسه سفارش الزامی است" }, { status: 400 });
    }
    const order = await db.medicineOrder.findUnique({
      where: { id },
      select: { receiptName: true, receiptMime: true, receiptData: true },
    });
    if (!order?.receiptData) {
      return NextResponse.json({ error: "فیشی برای این سفارش ثبت نشده است" }, { status: 404 });
    }
    return new NextResponse(Buffer.from(order.receiptData), {
      headers: {
        "Content-Type": order.receiptMime || "application/octet-stream",
        "Content-Disposition": `inline; filename="${encodeURIComponent(order.receiptName || "receipt")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/admin/pharmacy/receipt error:", error);
    return NextResponse.json({ error: "خطا در دریافت فیش" }, { status: 500 });
  }
}
