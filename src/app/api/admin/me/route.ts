import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { tehranDateKey, hasAdminCredentials } from "@/lib/clinics";

/** Who am I — used by the admin panel to decide login vs dashboard. */
export async function GET() {
  try {
    const admin = await isAdmin();
    if (!admin) return NextResponse.json({ admin: false }, { status: 401 });

    const [clinicCount, doctorCount, shiftCount, todayShifts, credentialsMissing] = await Promise.all([
      db.clinic.count(),
      db.doctor.count(),
      db.shift.count(),
      db.shift.count({ where: { date: tehranDateKey() } }),
      hasAdminCredentials().then((h) => !h),
    ]);

    return NextResponse.json({
      admin: true,
      stats: { clinicCount, doctorCount, shiftCount, todayShifts },
      credentialsMissing,
    });
  } catch (error) {
    console.error("GET /api/admin/me error:", error);
    return NextResponse.json({ error: "خطا" }, { status: 500 });
  }
}
