import { NextRequest, NextResponse } from "next/server";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { createPaymentIntent, type PaymentPurpose } from "@/lib/payments";
import { toLatinDigits } from "@/lib/types";

/**
 * POST /api/payments/intent — مورد ۱۱: زیرساخت درگاه پرداخت.
 * هدف: فاکتور خدمات / ویزیت آنلاین / سفارش دارو.
 * فعلاً درگاه غیرفعال است و پاسخ شفاف «disabled» برمی‌گردد؛
 * پس از اتصال درگاه (فقط src/lib/payments.ts) همین روت لینک پرداخت می‌دهد.
 */
export async function POST(req: NextRequest) {
  /* محدودسازی نرخ — هر IP هر دقیقه حداکثر ۱۰ درخواست پرداخت */
  const rl = rateLimit(`pay:${requestIp(req)}`, 10, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "درخواست‌های بیش از حد؛ کمی بعد تلاش کنید" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const purpose = String(body.purpose ?? "online_visit") as PaymentPurpose;
    const refCode = String(body.refCode ?? "").trim().toUpperCase();
    const amountToman = Math.max(0, Math.round(Number(body.amountToman) || 0));
    const phone = toLatinDigits(String(body.phone ?? "")).replace(/[^\d]/g, "");

    if (!refCode) {
      return NextResponse.json({ error: "کد مرجع پرداخت الزامی است" }, { status: 400 });
    }
    if (amountToman < 1000) {
      return NextResponse.json({ error: "مبلغ پرداخت نامعتبر است" }, { status: 400 });
    }

    const result = await createPaymentIntent({
      purpose,
      refCode,
      amountToman,
      phone,
      description: `پرداخت ${purpose === "online_visit" ? "ویزیت آنلاین" : purpose === "invoice" ? "فاکتور خدمات" : "سفارش دارو"} ${refCode}`,
      callbackUrl: `${req.nextUrl.origin}/?view=track&code=${encodeURIComponent(refCode)}`,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/payments/intent error:", error);
    return NextResponse.json({ error: "خطا در ایجاد پرداخت" }, { status: 500 });
  }
}
