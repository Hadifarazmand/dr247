import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit, requestIp } from "@/lib/rate-limit";

/* ============================================================
   پیگیری عمومی درخواست مشاوره با کد PSY-XXXXXX
   مراجع کد را از فرم ثبت گرفته و در صفحهٔ پیگیری وارد می‌کند:
   - وضعیت درخواست (ثبت شد / ارسال برای مشاور / در حال مشاوره / انجام شد)
   - نام و عنوان مشاورِ انتخاب‌شده توسط ادمین
   - اگر مشاور اتاق تماس صوتی باز کرده باشد → امکان پیوستن
   - اگر مشاور لینک گوگل‌میت گذاشته باشد → نمایش لینک
   سرعت + امنیت: فقط اطلاعات عمومیِ لازم برمی‌گردد؛ توضیح خصوصی برنمی‌گردد.
   ============================================================ */
export const dynamic = "force-dynamic";

const STEP = ["submitted", "sent", "in_progress", "done"] as const;

export async function GET(req: NextRequest) {
  try {
    const rl = rateLimit(`psy-track:${requestIp(req)}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "درخواست‌ها زیاد است؛ کمی بعد تلاش کنید" }, { status: 429 });
    }

    /* پارامتر code = کد پیگیری PSY یا room = کد اتاق تماس CR */
    const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
    const room = (req.nextUrl.searchParams.get("room") ?? "").trim().toUpperCase();

    if (room) {
      /* حالت اتاق تماس — صفحهٔ psych-room فقط نام‌ها و وضعیت روم را می‌خواهد */
      const row = await db.counselingRequest.findFirst({
        where: { callRoomCode: room },
        include: { psychologist: { select: { name: true, title: true } } },
      });
      if (!row) {
        return NextResponse.json({ error: "اتاق تماس پیدا نشد" }, { status: 404 });
      }
      return NextResponse.json({
        room: {
          code: room,
          callStatus: row.callStatus,
          clientName: row.name,
          psychologistName: row.psychologist?.name ?? "مشاور",
          psychologistTitle: row.psychologist?.title ?? "مشاور",
        },
      });
    }

    if (!/^PSY-[A-Z0-9]{6}$/.test(code)) {
      return NextResponse.json({ error: "کد پیگیری مشاوره را درست وارد کنید (مثلاً PSY-K4M2XQ)" }, { status: 400 });
    }

    const row = await db.counselingRequest.findUnique({
      where: { trackCode: code },
      include: { psychologist: { select: { name: true, title: true } } },
    });
    if (!row) {
      return NextResponse.json({ error: "درخواستی با این کد پیگیری پیدا نشد" }, { status: 404 });
    }

    return NextResponse.json({
      request: {
        trackCode: row.trackCode,
        name: row.name,
        topic: row.topic,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        psychologist: row.psychologist
          ? { name: row.psychologist.name, title: row.psychologist.title }
          : null,
        callStatus: row.callStatus,
        callRoomCode: row.callRoomCode,
        meetLink: row.meetLink,
      },
      steps: STEP,
    });
  } catch (error) {
    console.error("GET /api/counseling-track error:", error);
    return NextResponse.json({ error: "خطا در پیگیری درخواست" }, { status: 500 });
  }
}
