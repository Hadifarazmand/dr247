import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/ads/image — تصویر پوستر تبلیغ فعال (عمومی)
 * با هدر کش ۵ دقیقه‌ای تا بارهای تکراری سنگین نشود
 */
export async function GET(_req: NextRequest) {
  try {
    const ad = await db.advertisement.findFirst({
      where: { active: true },
      orderBy: { createdAt: "desc" },
      select: { id: true, data: true, mimeType: true },
    });
    if (!ad) {
      return new NextResponse("Not found", { status: 404 });
    }
    const body = new Uint8Array(ad.data);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": ad.mimeType,
        "Content-Length": String(body.length),
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (error) {
    console.error("GET /api/ads/image error:", error);
    return new NextResponse("Server error", { status: 500 });
  }
}
