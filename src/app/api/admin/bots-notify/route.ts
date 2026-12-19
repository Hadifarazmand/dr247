import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  readBotsNotifyConfig,
  saveBotsNotifyConfig,
  sendBotsMessage,
  sendDoctorBotsMessage,
  readDoctorBotsConfig,
  buildBotMessage,
  maskSecret,
  verifyBotToken,
  BOT_EVENT_LABELS,
  DEFAULT_BALE_API_BASE,
  DEFAULT_TELEGRAM_API_BASE,
  type BotEventKind,
} from "@/lib/bots-notify";

/* ============================================================
   پل اعلان بله و تلگرام — تنظیمات پنل مدیریت
   GET  → وضعیت فعلی (توکن‌ها ماسک می‌شوند تا در مرورگر لو نروند)
   POST → ذخیرهٔ تنظیمات + ارسال پیام آزمایشی اختیاری (test: true)
   فیلدهای خالی توکن/چت، مقدار قبلی را نگه می‌دارند تا پاک‌شدن
   تصادفی رخ ندهد.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const cfg = await readBotsNotifyConfig();
    return NextResponse.json(
      {
        enabled: cfg.enabled,
        baleTokenMasked: maskSecret(cfg.baleToken),
        baleChat: cfg.baleChat,
        baleApiBase: cfg.baleApiBase,
        tgTokenMasked: maskSecret(cfg.tgToken),
        tgChat: cfg.tgChat,
        tgApiBase: cfg.tgApiBase,
        events: cfg.events,
        defaults: { baleApiBase: DEFAULT_BALE_API_BASE, tgApiBase: DEFAULT_TELEGRAM_API_BASE },
        labels: BOT_EVENT_LABELS,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/bots-notify error:", error);
    return NextResponse.json({ error: "خطا در خواندن تنظیمات اعلان" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    /* ---------- عیب‌یابی توکن با getMe — بدون ارسال پیام ----------
       اگر ادمین مطمئن نیست توکن درست است، با این اکشن سلامت توکن
       هر دو کانال جداگانه بررسی می‌شود (پیامی جایی فرستاده نمی‌شود). */
    if (body.verify === true) {
      const cfg = await readBotsNotifyConfig();
      const bale = await verifyBotToken(cfg.baleApiBase, cfg.baleToken);
      const telegram = await verifyBotToken(cfg.tgApiBase, cfg.tgToken);
      return NextResponse.json({ ok: true, verify: { bale, telegram } });
    }

    /* ---------- تست اعلان شخصی یک پزشک (بدون ذخیره چیزی) ----------
       مورد ۱ کاربر: ادمین برای هر پزشک ربات بله/تلگرام تنظیم می‌کند؛
       با این اکشن یک پیام آزمایشی واقعی به ربات همان پزشک می‌رود. */
    if (typeof body.testDoctorId === "string" && body.testDoctorId.trim()) {
      const doctorId = body.testDoctorId.trim();
      const doc = await db.doctor.findUnique({
        where: { id: doctorId },
        select: { name: true },
      });
      if (!doc) {
        return NextResponse.json({ error: "پزشک یافت نشد" }, { status: 404 });
      }
      const cfg = await readDoctorBotsConfig(doctorId);
      const res = await sendDoctorBotsMessage(
        cfg,
        buildBotMessage({
          kind: "info",
          title: `پیام آزمایشی برای ${doc.name}`,
          lines: ["اتصال اعلان شخصی شما درست است؛ هر ویزیتی که برایتان ثبت شود همین‌جا پیام می‌رسد ✅"],
        })
      );
      return NextResponse.json({ ok: true, test: res });
    }

    const str = (v: unknown) => (typeof v === "string" ? v : undefined);
    const patch: Parameters<typeof saveBotsNotifyConfig>[0] = {};

    const baleToken = str(body.baleToken)?.trim();
    if (baleToken) patch.baleToken = baleToken;
    const baleChat = str(body.baleChat)?.trim();
    if (baleChat !== undefined) patch.baleChat = baleChat;
    const baleApiBase = str(body.baleApiBase)?.trim();
    if (baleApiBase !== undefined) patch.baleApiBase = baleApiBase || DEFAULT_BALE_API_BASE;

    const tgToken = str(body.tgToken)?.trim();
    if (tgToken) patch.tgToken = tgToken;
    const tgChat = str(body.tgChat)?.trim();
    if (tgChat !== undefined) patch.tgChat = tgChat;
    const tgApiBase = str(body.tgApiBase)?.trim();
    if (tgApiBase !== undefined) patch.tgApiBase = tgApiBase || DEFAULT_TELEGRAM_API_BASE;

    if (typeof body.enabled === "boolean") patch.enabled = body.enabled;
    if (body.events && typeof body.events === "object") {
      patch.events = body.events as Record<BotEventKind, boolean>;
    }

    const changed =
      Object.keys(patch).length > 0 ? Object.keys(patch).join(", ") : "هیچ فیلدی";

    await saveBotsNotifyConfig(patch);

    /* پیام آزمایشی — صرف‌نظر از خاموش/روشن بودن پل و از کلیدهای رویداد */
    if (body.test === true) {
      const res = await sendBotsMessage(
        buildBotMessage({
          kind: "info",
          title: "پیام آزمایشی اعلان",
          lines: [
            "اگر این پیام را می‌بینید، اتصال دکتر۲۴۷ به این کانال درست کار می‌کند ✅",
          ],
        })
      );
      return NextResponse.json({
        ok: true,
        saved: changed,
        test: res,
        message: "پیام آزمایشی ارسال شد — نتیجهٔ هر کانال جداگانه برگشت داده شد",
      });
    }

    return NextResponse.json({ ok: true, saved: changed, message: "تنظیمات اعلان ذخیره شد" });
  } catch (error) {
    console.error("POST /api/admin/bots-notify error:", error);
    return NextResponse.json({ error: "خطا در ذخیرهٔ تنظیمات اعلان" }, { status: 500 });
  }
}
