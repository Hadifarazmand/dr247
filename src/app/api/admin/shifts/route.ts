import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { shiftIsActive, tehranDateKey } from "@/lib/clinics";

/** List shifts (from today onwards + past 7 days), with doctor & clinic names. */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  const today = tehranDateKey();
  const shifts = await db.shift.findMany({
    where: { date: { gte: today } },
    orderBy: [{ date: "asc" }, { startMin: "asc" }],
    include: {
      doctor: { select: { name: true, specialty: true, visitRate: true } },
      clinic: { select: { name: true, kind: true } },
    },
  });
  return NextResponse.json({
    shifts: shifts.map((s) => ({
      id: s.id,
      date: s.date,
      startMin: s.startMin,
      endMin: s.endMin,
      active: shiftIsActive(s),
      doctorName: s.doctor.name,
      specialty: s.doctor.specialty,
      clinicName: s.clinic?.name ?? "—",
      /* مورد ۳: نرخ ویزیت شیفت یا پزشک */
      visitRate: s.visitRate ?? s.doctor.visitRate ?? 0,
    })),
  });
}

/** Create a shift: doctor + clinic + date + time range. */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const doctorId = String(body.doctorId ?? "");
    const clinicId = String(body.clinicId ?? "") || null;
    const date = String(body.date ?? "").trim();
    const startMin = Number(body.startMin);
    const endMin = Number(body.endMin);
    /* مورد ۳: نرخ ویزیت اختصاصی شیفت (تومان) — خالی = نرخ پزشک */
    const visitRate =
      body.visitRate === undefined || body.visitRate === null || body.visitRate === ""
        ? null
        : Math.max(0, Math.round(Number(body.visitRate) || 0));

    const doctor = await db.doctor.findUnique({ where: { id: doctorId } });
    if (!doctor) {
      return NextResponse.json({ error: "پزشک یافت نشد" }, { status: 404 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "تاریخ نامعتبر است" }, { status: 400 });
    }
    if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || startMin < 0 || endMin > 1440) {
      return NextResponse.json({ error: "ساعت نامعتبر است" }, { status: 400 });
    }
    if (endMin <= startMin) {
      return NextResponse.json({ error: "پایان شیفت باید بعد از شروع آن باشد" }, { status: 400 });
    }
    if (clinicId) {
      const clinic = await db.clinic.findUnique({ where: { id: clinicId } });
      if (!clinic) return NextResponse.json({ error: "درمانگاه یافت نشد" }, { status: 404 });
    }

    /* prevent exact duplicate shift for the same doctor/date/range */
    const dup = await db.shift.findFirst({
      where: { doctorId, date, startMin, endMin },
    });
    if (dup) {
      return NextResponse.json({ error: "این شیفت قبلاً ثبت شده است" }, { status: 409 });
    }

    const shift = await db.shift.create({
      data: { doctorId, clinicId, date, startMin, endMin, visitRate },
    });
    return NextResponse.json({ shift });
  } catch (error) {
    console.error("POST /api/admin/shifts error:", error);
    return NextResponse.json({ error: "خطا در ثبت شیفت" }, { status: 500 });
  }
}
