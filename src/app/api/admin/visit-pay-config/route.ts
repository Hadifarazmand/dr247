import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getVisitPayConfig, saveVisitPayConfig, getPharmacyPayConfig, savePharmacyPayConfig } from "@/lib/visit-pay";

/**
 * GET /api/admin/visit-pay-config?type=visit|pharmacy — خواندن شماره کارت + نام صاحب حساب
 * PUT /api/admin/visit-pay-config?type=visit|pharmacy — ثبت توسط ادمین (رمزنگاری AES-256-GCM در حالت سکون)
 * هر سرویس حساب بانکی اختصاصی خودش را دارد:
 *  - visit: کارت دریافت حق ویزیت (حساب مدیریت سایت)
 *  - pharmacy: کارت اختصاصی داروخانه برای سفارش دارو (مستقل و بعد از ویزیت)
 * این همان بخشی است که در صفحه پرداخت بیمار نمایش داده می‌شود.
 */
export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const type = req.nextUrl.searchParams.get("type") === "pharmacy" ? "pharmacy" : "visit";
    const cfg = type === "pharmacy" ? await getPharmacyPayConfig() : await getVisitPayConfig();
    return NextResponse.json({ cardNumber: cfg.cardNumber, holderName: cfg.holderName, type });
  } catch (error) {
    console.error("GET /api/admin/visit-pay-config error:", error);
    return NextResponse.json({ error: "خطا در دریافت تنظیمات پرداخت" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const type = req.nextUrl.searchParams.get("type") === "pharmacy" ? "pharmacy" : "visit";
    const body = await req.json().catch(() => ({}));
    const cardNumber = String(body.cardNumber ?? "").trim().slice(0, 34);
    const holderName = String(body.holderName ?? "").trim().slice(0, 80);
    if (cardNumber && !/^[\d\-\s]{8,34}$/.test(cardNumber)) {
      return NextResponse.json({ error: "شماره کارت معتبر نیست (فقط رقم و خط تیره)" }, { status: 400 });
    }
    if (type === "pharmacy") {
      await savePharmacyPayConfig(cardNumber, holderName);
    } else {
      await saveVisitPayConfig(cardNumber, holderName);
    }
    return NextResponse.json({ ok: true, cardNumber, holderName, type });
  } catch (error) {
    console.error("PUT /api/admin/visit-pay-config error:", error);
    return NextResponse.json({ error: "خطا در ثبت تنظیمات پرداخت" }, { status: 500 });
  }
}
