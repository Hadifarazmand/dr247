import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/** GET /api/admin/feedback — همه نظرات برای پنل مدیریت (شامل پنهان‌ها) */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const items = await db.feedback.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({
      feedback: items.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() })),
    });
  } catch (error) {
    console.error("GET /api/admin/feedback error:", error);
    return NextResponse.json({ error: "خطا در دریافت نظرات" }, { status: 500 });
  }
}

/** PATCH /api/admin/feedback — نمایش/پنهان‌کردن + مورد ۶: ویرایش متن نظر (مدیریت محتوا) */
export async function PATCH(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    if (!id) {
      return NextResponse.json({ error: "شناسه نظر الزامی است" }, { status: 400 });
    }
    /* مورد ۶: اگر comment/name آمده باشد، متن نظر/نام ویرایش می‌شود؛ در غیر این صورت فقط وضعیت نمایش */
    const data: { visible?: boolean; comment?: string; name?: string } = {};
    if (typeof body.visible === "boolean") data.visible = body.visible;
    if (typeof body.comment === "string" && body.comment.trim().length > 0) {
      data.comment = body.comment.trim().slice(0, 1200);
    }
    if (typeof body.name === "string" && body.name.trim().length > 0) {
      data.name = body.name.trim().slice(0, 80);
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "چیزی برای به‌روزرسانی ارسال نشده است" }, { status: 400 });
    }
    const feedback = await db.feedback.update({
      where: { id },
      data,
    });
    return NextResponse.json({ feedback: { ...feedback, createdAt: feedback.createdAt.toISOString() } });
  } catch (error) {
    console.error("PATCH /api/admin/feedback error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی نظر" }, { status: 500 });
  }
}

/** DELETE /api/admin/feedback?id=... — حذف کامل نظر */
export async function DELETE(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "شناسه نظر الزامی است" }, { status: 400 });
    }
    await db.feedback.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/feedback error:", error);
    return NextResponse.json({ error: "خطا در حذف نظر" }, { status: 500 });
  }
}
