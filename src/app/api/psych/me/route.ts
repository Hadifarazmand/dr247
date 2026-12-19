import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPsychologist, hashPassword } from "@/lib/auth";
import { savePsychologistBotsConfig } from "@/lib/bots-notify";
import { logCredentialEvent, credentialIp } from "@/lib/credential-log";

/**
 * GET /api/psych/me — پروفایل روانشناس لاگین‌شده
 * PATCH — به‌روزرسانی تنظیمات اعلان شخصی بله/تلگرام (+ تغییر رمز اختیاری)
 */
export async function GET() {
  const psy = await getSessionPsychologist();
  if (!psy) {
    return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
  }
  return NextResponse.json({
    psychologist: {
      id: psy.id,
      name: psy.name,
      title: psy.title,
      bio: psy.bio ?? "",
      username: psy.username,
      hasPhoto: Boolean(psy.photo),
      notify: {
        enabled: psy.notifyBotsEnabled,
        baleToken: psy.notifyBaleToken,
        baleChat: psy.notifyBaleChat,
        tgToken: psy.notifyTelegramToken,
        tgChat: psy.notifyTelegramChat,
      },
    },
  });
}

export async function PATCH(req: NextRequest) {
  const psy = await getSessionPsychologist();
  if (!psy) {
    return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    await savePsychologistBotsConfig(psy.id, {
      enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
      baleToken: typeof body.baleToken === "string" ? body.baleToken.trim() : undefined,
      baleChat: typeof body.baleChat === "string" ? body.baleChat.trim() : undefined,
      tgToken: typeof body.tgToken === "string" ? body.tgToken.trim() : undefined,
      tgChat: typeof body.tgChat === "string" ? body.tgChat.trim() : undefined,
    });
    /* رمز عبور اختیاری — اگر فرستاده شود عوض می‌شود */
    if (typeof body.newPassword === "string" && body.newPassword.trim().length >= 6) {
      const newPassword = body.newPassword.trim();
      await db.psychologist.update({
        where: { id: psy.id },
        data: { passwordHash: hashPassword(newPassword) },
      });
      /* رصد توسط ادمین — با کلیک روی نام مشاور در تب کاربران سایت */
      await logCredentialEvent({
        who: "psychologist",
        refId: psy.id,
        personName: psy.name,
        oldUsername: psy.username,
        newUsername: psy.username,
        passwordChanged: true,
        newPassword,
        by: "self",
        ip: credentialIp(req),
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/psych/me error:", error);
    return NextResponse.json({ error: "خطا در ذخیره تنظیمات" }, { status: 500 });
  }
}
