import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { SERVICE_CATALOG, serviceMapFromFlags } from "@/lib/service-catalog";

/* ============================================================
   مدیریت خدمات سایت — فقط ادمین
   GET    /api/admin/services            → وضعیت همهٔ خدمات + فهرست رسمی
   PATCH  /api/admin/services            → { key, enabled } تغییر کلید خدمت
   خواست صاحب سایت: هر خدمتِ خاموش در سایت با نشان «به‌زودی»
   نمایش داده می‌شود تا مشخص باشد در حال بررسی و فعال‌سازی است.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    const flags = await db.serviceFlag.findMany({ select: { key: true, enabled: true } });
    return NextResponse.json(
      { services: serviceMapFromFlags(flags), catalog: SERVICE_CATALOG },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/services error:", error);
    return NextResponse.json({ error: "خطا در خواندن وضعیت خدمات" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const key = String(body.key ?? "").trim();
    const enabled = Boolean(body.enabled);
    if (!SERVICE_CATALOG.some((s) => s.key === key)) {
      return NextResponse.json({ error: "خدمت با این شناسه وجود ندارد" }, { status: 400 });
    }
    await db.serviceFlag.upsert({
      where: { key },
      update: { enabled },
      create: { key, enabled },
    });
    return NextResponse.json({ ok: true, key, enabled });
  } catch (error) {
    console.error("PATCH /api/admin/services error:", error);
    return NextResponse.json({ error: "خطا در تغییر وضعیت خدمت" }, { status: 500 });
  }
}
