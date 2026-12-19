import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { serializeDiscount, discountServiceLabel } from "@/lib/discount";

/**
 * GET /api/admin/discounts — لیست همه کدهای تخفیف (ادمین)
 */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const rows = await db.discountCode.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({
      discounts: rows.map((r) => ({
        ...serializeDiscount(r),
        serviceLabel: discountServiceLabel(r.serviceKey),
      })),
    });
  } catch (error) {
    console.error("GET /api/admin/discounts error:", error);
    return NextResponse.json({ error: "خطا در دریافت کدهای تخفیف" }, { status: 500 });
  }
}

/**
 * POST /api/admin/discounts — تعریف کد تخفیف جدید (ادمین)
 * body: { code, serviceKey, percent, startsAt, endsAt, maxUses }
 */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const code = String(body.code ?? "").trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
      return NextResponse.json(
        { error: "کد تخفیف باید ۳ تا ۲۴ نویسه لاتین/عدد/خط تیره باشد" },
        { status: 400 }
      );
    }
    const serviceKey = ["all", "visit_online", "visit_clinic"].includes(body.serviceKey)
      ? body.serviceKey
      : "all";
    const percent = Math.round(Number(body.percent));
    if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
      return NextResponse.json({ error: "درصد تخفیف باید بین ۱ تا ۹۰ باشد" }, { status: 400 });
    }
    const startsAt = new Date(body.startsAt);
    const endsAt = new Date(body.endsAt);
    if (isNaN(startsAt.getTime()) || isNaN(endsAt.getTime())) {
      return NextResponse.json({ error: "بازه زمانی تخفیف نامعتبر است" }, { status: 400 });
    }
    if (endsAt <= startsAt) {
      return NextResponse.json({ error: "پایان تخفیف باید بعد از شروع آن باشد" }, { status: 400 });
    }
    const maxUses = Math.max(0, Math.round(Number(body.maxUses) || 0));

    const exists = await db.discountCode.findUnique({ where: { code } });
    if (exists) {
      return NextResponse.json({ error: "این کد تخفیف قبلاً تعریف شده است" }, { status: 409 });
    }

    const created = await db.discountCode.create({
      data: { code, serviceKey, percent, startsAt, endsAt, maxUses, active: true, usedCount: 0 },
    });
    return NextResponse.json({ discount: serializeDiscount(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/discounts error:", error);
    return NextResponse.json({ error: "خطا در تعریف کد تخفیف" }, { status: 500 });
  }
}
