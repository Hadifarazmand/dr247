import { NextRequest, NextResponse } from "next/server";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import {
  clearAccountantSessionCookie,
  setAccountantSessionCookie,
} from "@/lib/auth";
import { verifyAccountantIdentity, ensureAccountantCredentialsFromEnv } from "@/lib/clinics";
import { authLogIp, logAuthEvent } from "@/lib/auth-log";

/**
 * POST /api/accountant/login — ورود پنل حسابدار (مورد ۱۹).
 * DELETE — خروج.
 */
export async function POST(req: NextRequest) {
  /* ضد brute-force — مثل ورود پزشک/ادمین */
  const rl = rateLimit(`login:accountant:${requestIp(req)}`, 8, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "درخواست‌های بیش از حد؛ کمی بعد دوباره تلاش کنید" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    if (!username || !password) {
      return NextResponse.json({ error: "نام کاربری و رمز عبور را وارد کنید" }, { status: 400 });
    }
    /* خودترمیمی: اگر دیتابیس اعتبارنامه حسابدار ندارد ولی PANEL_ACC_* در env
       سرور هست، همین‌جا ثبت می‌شود تا ورود همیشه کار کند */
    if (!(await ensureAccountantCredentialsFromEnv())) {
      return NextResponse.json({ error: "اعتبارنامه حسابدار هنوز مقداردهی نشده است — روی سرور اجرا کن: bash /opt/dr247/deploy/fix-login.sh" }, { status: 409 });
    }

    const ok = await verifyAccountantIdentity(username, password);
    if (!ok) {
      /* مورد ۱۲: تلاش ناموفق حسابدار هم در لاگ ادمین ثبت می‌شود */
      await logAuthEvent({ who: "accountant", action: "failed", ip: authLogIp(req) });
      return NextResponse.json({ error: "نام کاربری یا رمز عبور اشتباه است" }, { status: 401 });
    }

    const token = await setAccountantSessionCookie();
    /* مورد ۱۲: ورود حسابدار در لاگ ادمین ثبت می‌شود */
    await logAuthEvent({ who: "accountant", action: "login", ip: authLogIp(req) });
    /* token: کانال دوم برای محیط‌هایی که کوکی در iframe رد می‌شود */
    return NextResponse.json({ ok: true, token, message: "خوش آمدید حسابدار 🧮" });
  } catch (error) {
    console.error("POST /api/accountant/login error:", error);
    return NextResponse.json({ error: "خطا در ورود. دوباره تلاش کنید." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  await logAuthEvent({ who: "accountant", action: "logout", ip: authLogIp(req) });
  await clearAccountantSessionCookie();
  return NextResponse.json({ ok: true });
}
