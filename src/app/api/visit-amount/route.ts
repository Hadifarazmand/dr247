import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { DEFAULT_ONLINE_VISIT_RATE } from "@/lib/payments";

/* ============================================================
   تغییر ۶ — مبلغ ویزیت برای نمایش به بیمار (باکس «مبلغ قابل پرداخت»)
   GET /api/visit-amount?doctor=<slug>&kind=<online|inperson> → { amount }
   - اگر پزشک نرخ اختصاصی داشته باشد همان برمی‌گردد؛ وگرنه تعرفهٔ پیش‌فرض سامانه
   ============================================================ */

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const slug = req.nextUrl.searchParams.get("doctor")?.trim() || "";
    let amount = DEFAULT_ONLINE_VISIT_RATE;
    if (slug) {
      const doc = await db.doctor.findUnique({ where: { slug }, select: { visitRate: true } });
      if (doc?.visitRate && doc.visitRate > 0) amount = doc.visitRate;
    }
    return NextResponse.json(
      { amount },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/visit-amount error:", error);
    return NextResponse.json({ amount: DEFAULT_ONLINE_VISIT_RATE }, { status: 200 });
  }
}
