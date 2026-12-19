import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor, publicDoctor } from "@/lib/auth";
import { doctorIsOnShiftNow, tehranDateKey } from "@/lib/clinics";

/**
 * GET /api/doctor/me — پروفایل پزشک + وضعیت شیفتِ واقعی
 * مورد ۶: وضعیت شیفتِ نمایش‌داده‌شده باید بر اساس زمان‌بندی امروز (تهران)
 * محاسبه شود، نه فقط کلید دستی؛ در پنل پزشک «در شیفت/خارج از شیفت» دقیق است.
 */
export async function GET() {
  const doctor = await getSessionDoctor();
  if (!doctor) {
    return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
  }
  const onShiftNow = await doctorIsOnShiftNow(doctor);
  const today = tehranDateKey();
  const shiftsToday = await db.shift.findMany({
    where: { doctorId: doctor.id, date: today },
    orderBy: { startMin: "asc" },
    select: { startMin: true, endMin: true },
  });
  const fmt = (min: number) =>
    `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  return NextResponse.json({
    doctor: {
      ...publicDoctor(doctor),
      onShiftNow,
      /* نام کاربری ورود پزشک — فقط برای خودش در پنل (تغییر نام کاربری)؛
         در لیست عمومی پزشکان هرگز فرستاده نمی‌شود */
      username: doctor.username,
      /* بازه‌های شیفت امروز برای نمایش در پنل — ۹:۰۰ تا ۱۷:۰۰ */
      todayShiftRanges: shiftsToday.map((s) => `${fmt(s.startMin)} تا ${fmt(s.endMin)}`),
    },
  });
}
