import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { notifySiteEvent } from "@/lib/notify-all";

/* ============================================================
   همکاری با دکتر ۲۴۷ — ثبت درخواست پزشک / درمانگاه
   فرم از صفحه «همکاری با دکتر247» پر می‌شود؛ پیگیری تلفنی است و
   هیچ کد رهگیری صادر نمی‌شود. داده تماس با AES-256-GCM رمز می‌شود.
   kind: doctor (پزشک) | clinic (درمانگاه)
   ============================================================ */

const KINDS = new Set(["doctor", "clinic"]);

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
    const kind = String(body.kind ?? "doctor").trim();
    const name = String(body.name ?? "").trim().slice(0, 120);
    const address = String(body.address ?? "").trim().slice(0, 500);
    const note = String(body.note ?? "").trim().slice(0, 500) || null;
    const phone = normPhone(String(body.phone ?? ""));

    if (!KINDS.has(kind)) {
      return NextResponse.json({ error: "نوع همکاری نامعتبر است" }, { status: 400 });
    }
    if (name.length < 3) {
      return NextResponse.json(
        { error: kind === "clinic" ? "نام درمانگاه را کامل بنویسید" : "نام و نام خانوادگی را کامل بنویسید" },
        { status: 400 }
      );
    }
    if (!phone) {
      return NextResponse.json({ error: "شماره تماس باید ۱۱ رقم و با ۰۹ شروع شود" }, { status: 400 });
    }
    if (address.length < 10) {
      return NextResponse.json({ error: "آدرس را کامل بنویسید (حداقل ۱۰ حرف)" }, { status: 400 });
    }

    await db.partnerRequest.create({
      data: { kind, name, phone, address, note, status: "new" },
    });

    /* پل بله/تلگرام — درخواست همکاری جدید برای مدیر */
    void notifySiteEvent({
      kind: "partner",
      title: kind === "clinic" ? "درخواست همکاری جدید درمانگاه" : "درخواست همکاری جدید پزشک",
      lines: [`نام: ${name}`, `موبایل: ${phone}`],
    });

    return NextResponse.json(
      {
        ok: true,
        message:
          "درخواست همکاری شما ثبت شد؛ به‌زودی برای گفت‌وگو درباره جزئیات همکاری با شما تماس می‌گیریم.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/partner error:", error);
    return NextResponse.json({ error: "خطا در ثبت درخواست همکاری" }, { status: 500 });
  }
}
