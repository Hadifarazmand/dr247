import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/admin/logs — مورد ۱۲: لاگ ورود/خروج پنل ادمین و پنل حسابداری
 * «فقط در پنل ادمین» نمایش داده می‌شود تا ادمین بتواند ورود و خروج حسابدار را هم بررسی کند.
 * حداکثر ۱۵۰ رکورد آخر.
 */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    const logs = await db.authLog.findMany({
      orderBy: { id: "desc" },
      take: 150,
    });
    return NextResponse.json(
      {
        logs: logs.map((l) => ({
          id: l.id,
          who: l.who,
          action: l.action,
          ip: l.ip,
          detail: l.detail,
          at: l.at.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/logs error:", error);
    return NextResponse.json({ error: "خطا در خواندن لاگ‌ها" }, { status: 500 });
  }
}
