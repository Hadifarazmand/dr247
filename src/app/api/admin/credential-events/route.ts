import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* ============================================================
   رصد تغییر اطلاعات ورود — فقط ادمین
   GET /api/admin/credential-events            → همهٔ رخدادهای اخیر
   GET /api/admin/credential-events?ref=<id>   → رخدادهای یک شخص
   ادمین در تب «کاربران سایت» با کلیک روی نام هر پزشک/حسابدار/
   روانشناس/مدیر، تاریخچهٔ تغییر یوزر و رمز او را با مقادیر جدید می‌بیند.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const ref = req.nextUrl.searchParams.get("ref")?.trim() ?? "";
    const events = await db.credentialEvent.findMany({
      where: ref ? { refId: ref } : undefined,
      orderBy: { at: "desc" },
      take: ref ? 100 : 300,
    });
    return NextResponse.json(
      {
        events: events.map((e) => ({
          id: e.id,
          who: e.who,
          refId: e.refId,
          personName: e.personName,
          oldUsername: e.oldUsername,
          newUsername: e.newUsername,
          passwordChanged: e.passwordChanged,
          newPassword: e.newPassword,
          by: e.by,
          ip: e.ip,
          at: e.at.toISOString(),
        })),
        count: events.length,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/credential-events error:", error);
    return NextResponse.json({ error: "خطا در دریافت رخدادها" }, { status: 500 });
  }
}
