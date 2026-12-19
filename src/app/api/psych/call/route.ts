import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPsychologist } from "@/lib/auth";

/** ساخت کد اتاق تماس صوتی — CR-XXXXXX */
function makeRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `CR-${out}`;
}

/**
 * POST /api/psych/call — اتاق تماس صوتی درون‌سایتی بین مشاور و مراجع
 * body: { id, action: "create" | "end" }
 *   create → کد روم ساخته/باز می‌شود؛ مراجع از صفحهٔ پیگیری «پیوستن» را می‌بیند
 *   end    → روم بسته و وضعیت تماس «ended» می‌شود (تماس دیگر جریان ندارد)
 */
export async function POST(req: NextRequest) {
  const psy = await getSessionPsychologist();
  if (!psy) {
    return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const action = String(body.action ?? "").trim();
    if (!id || !["create", "end"].includes(action)) {
      return NextResponse.json({ error: "پارامتر نامعتبر است" }, { status: 400 });
    }
    /* امنیت: فقط مراجعِ خودِ مشاور */
    const row = await db.counselingRequest.findFirst({ where: { id, psychologistId: psy.id } });
    if (!row) {
      return NextResponse.json({ error: "این مراجع در فهرست شما نیست" }, { status: 404 });
    }

    if (action === "create") {
      const roomCode = row.callStatus === "open" && row.callRoomCode ? row.callRoomCode : makeRoomCode();
      await db.counselingRequest.update({
        where: { id },
        data: { callStatus: "open", callRoomCode: roomCode },
      });
      return NextResponse.json({ ok: true, roomCode, callStatus: "open" });
    }

    /* end — قطع کامل تماس؛ هر دو طرف پیام call-ended می‌گیرند و روم دیگر باز نیست */
    await db.counselingRequest.update({
      where: { id },
      data: { callStatus: "ended" },
    });
    return NextResponse.json({ ok: true, callStatus: "ended" });
  } catch (error) {
    console.error("POST /api/psych/call error:", error);
    return NextResponse.json({ error: "خطا در مدیریت اتاق تماس" }, { status: 500 });
  }
}
