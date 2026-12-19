import { NextRequest, NextResponse } from "next/server";
import { getSessionDoctor, hashPassword, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { logCredentialEvent, credentialIp } from "@/lib/credential-log";

export async function POST(req: NextRequest) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!verifyPassword(currentPassword, doctor.passwordHash)) {
      return NextResponse.json({ error: "رمز عبور فعلی اشتباه است" }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json({ error: "رمز جدید باید حداقل ۶ کاراکتر باشد" }, { status: 400 });
    }

    await db.doctor.update({
      where: { id: doctor.id },
      data: { passwordHash: hashPassword(newPassword) },
    });

    /* رصد توسط ادمین — با کلیک روی نام پزشک در تب کاربران سایت */
    await logCredentialEvent({
      who: "doctor",
      refId: doctor.id,
      personName: doctor.name,
      oldUsername: doctor.username,
      newUsername: doctor.username,
      passwordChanged: true,
      newPassword,
      by: "self",
      ip: credentialIp(req),
    });

    return NextResponse.json({ ok: true, message: "رمز عبور با موفقیت تغییر کرد" });
  } catch (error) {
    console.error("POST /api/doctor/password error:", error);
    return NextResponse.json({ error: "خطا در تغییر رمز عبور" }, { status: 500 });
  }
}
