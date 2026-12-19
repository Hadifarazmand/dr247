import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/* ============================================================
   فایل عمومی هر مستند — نمایش inline یا دانلود
   /api/documents/[id]/file
   اسناد «عمومی» هستند (گواهی پزشکان و مجوزهای سایت)؛ فقط محتوای
   سند از دیتابیس خوانده و با mime درست رله می‌شود.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const doc = await db.siteDocument.findUnique({
      where: { id },
      select: { fileName: true, mimeType: true, size: true, data: true },
    });
    if (!doc) {
      return NextResponse.json({ error: "مستند پیدا نشد" }, { status: 404 });
    }

    const download = req.nextUrl.searchParams.get("download") === "1";
    const safeName = /[\w\u0600-\u06FF.\-() ]+/.test(doc.fileName) ? doc.fileName : "document";
    const disposition = download ? "attachment" : "inline";

    return new NextResponse(new Uint8Array(doc.data), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Length": String(doc.size),
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/documents/[id]/file error:", error);
    return NextResponse.json({ error: "خطا در دریافت فایل مستند" }, { status: 500 });
  }
}
