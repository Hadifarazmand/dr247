import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor } from "@/lib/auth";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import {
  readDoctorBotsConfig,
  sendDoctorBotsMessage,
  buildBotMessage,
  BOT_EVENT_LABELS,
} from "@/lib/bots-notify";

export const dynamic = "force-dynamic";

/**
 * GET /api/doctor/notify-config — تنظیمات اعلان شخصی بله/تلگرام + ایمیل خودِ پزشک
 * (مورد ۱ و ۲ کاربر: هر ویزیتِ ثبت‌شده برای پزشک، پیام در ربات خودش + ایمیل به خودش)
 */
export async function GET() {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    const cfg = await readDoctorBotsConfig(doctor.id);
    const full = await db.doctor.findUnique({ where: { id: doctor.id }, select: { notifyEmail: true } });
    return NextResponse.json(
      { ...cfg, email: (full?.notifyEmail ?? "").trim() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/doctor/notify-config error:", error);
    return NextResponse.json({ error: "خطا در دریافت تنظیمات" }, { status: 500 });
  }
}

/**
 * POST /api/doctor/notify-config
 *   - ذخیره تنظیمات: { enabled, baleToken, baleChat, tgToken, tgChat }
 *   - تست ارسال:    { test: true } → یک پیام آزمایشی واقعی به هر دو کانال می‌رود
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(`doctor-notify:${requestIp(req)}`, 12, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "درخواست‌های بیش از حد؛ کمی بعد تلاش کنید" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });

    const body = (await req.json()) as {
      enabled?: boolean;
      baleToken?: string;
      baleChat?: string;
      tgToken?: string;
      tgChat?: string;
      email?: string;
      test?: boolean;
    };

    /* ---------- تست ارسال با تنظیمات فعلی ذخیره‌شده ---------- */
    if (body.test) {
      const cfg = await readDoctorBotsConfig(doctor.id);
      const text = buildBotMessage({
        kind: "info",
        title: `پیام آزمایشی برای ${doctor.name}`,
        lines: [
          "اتصال اعلان شخصی پزشک درست است؛ از این پس هر ویزیتی که برای شما ثبت شود همین‌جا پیام می‌رسد.",
          `نوع رویداد پیش‌فرض: ${BOT_EVENT_LABELS.visit}`,
        ],
      });
      const res = await sendDoctorBotsMessage(cfg, text);
      return NextResponse.json(res);
    }

    /* ---------- ذخیره تنظیمات ---------- */
    const clean = (v: unknown) => String(v ?? "").trim().slice(0, 300);
    const patch: {
      notifyBotsEnabled?: boolean;
      notifyBaleToken?: string;
      notifyBaleChat?: string;
      notifyTelegramToken?: string;
      notifyTelegramChat?: string;
      notifyEmail?: string;
    } = {};
    if (typeof body.enabled === "boolean") patch.notifyBotsEnabled = body.enabled;
    if (typeof body.baleToken === "string") patch.notifyBaleToken = clean(body.baleToken);
    if (typeof body.baleChat === "string") patch.notifyBaleChat = clean(body.baleChat);
    if (typeof body.tgToken === "string") patch.notifyTelegramToken = clean(body.tgToken);
    if (typeof body.tgChat === "string") patch.notifyTelegramChat = clean(body.tgChat);
    if (typeof body.email === "string") {
      const email = clean(body.email);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return NextResponse.json({ error: "آدرس ایمیل معتبر نیست" }, { status: 400 });
      }
      patch.notifyEmail = email;
    }

    /* اگر فعال‌سازی خواسته شده، دست‌کم یک کانال (ربات یا ایمیل) باید کامل باشد */
    if (patch.notifyBotsEnabled === true) {
      const current = await readDoctorBotsConfig(doctor.id);
      const baleOk = (patch.notifyBaleToken ?? current.baleToken) && (patch.notifyBaleChat ?? current.baleChat);
      const tgOk = (patch.notifyTelegramToken ?? current.tgToken) && (patch.notifyTelegramChat ?? current.tgChat);
      const emailCur = await db.doctor.findUnique({ where: { id: doctor.id }, select: { notifyEmail: true } });
      const emailOk = patch.notifyEmail !== undefined ? Boolean(patch.notifyEmail) : Boolean(emailCur?.notifyEmail);
      if (!baleOk && !tgOk && !emailOk) {
        return NextResponse.json(
          { error: "برای فعال‌سازی، دست‌کم یک کانال (بله، تلگرام یا ایمیل) باید کامل باشد" },
          { status: 400 }
        );
      }
    }

    await db.doctor.update({ where: { id: doctor.id }, data: patch });
    const cfg = await readDoctorBotsConfig(doctor.id);
    const full = await db.doctor.findUnique({ where: { id: doctor.id }, select: { notifyEmail: true } });
    return NextResponse.json({ message: "تنظیمات اعلان ذخیره شد", ...cfg, email: (full?.notifyEmail ?? "").trim() });
  } catch (error) {
    console.error("POST /api/doctor/notify-config error:", error);
    return NextResponse.json({ error: "خطا در ذخیره تنظیمات" }, { status: 500 });
  }
}
