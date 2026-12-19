import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/**
 * GET /api/payments/receipt-image?id=…&code=DR247-… — نمایش عکس فیش واریزی
 * دسترسی: ادمین، یا دارنده کد ویزیت همان پرونده (کد ویزیت کلید دسترسی صفحه پیگیری است).
 * بایت‌ها در دیتابیس رمزنگاری‌اند و لایه db به‌صورت شفاف رمزگشایی می‌کند.
 */
export async function GET(req: NextRequest) {
  try {
    const id = (req.nextUrl.searchParams.get("id") ?? "").trim();
    const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
    if (!id) {
      return NextResponse.json({ error: "شناسه رسید الزامی است" }, { status: 400 });
    }

    const receipt = await db.paymentReceipt.findUnique({
      where: { id },
      include: { record: { select: { code: true } } },
    });
    if (!receipt || !receipt.fileData) {
      return NextResponse.json({ error: "فیش پیدا نشد" }, { status: 404 });
    }

    /* دسترسی ادمین */
    let allowed = await isAdmin();

    /* دسترسی با کد ویزیت همان پرونده */
    if (!allowed && code && receipt.record?.code && receipt.record.code === code) {
      allowed = true;
    }
    if (!allowed) {
      return NextResponse.json({ error: "دسترسی به این فیش ندارید" }, { status: 403 });
    }

    const bytes = new Uint8Array(receipt.fileData);
    const asciiName = (receipt.fileName || "receipt").replace(/[^\x20-\x7E]/g, "_");
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": receipt.fileMime || "image/jpeg",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `inline; filename="${asciiName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/payments/receipt-image error:", error);
    return NextResponse.json({ error: "خطا در نمایش فیش" }, { status: 500 });
  }
}
