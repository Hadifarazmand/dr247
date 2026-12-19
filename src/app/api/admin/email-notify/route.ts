import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import {
  readEmailNotifyConfig,
  saveEmailNotifyConfig,
  sendEmailMessage,
  verifySmtpConnection,
  maskSmtpPass,
  isValidEmail,
  EMAIL_EVENT_LABELS,
  type EmailEventKind,
} from "@/lib/email-notify";

/* ============================================================
   پل اعلان ایمیلی — تنظیمات پنل مدیریت (مورد ۲ کاربر)
   GET  → وضعیت فعلی (رمز SMTP ماسک می‌شود تا در مرورگر لو نرود)
   POST → ذخیرهٔ تنظیمات + اکشن‌های:
            { test: true }              → ارسال ایمیل آزمایشی به گیرندهٔ مدیر
            { testOnly: true, testTo }  → ارسال آزمایشی به آدرس دلخواه
            { verify: true }            → فقط تست اتصال SMTP بدون ارسال نامه
   فیلدهای خالی رمز مقدار قبلی را نگه می‌دارند تا پاک‌شدن تصادفی
   رخ ندهد.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const cfg = await readEmailNotifyConfig();
    return NextResponse.json(
      {
        enabled: cfg.enabled,
        smtpHost: cfg.smtpHost,
        smtpPort: cfg.smtpPort,
        smtpSecure: cfg.smtpSecure,
        smtpUser: cfg.smtpUser,
        smtpPassMasked: maskSmtpPass(cfg.smtpPass),
        from: cfg.from,
        fromName: cfg.fromName,
        adminTo: cfg.adminTo.join(", "),
        events: cfg.events,
        smtpReady: cfg.smtpReady,
        source: cfg.source,
        labels: EMAIL_EVENT_LABELS,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/email-notify error:", error);
    return NextResponse.json({ error: "خطا در خواندن تنظیمات ایمیل" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    /* ---------- فقط تست اتصال SMTP (بدون ذخیره و بدون ارسال نامه) ---------- */
    if (body.verify === true) {
      const res = await verifySmtpConnection();
      return NextResponse.json({ ok: true, verify: res });
    }

    /* ---------- ارسال ایمیل آزمایشی بدون ذخیره چیزی ---------- */
    if (body.testOnly === true) {
      const to = typeof body.testTo === "string" && isValidEmail(body.testTo) ? body.testTo.trim() : "";
      if (!to) {
        return NextResponse.json({ error: "یک آدرس ایمیل معتبر برای تست وارد کنید" }, { status: 400 });
      }
      const res = await sendEmailMessage(to, "دکتر۲۴۷ | پیام آزمایشی اعلان ایمیلی", {
        kind: "info",
        title: "پیام آزمایشی اعلان ایمیلی",
        lines: ["اگر این ایمیل را می‌بینید، تنظیمات SMTP دکتر۲۴۷ درست است و از این پس هر درخواستِ ثبت‌شده به همین شکل اطلاع‌رسانی می‌شود ✅"],
      });
      return NextResponse.json({ ok: true, test: res });
    }

    /* ---------- ذخیره تنظیمات ---------- */
    const patch: Parameters<typeof saveEmailNotifyConfig>[0] = {};
    if (typeof body.enabled === "boolean") patch.enabled = body.enabled;
    if (typeof body.smtpHost === "string") patch.smtpHost = body.smtpHost;
    if (body.smtpPort !== undefined && String(body.smtpPort).trim() !== "") patch.smtpPort = body.smtpPort as string;
    if (typeof body.smtpSecure === "boolean") patch.smtpSecure = body.smtpSecure;
    if (typeof body.smtpUser === "string") patch.smtpUser = body.smtpUser;
    if (typeof body.smtpPass === "string" && body.smtpPass.trim() !== "") patch.smtpPass = body.smtpPass;
    if (typeof body.from === "string") patch.from = body.from;
    if (typeof body.fromName === "string") patch.fromName = body.fromName;
    if (typeof body.adminTo === "string") {
      const recips = body.adminTo.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
      for (const r of recips) {
        if (!isValidEmail(r)) {
          return NextResponse.json({ error: `آدرس ایمیل معتبر نیست: ${r}` }, { status: 400 });
        }
      }
      patch.adminTo = body.adminTo;
    }
    if (body.events && typeof body.events === "object") {
      patch.events = body.events as Record<EmailEventKind, boolean>;
    }

    const changed = Object.keys(patch).length > 0 ? Object.keys(patch).join(", ") : "هیچ فیلدی";
    await saveEmailNotifyConfig(patch);

    /* ---------- ذخیره + ارسال ایمیل آزمایشی به گیرنده‌های مدیر ---------- */
    if (body.test === true) {
      const cfg = await readEmailNotifyConfig();
      const res = await sendEmailMessage(cfg.adminTo, "دکتر۲۴۷ | پیام آزمایشی اعلان ایمیلی", {
        kind: "info",
        title: "پیام آزمایشی اعلان ایمیلی",
        lines: ["اگر این ایمیل را می‌بینید، تنظیمات SMTP دکتر۲۴۷ درست است ✅", "از این پس هر درخواستِ ثبت‌شدهٔ سایت (ویزیت، سفارش دارو، ثبت‌نام و…) با همین شکل به این ایمیل اطلاع داده می‌شود."],
      });
      return NextResponse.json({ ok: true, saved: changed, test: res, message: "تنظیمات ذخیره شد — نتیجهٔ ارسال آزمایشی برگشت داده شد" });
    }

    return NextResponse.json({ ok: true, saved: changed, message: "تنظیمات اعلان ایمیلی ذخیره شد" });
  } catch (error) {
    console.error("POST /api/admin/email-notify error:", error);
    return NextResponse.json({ error: "خطا در ذخیرهٔ تنظیمات ایمیل" }, { status: 500 });
  }
}
