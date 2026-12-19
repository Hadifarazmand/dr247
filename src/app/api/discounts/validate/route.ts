import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { discountMatches, isDiscountableService } from "@/lib/discount";

/* ============================================================
   تغییر ۶ — بررسی زندهٔ کد تخفیف در صفحه پرداخت ویزیت
   POST /api/discounts/validate   body: { code, serviceKey }
   پاسخ: { valid: true, percent } | { valid: false, reason }
   - مصرف کد این‌جا انجام نمی‌شود؛ فقط اعتبارسنجی لحظه‌ای است.
   - مصرف واقعی هنگام صدور فاکتور با شرط اتمی سقف انجام می‌شود.
   ============================================================ */

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const serviceKey = typeof body.serviceKey === "string" ? body.serviceKey : "";

    if (!code) {
      return NextResponse.json({ valid: false, reason: "کد تخفیف را وارد کنید" }, { status: 200 });
    }
    if (!isDiscountableService(serviceKey)) {
      return NextResponse.json(
        { valid: false, reason: "این خدمت مشمول کد تخفیف نیست" },
        { status: 200 }
      );
    }

    const dc = await db.discountCode.findUnique({ where: { code } });
    if (!dc) {
      return NextResponse.json({ valid: false, reason: "کد تخفیفی با این نام پیدا نشد" }, { status: 200 });
    }
    const m = discountMatches(dc, serviceKey, new Date());
    if (!m.ok) {
      return NextResponse.json({ valid: false, reason: m.reason ?? "کد تخفیف قابل استفاده نیست" }, { status: 200 });
    }
    return NextResponse.json(
      { valid: true, percent: dc.percent },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("POST /api/discounts/validate error:", error);
    return NextResponse.json({ valid: false, reason: "خطا در بررسی کد؛ دوباره تلاش کنید" }, { status: 200 });
  }
}
