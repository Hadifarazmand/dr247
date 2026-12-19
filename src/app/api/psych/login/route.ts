import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  clearPsychSessionCookie,
  getSessionPsychologist,
  setPsychSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { authLogIp, logAuthEvent } from "@/lib/auth-log";

/**
 * POST /api/psych/login — ورود روانشناس/مشاور به پنل اختصاصی
 * یوزرنیم و پسورد توسط ادمین در پنل مدیریت تعریف می‌شود.
 */
export async function POST(req: NextRequest) {
  /* محدودسازی نرخ — جلوی حملات brute-force */
  const rl = rateLimit(`login:psych:${requestIp(req)}`, 8, 60_000);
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
      return NextResponse.json({ error: "نام کاربری و رمز عبور را وارد کنید" }, { status: 400 });
    }

    const psy = await db.psychologist.findUnique({ where: { username } });
    if (!psy || !verifyPassword(password, psy.passwordHash)) {
      /* لاگ پنل روانشناس — تلاش ناموفق هم برای ادمین ثبت می‌شود */
      await logAuthEvent({
        who: "psychologist",
        action: "failed",
        ip: authLogIp(req),
        detail: `نام کاربری تلاش‌شده: ${username.slice(0, 60)}`,
      });
      return NextResponse.json({ error: "نام کاربری یا رمز عبور اشتباه است" }, { status: 401 });
    }
    if (!psy.isActive) {
      return NextResponse.json({ error: "حساب شما توسط مدیریت غیرفعال شده است" }, { status: 403 });
    }

    await db.psychologist.update({ where: { id: psy.id }, data: { lastLoginAt: new Date() } });
    /* لاگ پنل روانشناس — ورود موفق در گزارش پنل‌های ادمین ثبت می‌شود */
    await logAuthEvent({
      who: "psychologist",
      action: "login",
      ip: authLogIp(req),
      detail: `روانشناس: ${psy.name.slice(0, 80)}`,
    });
    const token = await setPsychSessionCookie(psy.id);
    return NextResponse.json({ ok: true, token, name: psy.name, title: psy.title });
  } catch (error) {
    console.error("POST /api/psych/login error:", error);
    return NextResponse.json({ error: "خطا در ورود" }, { status: 500 });
  }
}

/** DELETE /api/psych/login — خروج از پنل روانشناس */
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
