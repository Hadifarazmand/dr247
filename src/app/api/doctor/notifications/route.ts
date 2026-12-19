import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor } from "@/lib/auth";

/* ============================================================
   اعلان‌های لحظه‌ای پنل پزشک — زنگوله داشبورد
   GET  → فهرست آخرین اعلان‌ها + تعداد نخوانده
   PATCH → علامت‌گذاری خوانده‌شدن ({ id } یا { all: true })
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }
    const [notifications, unread] = await Promise.all([
      db.doctorNotification.findMany({
        where: { doctorId: doctor.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      db.doctorNotification.count({ where: { doctorId: doctor.id, read: false } }),
    ]);
    return NextResponse.json(
      {
        notifications: notifications.map((n) => ({
          id: n.id,
          kind: n.kind,
          title: n.title,
          body: n.body,
          read: n.read,
          createdAt: n.createdAt.toISOString(),
        })),
        unread,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/doctor/notifications error:", error);
    return NextResponse.json({ error: "خطا در دریافت اعلان‌ها" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { id?: string; all?: boolean };
    if (body.all) {
      await db.doctorNotification.updateMany({
        where: { doctorId: doctor.id, read: false },
        data: { read: true },
      });
    } else if (body.id) {
      await db.doctorNotification.updateMany({
        where: { id: body.id, doctorId: doctor.id },
        data: { read: true },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/doctor/notifications error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی اعلان" }, { status: 500 });
  }
}
