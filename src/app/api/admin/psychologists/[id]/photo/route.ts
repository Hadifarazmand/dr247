import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { decField } from "@/lib/crypto-fields";

/**
 * GET /api/admin/psychologists/[id]/photo — عکس پروفایل روانشناس (فقط ادمین)
 * عکس data URL رمزنگاری‌شده (AES-256-GCM) است و این‌جا رمزگشایی و سرو می‌شود.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    const { id } = await params;
    const psy = await db.psychologist.findUnique({ where: { id }, select: { photo: true } });
    const raw = psy?.photo ? decField(psy.photo) : null;
    const m = raw?.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) {
      return new NextResponse("Not found", { status: 404 });
    }
    const buf = Buffer.from(m[2], "base64");
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": m[1],
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/admin/psychologists/[id]/photo error:", error);
    return new NextResponse("Error", { status: 500 });
  }
}
