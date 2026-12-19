import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* ============================================================
   تغییر ۸ — پایش لحظه‌ای فعالیت سایت برای اعلان فوری ادمین
   GET /api/admin/activity-watch?v=<نسخهٔ آخر>
   long-poll تا ۲۰ ثانیه؛ به‌محض ثبت سفارش دارو، سفارش داروخانه،
   پذیرش/ویزیت جدید یا نشست تماس آنلاین، همان لحظه جواب می‌دهد.
   ادمین با «زنگوله + صدا + اعلان مرورگر» فوری باخبر می‌شود.
   ============================================================ */

const CHECK_MS = 1000;
const MAX_WAIT_MS = 20_000;

async function readState(version: string | null) {
  const [mr, rx, rec, sess, coun] = await Promise.all([
    db.medRequest.aggregate({ _count: true, _max: { updatedAt: true } }),
    db.medicineOrder.aggregate({ _count: true, _max: { updatedAt: true } }),
    db.patientRecord.aggregate({ _count: true, _max: { updatedAt: true } }),
    db.onlineVisitSession.aggregate({ _count: true, _max: { updatedAt: true } }),
    /* خدمات روانکاوی و مشاوره — اعلان فوری ادمین با ثبت هر درخواست جدید */
    db.counselingRequest.aggregate({ _count: true, _max: { updatedAt: true } }),
  ]);
  const v = [
    mr._count,
    mr._max.updatedAt?.getTime() ?? 0,
    rx._count,
    rx._max.updatedAt?.getTime() ?? 0,
    rec._count,
    rec._max.updatedAt?.getTime() ?? 0,
    sess._count,
    sess._max.updatedAt?.getTime() ?? 0,
    coun._count,
    coun._max.updatedAt?.getTime() ?? 0,
  ].join(":");

  if (version && v === version) return { version: v, events: [] as ActivityEvent[] };

  const [mrRows, rxRows, recRows, sessRows, counRows] = await Promise.all([
    db.medRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, code: true, fullName: true, status: true, createdAt: true },
    }),
    db.medicineOrder.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, code: true, phone: true, status: true, createdAt: true, record: { select: { fullName: true } } },
    }),
    db.patientRecord.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, code: true, fullName: true, visitKind: true, status: true, createdAt: true },
    }),
    db.onlineVisitSession.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, code: true, mode: true, status: true, createdAt: true },
    }),
    db.counselingRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, name: true, topic: true, status: true, createdAt: true },
    }),
  ]);

  const events: ActivityEvent[] = [];
  for (const r of mrRows) events.push({ type: "med_request", id: r.id, code: r.code, name: r.fullName, status: r.status, at: r.createdAt.toISOString() });
  for (const r of rxRows) events.push({ type: "medicine_order", id: r.id, code: r.code, name: r.record?.fullName ?? "", status: r.status, at: r.createdAt.toISOString() });
  for (const r of recRows) events.push({ type: "visit", id: r.id, code: r.code, name: r.fullName, status: `${r.visitKind ?? ""}:${r.status}`, at: r.createdAt.toISOString() });
  for (const r of sessRows) events.push({ type: "online_session", id: r.id, code: r.code, name: r.mode, status: r.status, at: r.createdAt.toISOString() });
  for (const r of counRows) events.push({ type: "counseling", id: r.id, code: r.topic, name: r.name, status: r.status, at: r.createdAt.toISOString() });
  events.sort((a, b) => (a.at < b.at ? 1 : -1));

  return { version: v, events };
}

interface ActivityEvent {
  type: "med_request" | "medicine_order" | "visit" | "online_session" | "counseling";
  id: string;
  code: string;
  name: string;
  status: string;
  at: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const version = req.nextUrl.searchParams.get("v");
    const started = Date.now();

    let state = await readState(version);
    while (state.version === version && Date.now() - started < MAX_WAIT_MS) {
      await sleep(CHECK_MS);
      state = await readState(version);
    }

    return NextResponse.json(
      { ...state, waitMs: Date.now() - started },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/admin/activity-watch error:", error);
    return NextResponse.json({ error: "خطا در پایش فعالیت" }, { status: 500 });
  }
}
