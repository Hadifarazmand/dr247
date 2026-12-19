import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPatient } from "@/lib/auth";

/**
 * GET /api/patient/notifications — فهرست اعلان‌های زنگوله بیمار (۳۰ مورد آخر + تعداد نخوانده)
 */
export async function GET() {
  try {
    const patient = await getSessionPatient();
    if (!patient) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }
    const [items, unread] = await Promise.all([
      db.notification.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      db.notification.count({ where: { patientId: patient.id, read: false } }),
    ]);
    return NextResponse.json({
      notifications: items.map((n) => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        body: n.body,
        read: n.read,
        recordId: n.recordId,
        createdAt: n.createdAt.toISOString(),
      })),
      unread,
    });
  } catch (error) {
    console.error("GET /api/patient/notifications error:", error);
    return NextResponse.json({ error: "خطا در دریافت اعلان‌ها" }, { status: 500 });
  }
}

/**
 * POST /api/patient/notifications — علامت‌گذاری به‌عنوان خوانده‌شده
 * body: { id?: string } — اگر id ندهی همه خوانده می‌شوند
 */
export async function POST(req: NextRequest) {
  try {
    const patient = await getSessionPatient();
    if (!patient) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const id = String((body as { id?: string }).id ?? "").trim();
    if (id) {
      await db.notification.updateMany({
        where: { id, patientId: patient.id },
        data: { read: true },
      });
    } else {
      await db.notification.updateMany({
        where: { patientId: patient.id, read: false },
        data: { read: true },
      });
    }
    const unread = await db.notification.count({
      where: { patientId: patient.id, read: false },
    });
    return NextResponse.json({ ok: true, unread });
  } catch (error) {
    console.error("POST /api/patient/notifications error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی اعلان‌ها" }, { status: 500 });
  }
}
