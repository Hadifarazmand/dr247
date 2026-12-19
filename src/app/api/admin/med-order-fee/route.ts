import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { resolveMedOrderFee, saveMedOrderFee } from "@/lib/invoice-server";

/* ============================================================
   تغییر ۵ — تعرفهٔ سرویس سفارش دارو (پنل ادمین)
   GET  /api/admin/med-order-fee  → { fee }
   PUT  /api/admin/med-order-fee  body: { fee } → { fee }
   ============================================================ */

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const fee = await resolveMedOrderFee();
    return NextResponse.json({ fee }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/admin/med-order-fee error:", error);
    return NextResponse.json({ error: "خطا در دریافت تعرفه" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const fee = Math.round(Number(body.fee));
    if (!Number.isFinite(fee) || fee < 0) {
      return NextResponse.json({ error: "تعرفه نامعتبر است — عددی نامنفی وارد کنید" }, { status: 400 });
    }
    await saveMedOrderFee(fee);
    return NextResponse.json({ fee }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("PUT /api/admin/med-order-fee error:", error);
    return NextResponse.json({ error: "خطا در ذخیره تعرفه" }, { status: 500 });
  }
}
