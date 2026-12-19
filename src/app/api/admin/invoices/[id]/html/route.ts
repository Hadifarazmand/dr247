import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { clinicInvoiceHtml, type ClinicInvoiceItem } from "@/lib/clinic-invoice";

/**
 * GET /api/admin/invoices/[id]/html — نمایش تحت وب فاکتور روی سربرگ رسمی (فقط ادمین)
 * همان طرح PDF؛ در iframe پنل ادمین یا تب جدید باز می‌شود.
 */
export async function GET(
  _req: NextRequest,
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
    if (!invoice) {
      return NextResponse.json({ error: "فاکتور پیدا نشد" }, { status: 404 });
    }
    const items = (() => {
      try {
        const v = JSON.parse(invoice.items);
        return Array.isArray(v) ? (v as ClinicInvoiceItem[]) : [];
      } catch {
        return [];
      }
    })();
    const stamp = new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      dateStyle: "full",
    }).format(invoice.createdAt);

    const html = clinicInvoiceHtml({
      code: invoice.code,
      meta: {
        patientName: invoice.patientName,
        phone: invoice.phone,
        nationalId: invoice.nationalId,
        insurance: invoice.insurance,
      },
      items,
      total: invoice.totalAmount,
      note: invoice.note,
      stampFa: stamp,
    });
    return new NextResponse(html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("GET /api/admin/invoices/[id]/html error:", error);
    return NextResponse.json({ error: "خطا در نمایش فاکتور" }, { status: 500 });
  }
}
