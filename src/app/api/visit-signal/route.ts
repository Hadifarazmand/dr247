import { NextRequest, NextResponse } from "next/server";
import {
  joinRoom,
  leaveRoom,
  relaySignal,
  endCall,
  roomState,
  pollMessages,
  heartbeat,
} from "@/lib/signal-bus";

/**
 * GET /api/visit-signal?code=OV-XXXX&clientId=...&wait=15000
 * long-poll پیام‌های سیگنالینگ — هر کلاینت پیام‌های صف‌شده خودش را می‌گیرد.
 */
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code")?.trim().toUpperCase() ?? "";
    const clientId = req.nextUrl.searchParams.get("clientId")?.trim() ?? "";
    const wait = Math.min(25_000, Math.max(0, Number(req.nextUrl.searchParams.get("wait") ?? 0)));

    if (!code || !clientId) {
      return NextResponse.json({ error: "کد نشست و clientId الزامی است" }, { status: 400 });
    }

    heartbeat(code, clientId);
    const messages = await pollMessages(code, clientId, wait);
    return NextResponse.json({ messages });
  } catch (error) {
    console.error("GET /api/visit-signal error:", error);
    return NextResponse.json({ error: "خطا در سیگنالینگ" }, { status: 500 });
  }
}

/**
 * POST /api/visit-signal
 * body: { action: "join" | "signal" | "leave" | "end" | "state", code, clientId, role?, name?, data? }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action ?? "");
    const code = String(body.code ?? "").trim().toUpperCase();
    const clientId = String(body.clientId ?? "").trim();

    if (!action || !code || !clientId) {
      return NextResponse.json({ error: "action، code و clientId الزامی است" }, { status: 400 });
    }

    switch (action) {
      case "join": {
        /* نقش‌های مجاز: پزشک، بیمار و روانشناس/مشاور (تماس صوتی درون‌سایتی) */
        const role = body.role === "doctor" ? "doctor" : body.role === "psychologist" ? "psychologist" : "patient";
        const name = String(body.name ?? "").slice(0, 80);
        const res = joinRoom(code, clientId, role, name);
        return NextResponse.json({ ok: true, ...res });
      }
      case "signal": {
        const ok = relaySignal(code, clientId, body.data ?? {});
        if (!ok) {
          return NextResponse.json({ error: "اتاق یا کلاینت یافت نشد" }, { status: 404 });
        }
        return NextResponse.json({ ok: true });
      }
      case "leave": {
        leaveRoom(code, clientId);
        return NextResponse.json({ ok: true });
      }
      case "end": {
        endCall(code, clientId);
        return NextResponse.json({ ok: true });
      }
      case "state": {
        return NextResponse.json({ ok: true, ...roomState(code) });
      }
      default:
        return NextResponse.json({ error: "action نامعتبر" }, { status: 400 });
    }
  } catch (error) {
    console.error("POST /api/visit-signal error:", error);
    return NextResponse.json({ error: "خطا در سیگنالینگ" }, { status: 500 });
  }
}

/* long-poll ها نباید کش شوند */
export const dynamic = "force-dynamic";
