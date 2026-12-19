import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { publicDoctor, setSessionCookie, verifyPassword } from "@/lib/auth";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { authLogIp, logAuthEvent } from "@/lib/auth-log";

export async function POST(req: NextRequest) {
    /* مورد ۶ب — محدودسازی نرخ درخواست جلوی حملات brute-force */
    const rl = rateLimit(`login:doctor:${requestIp(req)}`, 8, 60000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "درخواست‌های بیش از حد؛ کمی بعد دوباره تلاش کنید" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

  try {
    const body = await req.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json({ error: "نام کاربری و رمز عبور الزامی است" }, { status: 400 });
    }

    const doctor = await db.doctor.findUnique({ where: { username } });
    if (!doctor || !verifyPassword(password, doctor.passwordHash)) {
      /* لاگ پنل پزشک — مورد درخواست کاربر: تلاش ناموفق هم برای ادمین ثبت می‌شود */
      await logAuthEvent({
        who: "doctor",
        action: "failed",
        ip: authLogIp(req),
        detail: `نام کاربری تلاش‌شده: ${username.slice(0, 60)}`,
      });
      return NextResponse.json({ error: "نام کاربری یا رمز عبور اشتباه است" }, { status: 401 });
    }

    /* ثبت آخرین ورود پزشک — بخش «کاربران سایت» پنل ادمین */
    await db.doctor
      .update({ where: { id: doctor.id }, data: { lastLoginAt: new Date() } })
      .catch(() => {});

    /* لاگ پنل پزشک — ورود موفق در گزارش پنل‌های ادمین ثبت می‌شود */
    await logAuthEvent({
      who: "doctor",
      action: "login",
      ip: authLogIp(req),
      detail: doctor.name ? `پزشک: ${doctor.name.slice(0, 80)}` : null,
    });

    const token = await setSessionCookie(doctor.id);
    /* token: کانال دوم برای محیط‌هایی که کوکی در iframe رد می‌شود */
    return NextResponse.json({ doctor: publicDoctor(doctor), token });
  } catch (error) {
    console.error("POST /api/doctor/login error:", error);
    return NextResponse.json({ error: "خطا در ورود. دوباره تلاش کنید." }, { status: 500 });
  }
}
