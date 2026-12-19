import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

/* حالت تعمیر در جدول Setting نگه‌داری می‌شود — پس از ری‌استارت سرور هم حفظ می‌شود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAINTENANCE_KEY = "maintenanceMode";

async function readMaintenance(): Promise<boolean> {
  const row = await db.setting.findUnique({ where: { key: MAINTENANCE_KEY } });
  return row?.value === "1";
}

/**
 * GET /api/admin/maintenance — وضعیت فعلی حالت تعمیر (برای کلید پنل ادمین)
 */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    return NextResponse.json(
      { enabled: await readMaintenance() },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/maintenance error:", error);
    return NextResponse.json({ error: "خطا در خواندن وضعیت تعمیر" }, { status: 500 });
  }
}

/**
 * POST /api/admin/maintenance — فعال/غیرفعال کردن حالت تعمیر
 * بدنه: { "enabled": true | false }
 * فعال  → کل سایت (همهٔ صفحه‌ها به‌جز پنل مدیریت) صفحهٔ «سایت در حال تعمیر است» را نشان می‌دهد
 *         و هیچ‌کس وارد سایت نمی‌شود؛ پنل مدیریت از لینک مخفی در دسترس می‌ماند.
 * غیرفعال → تمام سایت و خدمات عادی برمی‌گردند.
 */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const enabled = Boolean(body.enabled);
    await db.setting.upsert({
      where: { key: MAINTENANCE_KEY },
      update: { value: enabled ? "1" : "0" },
      create: { key: MAINTENANCE_KEY, value: enabled ? "1" : "0" },
    });
    return NextResponse.json({
      ok: true,
      enabled,
      message: enabled
        ? "حالت تعمیر فعال شد — سایت برای بازدیدکنندگان بسته است؛ پنل مدیریت از لینک مخفی در دسترس است"
        : "حالت تعمیر خاموش شد — تمام سایت و خدمات فعال است",
    });
  } catch (error) {
    console.error("POST /api/admin/maintenance error:", error);
    return NextResponse.json({ error: "خطا در تغییر حالت تعمیر" }, { status: 500 });
  }
}
