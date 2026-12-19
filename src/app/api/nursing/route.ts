import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { notifySiteEvent } from "@/lib/notify-all";

/* ============================================================
   مورد ۱۷ — ثبت درخواست خدمات پرستاری در منزل
   خدمت‌ها: iv (وصل سرم و تزریقات) | lab (نمونه‌گیری آزمایش) | dressing (پانسمان و زخم)
   کد رهگیری وجود ندارد — پیگیری تلفنی؛ فرم فقط به ادمین می‌رسد (مورد ۱۸).
   فیلدهای حساس (نام/موبایل/آدرس) در لایه db.ts با AES-256-GCM رمز می‌شوند.
   ============================================================ */

const SERVICES = new Set(["iv", "lab", "dressing"]);

/** rate-limit ساده در حافظه — حداکثر ۳ درخواست در دقیقه از هر IP */
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 3;
}

function normPhone(raw: string): string | null {
  const latin = String(raw ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\D/g, "");
  return /^09\d{9}$/.test(latin) ? latin : null;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";
    if (rateLimited(ip)) {
      return NextResponse.json(
        { error: "درخواست‌های زیاد؛ چند دقیقه بعد دوباره تلاش کنید" },
        { status: 429 }
      );
    }

    const body = await req.json();
    const service = String(body.service ?? "").trim();
    const name = String(body.name ?? "").trim().slice(0, 120);
    const address = String(body.address ?? "").trim().slice(0, 500);
    const note = String(body.note ?? "").trim().slice(0, 500) || null;
    const phone = normPhone(String(body.phone ?? ""));

    if (!SERVICES.has(service)) {
      return NextResponse.json({ error: "نوع خدمت نامعتبر است" }, { status: 400 });
    }
    if (name.length < 3) {
      return NextResponse.json({ error: "نام و نام خانوادگی را کامل بنویسید" }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ error: "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود" }, { status: 400 });
    }
    if (address.length < 10) {
      return NextResponse.json({ error: "آدرس دقیق را کامل بنویسید (حداقل ۱۰ حرف)" }, { status: 400 });
    }

    await db.nursingRequest.create({
      data: { service, name, phone, address, note, status: "new" },
    });

    /* پل بله/تلگرام — درخواست پرستاری جدید برای مدیر */
    void notifySiteEvent({
      kind: "nursing",
      title: "درخواست جدید پرستاری در منزل",
      lines: [
        `نام: ${name}`,
        `موبایل: ${phone}`,
        `خدمت: ${service === "iv" ? "وصل سرم و تزریقات" : service === "lab" ? "نمونه‌گیری آزمایش" : "پانسمان و زخم"}`,
      ],
    });

    return NextResponse.json(
      {
        ok: true,
        message:
          "درخواست شما ثبت شد؛ در اسرع وقت کارشناسان خدمات پرستاری در منزل با بیمار تماس می‌گیرند.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/nursing error:", error);
    return NextResponse.json({ error: "خطا در ثبت درخواست" }, { status: 500 });
  }
}
