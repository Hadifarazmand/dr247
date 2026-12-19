import { NextResponse } from "next/server";
import { resolveMedOrderFee } from "@/lib/invoice-server";

/* ============================================================
   تغییر ۵ — تعرفهٔ سرویس سفارش دارو برای نمایش به بیمار
   GET /api/med-order/fee → { fee }
   ============================================================ */

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const fee = await resolveMedOrderFee();
    return NextResponse.json({ fee }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("GET /api/med-order/fee error:", error);
    return NextResponse.json({ fee: 0 }, { status: 200 });
  }
}
