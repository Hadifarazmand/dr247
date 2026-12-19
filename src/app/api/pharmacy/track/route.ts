import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serializeOrder } from "@/lib/pharmacy";
import { serializeMedRequest } from "@/lib/med-order";
import { getPharmacyPayConfig } from "@/lib/visit-pay";

/**
 * GET /api/pharmacy/track?code=RX-XXXXXX یا PH-/MR-XXXXXX
 * مورد ۱۶ خواسته کاربر: پیگیری مستقل مرسوله دارو با «کد رهگیری سفارش».
 *  - RX-XXXXXX → سفارش داروخانه بر اساس ویزیت (MedicineOrder)
 *  - MR-XXXXXX → سفارش مستقل دارو بدون ویزیت (MedRequest — فلو جدید سفارش دارو)
 * بیمار بدون کد ویزیت هم می‌تواند فقط با کد RX/MR وارد‌شده در بخش
 * «پیگیری مرسوله دارو»، روند ۵ مرحله‌ای ارسال را ببیند.
 */
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code")?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "کد رهگیری مرسوله را وارد کنید" }, { status: 400 });
    }

    if (code.startsWith("PH-") || code.startsWith("MR-")) {
      const medRequest = await db.medRequest.findUnique({ where: { code } });
      if (!medRequest) {
        return NextResponse.json({ error: "سفارشی با این کد رهگیری پیدا نشد" }, { status: 404 });
      }
      /* کارت اختصاصی داروخانه — سفارش مستقل هم به حساب داروخانه واریز می‌شود */
      const pharmacyPay = await getPharmacyPayConfig();
      return NextResponse.json({
        order: serializeMedRequest(medRequest),
        visitCode: null,
        kind: "direct",
        pharmacyCard: pharmacyPay.cardNumber,
        pharmacyCardHolder: pharmacyPay.holderName,
      });
    }

    const order = await db.medicineOrder.findUnique({
      where: { code },
      include: { record: { select: { code: true, fullName: true } } },
    });
    if (!order) {
      return NextResponse.json({ error: "سفارشی با این کد رهگیری پیدا نشد" }, { status: 404 });
    }
    /* مورد ۲: شماره کارت اختصاصی داروخانه برای روش پرداخت «کارت به کارت» (رمزنگاری‌شده در سکون) */
    const pharmacyPay = await getPharmacyPayConfig();
    return NextResponse.json({
      order: serializeOrder(order),
      visitCode: order.record?.code ?? null,
      kind: "visit",
      pharmacyCard: pharmacyPay.cardNumber,
      pharmacyCardHolder: pharmacyPay.holderName,
    });
  } catch (error) {
    console.error("GET /api/pharmacy/track error:", error);
    return NextResponse.json({ error: "خطا در پیگیری مرسوله" }, { status: 500 });
  }
}
