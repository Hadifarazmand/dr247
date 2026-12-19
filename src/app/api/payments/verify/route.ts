import { NextRequest, NextResponse } from "next/server";
import { verifyPayment, type PaymentPurpose } from "@/lib/payments";

/**
 * GET/POST /api/payments/verify — مورد ۱۱: callback درگاه پرداخت.
 * پس از اتصال درگاه واقعی، درگاه کاربر را به همین آدرس برمی‌گرداند؛
 * وضعیت پرداخت این‌جا تایید و ثبت می‌شود. فعلاً پاسخ «disabled».
 */
export async function handle(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const purpose = String(body.purpose ?? sp.get("purpose") ?? "online_visit") as PaymentPurpose;
  const refCode = String(body.refCode ?? sp.get("refCode") ?? "").trim().toUpperCase();
  const authority = String(body.authority ?? sp.get("Authority") ?? sp.get("authority") ?? "");
  const status = String(body.status ?? sp.get("Status") ?? sp.get("status") ?? "");

  if (!refCode) {
    return NextResponse.json({ error: "کد مرجع پرداخت یافت نشد" }, { status: 400 });
  }

  const result = await verifyPayment({ purpose, refCode, authority, status });
  return NextResponse.json(result);
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
