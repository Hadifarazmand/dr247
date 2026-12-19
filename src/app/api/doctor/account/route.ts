import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor, hashPassword, verifyPassword } from "@/lib/auth";
import { logAuthEvent, authLogIp } from "@/lib/auth-log";
import { logCredentialEvent, credentialIp } from "@/lib/credential-log";
import { rateLimit, requestIp } from "@/lib/rate-limit";

/**
 * POST /api/doctor/account — تغییر نام کاربری پزشک توسط خودش (خواسته صاحب سایت)
 * - الزام امنیتی: رمز فعلی برای هر تغییر (نام کاربری یا رمز) الزامی است
 * - نام کاربری: حروف لاتین کوچک + رقم، ۳ تا ۲۰ کاراکتر، یکتا در کل سامانه
 * - به‌محض تغییر، گزارش در «لاگ ورود» پنل ادمین ثبت می‌شود تا ادمین رصد کند
 *   (نام کاربری جدید همان لحظه در پنل ادمین و همه‌جا اعمال می‌شود)
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(`doctor-account:${requestIp(req)}`, 6, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "درخواست‌های بیش از حد؛ کمی بعد تلاش کنید" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword = String(body.currentPassword ?? "");
    const newUsername = String(body.newUsername ?? "").trim().toLowerCase();
    const newPassword = String(body.newPassword ?? "");

    if (!verifyPassword(currentPassword, doctor.passwordHash)) {
      return NextResponse.json({ error: "رمز عبور فعلی اشتباه است" }, { status: 400 });
    }

    /* ---------- تغییر نام کاربری ---------- */
    if (newUsername && newUsername !== doctor.username) {
      if (!/^[a-z0-9._]{3,20}$/.test(newUsername)) {
        return NextResponse.json(
          { error: "نام کاربری باید ۳ تا ۲۰ کاراکتر و فقط حروف لاتین کوچک، رقم، نقطه یا زیرخط باشد" },
          { status: 400 }
        );
      }
      const taken = await db.doctor.findUnique({ where: { username: newUsername }, select: { id: true } });
      if (taken && taken.id !== doctor.id) {
        return NextResponse.json({ error: "این نام کاربری قبلاً گرفته شده است؛ نام دیگری انتخاب کنید" }, { status: 409 });
      }
      const oldUsername = doctor.username;
      await db.doctor.update({
        where: { id: doctor.id },
        data: { username: newUsername },
      });
      /* گزارش به ادمین — در تب «لاگ ورود» پنل مدیریت قابل رصد است */
      await logAuthEvent({
        who: "doctor",
        action: "change",
        ip: authLogIp(req),
        detail: `پزشک ${doctor.name} نام کاربری خود را از «${oldUsername}» به «${newUsername}» تغییر داد`,
      });
      /* رصد تغییر اطلاعات ورود — ادمین با کلیک روی نام پزشک می‌بیند */
      await logCredentialEvent({
        who: "doctor",
        refId: doctor.id,
        personName: doctor.name,
        oldUsername,
        newUsername,
        passwordChanged: false,
        by: "self",
        ip: credentialIp(req),
      });
      return NextResponse.json({ ok: true, username: newUsername, message: "نام کاربری با موفقیت تغییر کرد" });
    }

    /* ---------- تغییر رمز عبور (همان قابلیت قبلی، در همین نقطه امن) ---------- */
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json({ error: "رمز جدید باید حداقل ۶ کاراکتر باشد" }, { status: 400 });
      }
      await db.doctor.update({
        where: { id: doctor.id },
        data: { passwordHash: hashPassword(newPassword) },
      });
      await logAuthEvent({
        who: "doctor",
        action: "change",
        ip: authLogIp(req),
        detail: `پزشک ${doctor.name} (${doctor.username}) رمز عبور خود را تغییر داد`,
      });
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
    }

    return NextResponse.json({ error: "چیزی برای تغییر ارسال نشده است" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/doctor/account error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی حساب" }, { status: 500 });
  }
}
