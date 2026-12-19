import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/* ============================================================
   فهرست عمومی مستندات سایت — صفحه «مستندات دکتر۲۴۷»
   بدون احراز هویت (اسناد عمومی: گواهی پزشکان، مجوزها و…)
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const docs = await db.siteDocument.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      select: { id: true, title: true, fileName: true, mimeType: true, size: true, createdAt: true },
    });
    return NextResponse.json(
      {
        documents: docs.map((d) => ({
          id: d.id,
          title: d.title,
          fileName: d.fileName,
          mimeType: d.mimeType,
          size: d.size,
          isImage: d.mimeType.startsWith("image/"),
          createdAt: d.createdAt.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/documents error:", error);
    return NextResponse.json({ error: "خطا در دریافت مستندات" }, { status: 500 });
  }
}
