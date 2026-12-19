import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPsychologist } from "@/lib/auth";
import { decField } from "@/lib/crypto-fields";

/**
 * GET /api/psych/photo — عکس پروفایل روانشناسِ لاگین‌شده
 * عکس به‌صورت data URL رمزنگاری‌شده (AES-256-GCM) ذخیره شده است.
 */
export async function GET(_req: NextRequest) {
  const psy = await getSessionPsychologist();
  if (!psy || !psy.photo) {
    return new NextResponse("Not found", { status: 404 });
  }
  try {
    const raw = decField(psy.photo);
    const m = raw?.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return new NextResponse("Not found", { status: 404 });
    const buf = Buffer.from(m[2], "base64");
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": m[1],
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/psych/photo error:", error);
    return new NextResponse("Error", { status: 500 });
  }
}
