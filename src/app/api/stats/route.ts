import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { tehranDateKey, tehranMinutes } from "@/lib/jalali";

/* مورد ۹: داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/* ============================================================
   GET /api/stats — آمار عمومی و واقعی سایت (بدون داده جعلی)
   برای نمایش زنده در صفحه اصلی.
============================================================ */

export async function GET() {
  try {
    /* پزشکانِ در شیفتِ همین لحظه (بر اساس جدول شیفت‌ها، تهران)
       + پزشکان آنلاین — قاعدهٔ مدیر: پزشک آنلاین همیشه در دسترس است تا
       زمانی که ادمین غیرفعالش نکرده، پس در آمار «در شیفت» همیشه حساب می‌شود */
    const todayKey = tehranDateKey();
    const nm = tehranMinutes();
    const [shifts, allDoctors] = await Promise.all([
      db.shift.findMany({ where: { date: todayKey } }),
      db.doctor.findMany({ select: { id: true, isOnline: true } }),
    ]);
    const onShiftIds = new Set<string>(
      shifts
        .filter((s) => s.startMin <= nm && nm < s.endMin)
        .map((s) => s.doctorId)
    );
    for (const d of allDoctors) {
      if (d.isOnline) onShiftIds.add(d.id);
    }

    const [doctors, doneVisits, waitingVisits] = await Promise.all([
      db.doctor.count(),
      db.patientRecord.count({ where: { status: "done" } }),
      db.patientRecord.count({ where: { status: "waiting" } }),
    ]);

    return NextResponse.json(
      {
      doctors,
      onShift: onShiftIds.size,
      doneVisits,
      waitingVisits,
    },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/stats error:", error);
    /* در نبود دیتابیس، صفر واقعی برمی‌گردانیم — نه عدد جعلی */
    return NextResponse.json(
      {
      doctors: 0,
      onShift: 0,
      doneVisits: 0,
      waitingVisits: 0,
    },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
