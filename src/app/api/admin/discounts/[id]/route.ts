import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { serializeDiscount } from "@/lib/discount";

/**
 * PATCH /api/admin/discounts/[id] — تغییر وضعیت/ویرایش (ادمین)
 * body: { active } یا { percent, startsAt, endsAt, maxUses, serviceKey }
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const data: Record<string, unknown> = {};

    if (typeof body.active === "boolean") data.active = body.active;
    if (body.serviceKey && ["all", "visit_online", "visit_clinic"].includes(body.serviceKey)) {
      data.serviceKey = body.serviceKey;
    }
    if (body.percent !== undefined) {
      const percent = Math.round(Number(body.percent));
      if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
        return NextResponse.json({ error: "درصد تخفیف باید بین ۱ تا ۹۰ باشد" }, { status: 400 });
      }
      data.percent = percent;
    }
    if (body.startsAt !== undefined) {
      const d = new Date(body.startsAt);
      if (isNaN(d.getTime())) return NextResponse.json({ error: "تاریخ شروع نامعتبر" }, { status: 400 });
      data.startsAt = d;
    }
    if (body.endsAt !== undefined) {
      const d = new Date(body.endsAt);
      if (isNaN(d.getTime())) return NextResponse.json({ error: "تاریخ پایان نامعتبر" }, { status: 400 });
      data.endsAt = d;
    }
    if (body.maxUses !== undefined) {
      data.maxUses = Math.max(0, Math.round(Number(body.maxUses) || 0));
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "چیزی برای تغییر ارسال نشده است" }, { status: 400 });
    }

    const updated = await db.discountCode.update({ where: { id }, data });
    return NextResponse.json({ discount: serializeDiscount(updated) });
  } catch (error) {
    console.error("PATCH /api/admin/discounts/[id] error:", error);
    return NextResponse.json({ error: "خطا در تغییر کد تخفیف" }, { status: 500 });
  }
}

/** DELETE /api/admin/discounts/[id] — حذف کد (ادمین) */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    await db.discountCode.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/discounts/[id] error:", error);
    return NextResponse.json({ error: "خطا در حذف کد تخفیف" }, { status: 500 });
  }
}
