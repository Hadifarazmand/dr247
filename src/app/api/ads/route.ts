import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/ads — تبلیغ فعال سایت (مورد ۲ کاربر)
 * فقط اطلاعات نمایش برمی‌گردد (بدون بایت فایل) — سمت کلاینت:
 *  - کادر زیبا با ضربدر بستن
 *  - شمارش نمایش برای هر دستگاه با localStorage؛ بعد از رسیدن به
 *    سقف maxImpressions دیگر نمایش داده نمی‌شود (۰ = همیشه)
 */
export async function GET() {
  try {
    const ad = await db.advertisement.findFirst({
      where: { active: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        text: true,
        maxImpressions: true,
        mimeType: true,
      },
    });
    return NextResponse.json(
      { ad: ad ? { ...ad, hasImage: true } : null },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/ads error:", error);
    return NextResponse.json(
      { ad: null },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
