import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/* مورد ۹: داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * POST /api/feedback — ثبت نظرسنجی بیمار (ستاره + نظر)
 * نظرات ثبت‌شده بعد از ارسال در صفحه نظرسنجی و صفحه اصلی نمایش داده می‌شوند.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const city = String(body.city ?? "").trim() || null;
    const rating = Math.round(Number(body.rating));
    const comment = String(body.comment ?? "").trim();

    if (name.length < 2) {
      return NextResponse.json(
      { error: "نام خود را وارد کنید" },
      { status: 400, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
      { error: "امتیاز ستاره باید بین ۱ تا ۵ باشد" },
      { status: 400, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
    }
    if (comment.length < 5) {
      return NextResponse.json(
      { error: "متن نظر کوتاه است؛ کمی بیشتر بنویسید" },
      { status: 400, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
    }

    const feedback = await db.feedback.create({
      data: {
        name: name.slice(0, 60),
        city: city?.slice(0, 40) ?? null,
        rating,
        comment: comment.slice(0, 600),
      },
    });

    return NextResponse.json(
      { ok: true, id: feedback.id },
      { status: 201, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
  } catch (error) {
    console.error("POST /api/feedback error:", error);
    return NextResponse.json(
      { error: "خطا در ثبت نظر. دوباره تلاش کنید." },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
  }
}

/**
 * GET /api/feedback — نظرات عمومی (نمایش در سایت)
 * فقط نظرات نمایش‌پذیر؛ جدیدترین‌ها در ابتدا.
 */
export async function GET(req: NextRequest) {
  try {
    const take = Math.min(24, Math.max(1, Number(req.nextUrl.searchParams.get("take")) || 12));
    const items = await db.feedback.findMany({
      where: { visible: true },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, name: true, city: true, rating: true, comment: true, createdAt: true },
    });
    const avgAgg = await db.feedback.aggregate({
      where: { visible: true },
      _avg: { rating: true },
      _count: { rating: true },
    });
    return NextResponse.json(
      {
      feedback: items.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() })),
      average: avgAgg._avg.rating ? Math.round(avgAgg._avg.rating * 10) / 10 : null,
      count: avgAgg._count.rating,
    },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/feedback error:", error);
    return NextResponse.json(
      { feedback: [], average: null, count: 0 },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
