import { NextRequest, NextResponse } from "next/server";
import { getSessionDoctor, publicDoctor } from "@/lib/auth";
import { db } from "@/lib/db";
import { tehranDateKey, tehranMinutes } from "@/lib/clinics";

/**
 * POST /api/doctor/shift — کلید دستی شروع/پایان شیفت پزشک.
 * مورد ۱۶: اگر برای امروز شیفت زمان‌بندی شده باشد، پزشک فقط داخل همان
 * بازه‌ها می‌تواند شیفت را آغاز کند — بیرون از بازه با پیام شفاف رد می‌شود.
 */
export async function POST(req: NextRequest) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const body = await req.json();
    const isOnShift = Boolean(body.isOnShift);

    /* پزشک آنلاین به شیفت حضوری وابسته نیست */
    if (isOnShift && !doctor.isOnline) {
      const today = tehranDateKey();
      const nm = tehranMinutes();
      const shifts = await db.shift.findMany({
        where: { doctorId: doctor.id, date: today },
        orderBy: { startMin: "asc" },
      });
      if (shifts.length > 0) {
        const inside = shifts.some((s) => s.startMin <= nm && nm < s.endMin);
        if (!inside) {
          const ranges = shifts
            .map((s) => `${String(Math.floor(s.startMin / 60)).padStart(2, "0")}:${String(s.startMin % 60).padStart(2, "0")} تا ${String(Math.floor(s.endMin / 60)).padStart(2, "0")}:${String(s.endMin % 60).padStart(2, "0")}`)
            .join(" و ");
          return NextResponse.json(
            {
              error: `شیفت شما امروز در بازه ${ranges} است؛ خارج از این زمان‌ها امکان آغاز شیفت وجود ندارد. اگر زمان‌بندی اشتباه است، از مدیر سامانه بخواهید شیفت را اصلاح کند.`,
              code: "OUTSIDE_SHIFT_WINDOW",
            },
            { status: 403 }
          );
        }
      }
    }

    const updated = await db.doctor.update({
      where: { id: doctor.id },
      data: { isOnShift },
    });

    return NextResponse.json({
      doctor: publicDoctor(updated),
      message: isOnShift
        ? "شیفت شما آغاز شد؛ بیماران درمانگاه به لیست شما اضافه می‌شوند"
        : "شیفت شما پایان یافت",
    });
  } catch (error) {
    console.error("POST /api/doctor/shift error:", error);
    return NextResponse.json({ error: "خطا در تغییر وضعیت شیفت" }, { status: 500 });
  }
}
