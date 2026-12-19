import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serviceMapFromFlags } from "@/lib/service-catalog";

/* ============================================================
   GET /api/services — وضعیت فعال/غیرفعال خدمات سایت (عمومی)
   خدمتِ بدون رکورد = فعال؛ پاسخ هرگز کش نمی‌شود تا تغییر پنل
   ادمین در همان بازدید بعدی برای کاربران اعمال شود.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const flags = await db.serviceFlag.findMany({
      select: { key: true, enabled: true },
    });
    return NextResponse.json(
      { services: serviceMapFromFlags(flags) },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/services error:", error);
    /* در خطا هم fail-open: همهٔ خدمات فعال فرض می‌شوند تا سایت نشکند */
    return NextResponse.json(
      { services: {} },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
