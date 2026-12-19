import { NextRequest, NextResponse } from "next/server";
import { clearAdminSessionCookie, setAdminSessionCookie } from "@/lib/auth";
import { verifyAdminIdentity, ensureAdminCredentialsFromEnv } from "@/lib/clinics";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { authLogIp, logAuthEvent } from "@/lib/auth-log";

/** Admin login — the only gate to the system-administration panel.
 *  مورد ۴: ورود با «یوزر + رمز»؛ کوکی نشست نیز نشستی (با بستن مرورگر می‌میرد). */
export async function POST(req: NextRequest) {
    /* مورد ۶ب — محدودسازی نرخ درخواست جلوی حملات brute-force */
    const rl = rateLimit(`login:admin:${requestIp(req)}`, 8, 60000);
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
    const ok = await (async () => {
      /* خودترمیمی: اگر دیتابیس اعتبارنامه ندارد ولی PANEL_* در env سرور هست،
         همین‌جا ثبت می‌شود تا ورود همیشه کار کند (رفع فوری خطای ۴۰۹ سرور) */
      if (!(await ensureAdminCredentialsFromEnv())) return "no-credentials" as const;
      return (await verifyAdminIdentity(username, password)) ? "ok" as const : "bad" as const;
    })();
    if (ok !== "ok") {
      /* مورد ۱۲: تلاش ناموفق در لاگ پنل‌های مدیریتی ثبت می‌شود */
      await logAuthEvent({ who: "admin", action: "failed", ip: authLogIp(req), detail: `نام کاربری تلاش‌شده: ${username.slice(0, 60)}` });
      if (ok === "no-credentials") {
        return NextResponse.json({ error: "اعتبارنامه مدیر هنوز مقداردهی نشده است — روی سرور اجرا کن: bash /opt/dr247/deploy/fix-login.sh" }, { status: 409 });
      }
      return NextResponse.json({ error: "نام کاربری یا رمز عبور اشتباه است" }, { status: 401 });
    }
    const token = await setAdminSessionCookie();
    /* مورد ۱۲: ورود موفق ادمین در لاگ ثبت می‌شود */
    await logAuthEvent({ who: "admin", action: "login", ip: authLogIp(req) });
    /* token: کانال دوم برای محیط‌هایی که کوکی در iframe رد می‌شود */
    return NextResponse.json({ ok: true, token });
  } catch (error) {
    console.error("POST /api/admin/login error:", error);
    return NextResponse.json({ error: "خطا در ورود مدیر" }, { status: 500 });
  }
}

/** Admin logout */
export async function DELETE(req: NextRequest) {
  await logAuthEvent({ who: "admin", action: "logout", ip: authLogIp(req) });
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
