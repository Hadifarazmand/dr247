import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPsychologist } from "@/lib/auth";
import { notifyPsychologistEvent } from "@/lib/notify-all";

/**
 * GET /api/psych/clients — فهرست مراجعینی که ادمین برای این مشاور ارسال کرده
 * فقط درخواست‌هایی با psychologistId = خودِ مشاور برمی‌گردد؛ نه همهٔ درخواست‌ها.
 */
export async function GET() {
  const psy = await getSessionPsychologist();
  if (!psy) {
    return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
  }
  const requests = await db.counselingRequest.findMany({
    where: { psychologistId: psy.id },
    orderBy: { createdAt: "desc" },
  });
  const counts = {
    all: requests.length,
    new: requests.filter((r) => r.status === "sent").length,
    in_progress: requests.filter((r) => r.status === "in_progress").length,
    done: requests.filter((r) => r.status === "done").length,
    cancelled: requests.filter((r) => r.status === "cancelled").length,
  };
  return NextResponse.json({
    requests: requests.map((r) => ({
      id: r.id,
      trackCode: r.trackCode,
      name: r.name,
      phone: r.phone,
      age: r.age,
      topic: r.topic,
      preferredTime: r.preferredTime,
      description: r.description,
      status: r.status,
      meetLink: r.meetLink,
      callStatus: r.callStatus,
      callRoomCode: r.callRoomCode,
      createdAt: r.createdAt.toISOString(),
      sentAt: r.sentAt?.toISOString() ?? null,
    })),
    counts,
  });
}

/**
 * PATCH /api/psych/clients — اقدام مشاور روی مراجع خودش
 * body: { id, action: "start" | "done" | "cancelled" | "meet", meetLink? }
 *   meet → ذخیره لینک گوگل‌میت برای این مراجع (در پیگیری عمومی نمایش داده می‌شود)
 */
export async function PATCH(req: NextRequest) {
  const psy = await getSessionPsychologist();
  if (!psy) {
    return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const action = String(body.action ?? "").trim();
    if (!id || !["start", "done", "cancelled", "meet"].includes(action)) {
      return NextResponse.json({ error: "پارامتر نامعتبر است" }, { status: 400 });
    }
    /* امنیت: فقط مراجعِ خودِ مشاور */
    const row = await db.counselingRequest.findFirst({ where: { id, psychologistId: psy.id } });
    if (!row) {
      return NextResponse.json({ error: "این مراجع در فهرست شما نیست" }, { status: 404 });
    }

    /* ذخیره لینک گوگل‌میت */
    if (action === "meet") {
      const link = String(body.meetLink ?? "").trim();
      if (!/^https:\/\/(meet\.google\.com|[^"'\s]+)$/i.test(link) || link.length > 300) {
        return NextResponse.json({ error: "لینک گوگل‌میت معتبر نیست" }, { status: 400 });
      }
      await db.counselingRequest.update({ where: { id }, data: { meetLink: link } });
      return NextResponse.json({ ok: true });
    }

    const status = action === "start" ? "in_progress" : action;
    await db.counselingRequest.update({ where: { id }, data: { status } });

    /* اعلان شخصی مشاور — فقط برای تأیید اکشن؛ بی‌صدا در صورت خطا */
    if (action !== "start") {
      void notifyPsychologistEvent(psy.id, {
        title: action === "done" ? "مشاوره ثبت‌شده به «انجام شد» تغییر کرد" : "یک مشاوره لغو شد",
        lines: [`مراجع: ${row.name}`, `موضوع: ${row.topic}`],
        psychologistName: psy.name,
      });
    }
    return NextResponse.json({ ok: true, status });
  } catch (error) {
    console.error("PATCH /api/psych/clients error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی مراجع" }, { status: 500 });
  }
}
