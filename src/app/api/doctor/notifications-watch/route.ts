import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor } from "@/lib/auth";

/* ============================================================
   پایش لحظه‌ای اعلان‌های پزشک — long-poll (تا ۲۰ ثانیه)
   نسخه = (تعداد + آخرین updatedAt) اعلان‌های خود پزشک + نشست‌های
   تماس و پرونده‌های او؛ با هر تغییر، همان لحظه پاسخ می‌رود و پنل
   پزشک با «زنگ کوچک + اعلان مرورگر» خبردار می‌شود.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const CHECK_MS = 1000;
const MAX_WAIT_MS = 20_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readState(doctorId: string, version: string | null) {
  const [notif, sessions, records] = await Promise.all([
    db.doctorNotification.findMany({
      where: { doctorId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, kind: true, title: true, body: true, read: true, createdAt: true },
    }),
    db.onlineVisitSession.aggregate({
      where: { doctorId },
      _count: true,
      _max: { updatedAt: true },
    }),
    db.patientRecord.aggregate({
      where: { doctorId },
      _count: true,
      _max: { updatedAt: true },
    }),
  ]);
  const v = [
    notif.length,
    notif[0]?.createdAt.getTime() ?? 0,
    notif.filter((n) => !n.read).length,
    sessions._count,
    sessions._max.updatedAt?.getTime() ?? 0,
    records._count,
    records._max.updatedAt?.getTime() ?? 0,
  ].join(":");

  if (version && v === version) return { version: v, notifications: [] as NotifLike[] };
  return { version: v, notifications: notif };
}

interface NotifLike {
  id: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: Date;
}

export async function GET(req: NextRequest) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }
    const version = req.nextUrl.searchParams.get("v");
    const started = Date.now();

    let state = await readState(doctor.id, version);
    while (state.version === version && Date.now() - started < MAX_WAIT_MS) {
      await sleep(CHECK_MS);
      state = await readState(doctor.id, version);
    }

    return NextResponse.json(
      {
        version: state.version,
        notifications: state.notifications.map((n) => ({
          ...n,
          createdAt: n.createdAt.toISOString(),
        })),
        waitMs: Date.now() - started,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/doctor/notifications-watch error:", error);
    return NextResponse.json({ error: "خطا در پایش اعلان‌ها" }, { status: 500 });
  }
}
