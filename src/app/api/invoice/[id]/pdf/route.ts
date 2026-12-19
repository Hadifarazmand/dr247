import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPatient, isAdmin } from "@/lib/auth";
import { accessDeniedResponse } from "@/lib/file-access";

/**
 * GET /api/invoice/[id]/pdf — دانلود PDF فاکتور
 * دسترسی: صاحب فاکتور (بیمار) یا مدیر سامانه.
 * download=1 → ذخیره فایل؛ بدون آن نمایش داخل مرورگر.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر" }, { status: 400 });
    }

    const invoice = await db.invoice.findUnique({ where: { id: numeric } });
    if (!invoice) {
      return NextResponse.json({ error: "فاکتور پیدا نشد" }, { status: 404 });
    }

    let allowed = false;
    let fileName = `فاکتور-${invoice.code}.pdf`;

    const patient = await getSessionPatient();
    if (patient && invoice.patientId === patient.id) allowed = true;
    if (!allowed && (await isAdmin())) allowed = true;
    if (!allowed) {
      return accessDeniedResponse(req, "دسترسی به این فاکتور ندارید");
    }

    if (!invoice.pdfData) {
      return NextResponse.json({ error: "فایل PDF فاکتور موجود نیست" }, { status: 404 });
    }

    const download = req.nextUrl.searchParams.get("download") === "1";
    const bytes = Buffer.from(invoice.pdfData);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(bytes.length),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/invoice/[id]/pdf error:", error);
    return NextResponse.json({ error: "خطا در دریافت فایل فاکتور" }, { status: 500 });
  }
}
