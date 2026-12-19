import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import {
  sanitizeInvoiceItems,
  clinicInvoiceTotal,
  clinicInvoiceDocNumber,
  renderClinicInvoicePdf,
  type ClinicInvoiceItem,
} from "@/lib/clinic-invoice";

/**
 * GET /api/admin/invoices — فهرست فاکتورهای دستی ادمین (بدون بایت‌های PDF)
 */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const rows = await db.clinicInvoice.findMany({
      orderBy: { id: "desc" },
      take: 100,
      select: {
        id: true, code: true, patientName: true, phone: true, nationalId: true,
        insurance: true, items: true, note: true, totalAmount: true,
        pdfName: true, pdfMime: true, pdfSize: true, createdAt: true,
      },
    });
    return NextResponse.json({
      invoices: rows.map((r) => ({
        ...r,
        items: (() => {
          try {
            const v = JSON.parse(r.items);
            return Array.isArray(v) ? v : [];
          } catch {
            return [];
          }
        })(),
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/admin/invoices error:", error);
    return NextResponse.json({ error: "خطا در دریافت فاکتورها" }, { status: 500 });
  }
}

/**
 * POST /api/admin/invoices — مورد ۱۸: صدور فاکتور برای بیمار توسط ادمین
 * body: { patientName, nationalId?, insurance?, phone?, items: [{title, qty, unitPrice}], note? }
 *  - مبالغ در سرور محاسبه می‌شود (qty × unitPrice) و دستکاری کلاینت اثر ندارد
 *  - PDF روی سربرگ رسمی سایت رندر و در دیتابیس ذخیره می‌شود
 *  - خروجی: رکورد فاکتور + لینک دانلود PDF و نمایش تحت وب
 */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const patientName = String(body.patientName ?? "").trim().slice(0, 120);
    const nationalId = String(body.nationalId ?? "").trim().slice(0, 20) || null;
    const insurance = String(body.insurance ?? "").trim().slice(0, 60) || null;
    const phone = String(body.phone ?? "").trim().slice(0, 20) || null;
    const note = String(body.note ?? "").trim().slice(0, 800) || null;
    const items: ClinicInvoiceItem[] = sanitizeInvoiceItems(body.items);

    if (patientName.length < 3) {
      return NextResponse.json({ error: "نام و نام خانوادگی بیمار را کامل وارد کنید" }, { status: 400 });
    }
    if (nationalId && !/^\d{10}$/.test(nationalId)) {
      return NextResponse.json({ error: "کد ملی باید دقیقاً ۱۰ رقم باشد" }, { status: 400 });
    }
    if (items.length === 0) {
      return NextResponse.json({ error: "حداقل یک ردیف خدمت با مبلغ ثبت کنید" }, { status: 400 });
    }

    const total = clinicInvoiceTotal(items);

    const created = await db.clinicInvoice.create({
      data: {
        code: "CI-TMP",
        patientName,
        phone,
        nationalId,
        insurance,
        items: JSON.stringify(items),
        note,
        totalAmount: total,
      },
    });

    const code = clinicInvoiceDocNumber(created.id);
    const stamp = new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      dateStyle: "full",
    }).format(created.createdAt);

    let pdf: Buffer;
    try {
      pdf = await renderClinicInvoicePdf({
        code,
        meta: { patientName, phone, nationalId, insurance },
        items,
        total,
        note,
        stampFa: stamp,
        verifyUrl: `${req.nextUrl.origin}/?view=verify-doc&kind=clinic-invoice&n=${created.id}`,
      });
    } catch (err) {
      /* اگر رندر شکست خورد رکورد نیمه‌تمام حذف می‌شود تا کد بی‌PDF باقی نماند */
      await db.clinicInvoice.delete({ where: { id: created.id } }).catch(() => {});
      console.error("POST /api/admin/invoices render error:", err);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "خطا در تولید PDF فاکتور" },
        { status: 500 }
      );
    }

    const saved = await db.clinicInvoice.update({
      where: { id: created.id },
      data: {
        code,
        pdfName: `فاکتور-${code}.pdf`,
        pdfMime: "application/pdf",
        pdfSize: pdf.length,
        pdfData: new Uint8Array(pdf),
      },
    });

    return NextResponse.json(
      {
        invoice: {
          id: saved.id,
          code: saved.code,
          patientName: saved.patientName,
          phone: saved.phone,
          nationalId: saved.nationalId,
          insurance: saved.insurance,
          items,
          note: saved.note,
          totalAmount: saved.totalAmount,
          pdfSize: saved.pdfSize,
          createdAt: saved.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/invoices error:", error);
    return NextResponse.json({ error: "خطا در صدور فاکتور" }, { status: 500 });
  }
}
