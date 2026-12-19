import { NextRequest, NextResponse } from "next/server";
import { clearPsychSessionCookie, getSessionPsychologist } from "@/lib/auth";
import { authLogIp, logAuthEvent } from "@/lib/auth-log";

/** DELETE /api/psych/logout — خروج روانشناس؛ ابتدا لاگ ثبت و سپس نشست ابطال می‌شود. */
export async function DELETE(req: NextRequest) {
  const psy = await getSessionPsychologist().catch(() => null);
  await logAuthEvent({
    who: "psychologist",
    action: "logout",
    ip: authLogIp(req),
    detail: psy?.name ? `روانشناس: ${psy.name.slice(0, 80)}` : null,
  });
  await clearPsychSessionCookie();
  return NextResponse.json({ ok: true });
}
