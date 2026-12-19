import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/**
 * GET /api/admin/invoices/[id]/pdf — دانلود فایل PDF فاکتور دستی (فقط ادمین)
 * ?download=1 → ذخیره با نام رسمی؛ بدون آن → نمایش در مرورگر
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر" }, { status: 400 });
    }
    const invoice = await db.clinicInvoice.findUnique({ where: { id: numeric } });
    if (!invoice?.pdfData) {
      return NextResponse.json({ error: "فاکتور یا فایل PDF پیدا نشد" }, { status: 404 });
    }
    const download = req.nextUrl.searchParams.get("download") === "1";
    const bytes = Buffer.from(invoice.pdfData);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": invoice.pdfMime || "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${encodeURIComponent(invoice.pdfName || `فاکتور-${invoice.code}.pdf`)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/admin/invoices/[id]/pdf error:", error);
    return NextResponse.json({ error: "خطا در دانلود فاکتور" }, { status: 500 });
  }
}
