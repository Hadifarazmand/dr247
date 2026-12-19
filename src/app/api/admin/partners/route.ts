import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { decField } from "@/lib/crypto-fields";

/* ============================================================
   پنل ادمین — درخواست‌های همکاری پزشکان و درمانگاه‌ها
   GET: فهرست درخواست‌ها (رمزگشایی‌شده فقط برای ادمین) + شمارنده‌ها
   PATCH: فقط یک وضعیت «مشاهده شد» — پیگیری بعدی (تماس و مذاکره) خارج از سایت است
   ============================================================ */

export const dynamic = "force-dynamic";

const KINDS_FA: Record<string, string> = {
  doctor: "پزشک",
  clinic: "درمانگاه",
};

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const rows = await db.partnerRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const requests = rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      kindFa: KINDS_FA[r.kind] ?? r.kind,
      name: decField(r.name) ?? "",
      phone: decField(r.phone) ?? "",
      address: decField(r.address) ?? "",
      note: r.note ? (decField(r.note) ?? "") : "",
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
    /* وضعیت‌های قدیمی (in_progress / done / cancelled) دیگر ساخته نمی‌شوند؛
       فقط برای نمایش رکوردهای قبلی به‌عنوان «سایر» شمرده می‌شوند */
    const LEGACY = new Set(["in_progress", "done", "cancelled"]);
    const counts = {
      all: requests.length,
      new: requests.filter((r) => r.status === "new").length,
      seen: requests.filter((r) => r.status === "seen").length,
      other: requests.filter((r) => LEGACY.has(r.status)).length,
    };
    return NextResponse.json(
      { requests, counts },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/partners error:", error);
    return NextResponse.json({ error: "خطا در دریافت درخواست‌های همکاری" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const status = String(body.status ?? "").trim();
    /* فقط «مشاهده شد» — دکمه‌های لغو/نهایی/گفت‌وگو حذف شده‌اند */
    if (!id || status !== "seen") {
      return NextResponse.json({ error: "پارامتر نامعتبر است" }, { status: 400 });
    }
    const existing = await db.partnerRequest.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "درخواست یافت نشد" }, { status: 404 });
    }
    const updated = await db.partnerRequest.update({ where: { id }, data: { status } });
    return NextResponse.json({ ok: true, status: updated.status });
  } catch (error) {
    console.error("PATCH /api/admin/partners error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی" }, { status: 500 });
  }
}
