import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { decField } from "@/lib/crypto-fields";

/* ============================================================
   مورد ۱۸ — پنل ادمین: خدمات پرستاری در منزل
   GET: فهرست درخواست‌ها (رمزگشایی‌شده فقط برای ادمین) + شمارنده‌ها
   PATCH: تغییر وضعیت درخواست (در جریان / انجام شد / لغو)
   ============================================================ */

export const dynamic = "force-dynamic";

const SERVICES_FA: Record<string, string> = {
  iv: "وصل سرم و تزریقات",
  lab: "نمونه‌گیری آزمایش در منزل",
  dressing: "پانسمان و زخم",
};

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const rows = await db.nursingRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const requests = rows.map((r) => ({
      id: r.id,
      service: r.service,
      serviceFa: SERVICES_FA[r.service] ?? r.service,
      name: decField(r.name) ?? "",
      phone: decField(r.phone) ?? "",
      address: decField(r.address) ?? "",
      note: r.note ? (decField(r.note) ?? "") : "",
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
    const counts = {
      all: requests.length,
      new: requests.filter((r) => r.status === "new").length,
      inProgress: requests.filter((r) => r.status === "in_progress").length,
      done: requests.filter((r) => r.status === "done").length,
      cancelled: requests.filter((r) => r.status === "cancelled").length,
    };
    return NextResponse.json(
      { requests, counts },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/nursing error:", error);
    return NextResponse.json({ error: "خطا در دریافت درخواست‌ها" }, { status: 500 });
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
    if (!id || !["new", "in_progress", "done", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "پارامتر نامعتبر است" }, { status: 400 });
    }
    const updated = await db.nursingRequest.update({ where: { id }, data: { status } });
    return NextResponse.json({ ok: true, status: updated.status });
  } catch (error) {
    console.error("PATCH /api/admin/nursing error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی" }, { status: 500 });
  }
}
