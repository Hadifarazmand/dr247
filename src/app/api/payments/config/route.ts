import { NextRequest, NextResponse } from "next/server";
import { getVisitPayConfig, getPharmacyPayConfig } from "@/lib/visit-pay";

/**
 * GET /api/payments/config?type=visit|pharmacy — شماره کارت + نام صاحب حساب
 * هر سرویس حساب بانکی اختصاصی خودش را دارد:
 *  - visit (پیش‌فرض): کارت دریافت حق ویزیت — حساب مدیریت سایت
 *  - pharmacy: کارت اختصاصی داروخانه — سفارش دارو (مستقل و بعد از ویزیت)
 * عمومی (بدون نشست) — همین اطلاعاتی است که باید در صفحه پرداخت به بیمار نمایش داده شود.
 */
export async function GET(req: NextRequest) {
  try {
    const type = req.nextUrl.searchParams.get("type") === "pharmacy" ? "pharmacy" : "visit";
    const cfg = type === "pharmacy" ? await getPharmacyPayConfig() : await getVisitPayConfig();
    return NextResponse.json(
      { cardNumber: cfg.cardNumber, holderName: cfg.holderName, type },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/payments/config error:", error);
    return NextResponse.json({ cardNumber: "", holderName: "", type: "visit" }, { status: 200 });
  }
}
