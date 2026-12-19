import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { decField } from "@/lib/crypto-fields";

/**
 * GET /api/doctors/[id]/photo — عکس پروفایل پزشک (مورد ۴)
 * عکس به‌صورت data URL رمزنگاری‌شده (AES-256-GCM) در دیتابیس ذخیره شده؛
 * این روت آن را رمزگشایی و به‌صورت ایمیج سرو می‌کند.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const doctor = await db.doctor.findUnique({
      where: { id },
      select: { photo: true },
    });
    const raw = doctor?.photo ? decField(doctor.photo) : null;
    const m = raw?.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) {
      return new NextResponse("Not found", { status: 404 });
    }
    const buf = Buffer.from(m[2], "base64");
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": m[1],
        /* کش کوتاه سمت مرورگر — آپدیت عکس حداکثر تا ۵ دقیقه دیده می‌شود */
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/doctors/[id]/photo error:", error);
    return new NextResponse("Error", { status: 500 });
  }
}
