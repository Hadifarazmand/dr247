import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serializeDiscount, discountServiceLabel } from "@/lib/discount";

/* مورد ۹: داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/discounts/active — عمومی (بدون ورود)
 * لیست کدهای تخفیف فعالِ این لحظه برای نمایش بنر اطلاع‌رسانی در سایت.
 * فقط اطلاعات عمومی و امن (بدون هیچ داده حساس) برگردانده می‌شود.
 */
export async function GET() {
  try {
    const now = new Date();
    const rows = await db.discountCode.findMany({
      where: { active: true, startsAt: { lte: now }, endsAt: { gte: now } },
      orderBy: { percent: "desc" },
      take: 10,
    });
    const discounts = rows
      .filter((r) => r.maxUses === 0 || r.usedCount < r.maxUses)
      .map((r) => ({
        ...serializeDiscount(r),
        serviceLabel: discountServiceLabel(r.serviceKey),
      }));
    return NextResponse.json(
      { discounts },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/discounts/active error:", error);
    return NextResponse.json(
      { discounts: [] },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
