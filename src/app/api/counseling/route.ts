import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/phone";
import { notifySiteEvent } from "@/lib/notify-all";

/* ============================================================
   خدمات روانکاوی و مشاوره — فرم عمومی سایت
   کاربر اطلاعات خودش را ثبت می‌کند؛ پیگیری فقط تلفنی است.
   ثبت موفق → پاسخ «اطلاعات شما ثبت شد…» + اعلان فوری ادمین
   (زنگوله + صدا + نوتیف مرورگر) از مسیر activity-watch.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** برچسب‌های مجاز موضوع مشاوره — مقدار آزاد هم پذیرفته می‌شود */
const TOPICS = [
  "اضطراب و استرس",
  "افسردگی و خلق پایین",
  "مشکلات خانواده و زناشویی",
  "مشاوره کودک و نوجوان",
  "اعتماد به نفس و شخصیت",
  "مشاوره شغلی و تحصیلی",
  "سایر موضوعات",
];

export async function POST(req: NextRequest) {
  try {
    const rl = rateLimit(`counseling:${requestIp(req)}`, 5, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "تعداد درخواست‌ها زیاد است؛ چند لحظه بعد دوباره تلاش کنید" },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const topic = String(body.topic ?? "").trim();
    const preferredTime = String(body.preferredTime ?? "").trim();
    const description = String(body.description ?? "").trim();
    const ageRaw = Number(body.age);

    if (name.length < 2) {
      return NextResponse.json({ error: "نام و نام خانوادگی را کامل وارد کنید" }, { status: 400 });
    }
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return NextResponse.json({ error: "شماره موبایل ۱۱ رقمی معتبر (۰۹…) وارد کنید" }, { status: 400 });
    }
    if (!topic) {
      return NextResponse.json({ error: "موضوع مشاوره را انتخاب کنید" }, { status: 400 });
    }
    if (description.length < 5) {
      return NextResponse.json({ error: "توضیح کوتاهی از موضوع بنویسید" }, { status: 400 });
    }

    const age = Number.isFinite(ageRaw) && ageRaw > 0 && ageRaw < 120 ? Math.round(ageRaw) : null;

    /* کد پیگیری عمومی — PSY-XXXXXX؛ مراجع با آن وضعیت درخواست را در صفحه پیگیری می‌بیند */
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let trackCode = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      let out = "";
      for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
      const candidate = `PSY-${out}`;
      const dup = await db.counselingRequest.findUnique({ where: { trackCode: candidate } });
      if (!dup) {
        trackCode = candidate;
        break;
      }
    }

    const row = await db.counselingRequest.create({
      data: {
        trackCode,
        name: name.slice(0, 80),
        phone: normalizedPhone,
        age,
        topic: (TOPICS.includes(topic) ? topic : topic.slice(0, 80)),
        preferredTime: preferredTime.slice(0, 80) || null,
        description: description.slice(0, 1200),
      },
    });

    /* پل بله/تلگرام — درخواست روانکاوی/مشاوره برای مدیر */
    void notifySiteEvent({
      kind: "counseling",
      title: "درخواست جدید روانکاوی و مشاوره",
      lines: [`نام: ${row.name}`, `موبایل: ${row.phone}`, `موضوع: ${row.topic}`],
    });

    return NextResponse.json(
      {
        ok: true,
        id: row.id,
        trackCode: row.trackCode,
        message:
          "اطلاعات شما ثبت شد؛ کارشناسان ما به‌زودی آن را بررسی می‌کنند. کد پیگیری مشاوره‌تان را نگه دارید — با آن می‌توانید وضعیت و تماس مشاور را در صفحهٔ پیگیری ببینید.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/counseling error:", error);
    return NextResponse.json({ error: "خطا در ثبت درخواست مشاوره" }, { status: 500 });
  }
}
