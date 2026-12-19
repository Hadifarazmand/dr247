import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getSessionDoctor } from "@/lib/auth";
import { authLogIp, logAuthEvent } from "@/lib/auth-log";

/** POST /api/doctor/logout — خروج پزشک؛ ابتدا نام پزشک در لاگ ثبت و سپس نشست ابطال می‌شود. */
export async function POST(req: NextRequest) {
  const doctor = await getSessionDoctor().catch(() => null);
  await logAuthEvent({
    who: "doctor",
    action: "logout",
    ip: authLogIp(req),
    detail: doctor?.name ? `پزشک: ${doctor.name.slice(0, 80)}` : null,
  });
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
