import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPatient, isAdmin } from "@/lib/auth";
import { serializeInvoice, INVOICE_SERVICES, type InvoiceItem } from "@/lib/invoice";
import { availableServicesForPatient, issueInvoicePdf, resolveDiscountForService, consumeDiscount } from "@/lib/invoice-server";

/**
 * GET /api/invoice — بیمار واردشده
 * available: خدمات کامل‌شده‌ای که هنوز فاکتور نشده‌اند
 * invoices:  فاکتورهای صادرشده قبلی
 */
export async function GET() {
  try {
    const patient = await getSessionPatient();
    if (!patient) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const [available, invoices] = await Promise.all([
      availableServicesForPatient(patient.id),
      db.invoice.findMany({
        where: { patientId: patient.id },
        orderBy: { id: "desc" },
      }),
    ]);

    return NextResponse.json({
      available,
      invoices: invoices.map(serializeInvoice),
      patient: {
        fullName: patient.fullName,
        phone: patient.phone,
      },
    });
  } catch (error) {
    console.error("GET /api/invoice error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات فاکتور" }, { status: 500 });
  }
}

/**
 * POST /api/invoice — صدور فاکتور دیجیتال پس از تایید بیمار
 * body: { items: [{ kind, refId, applyInsurance }] }
 * - همه خدمات باید متعلق به بیمارِ واردشده، کامل‌شده و فاکتورنشده باشند
 * - محاسبه سهم بیمه سمت سرور انجام می‌شود (اعداد کلاینت قابل اعتماد نیستند)
 * - فاکتور با شماره یکتا (از ۱) + PDF رسمی با QR استعلام صادر می‌شود
 */
export async function POST(req: NextRequest) {
  try {
    const patient = await getSessionPatient();
    if (!patient) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const requested: { kind: string; refId: string; applyInsurance: boolean }[] = Array.isArray(
      body.items
    )
      ? body.items
      : [];
    if (requested.length === 0) {
      return NextResponse.json({ error: "حداقل یک خدمت را برای فاکتور انتخاب کنید" }, { status: 400 });
    }
    /* مورد ۶: کد تخفیف اختیاری بیمار */
    const discountCodeInput = typeof body.discountCode === "string" ? body.discountCode : null;

    /* فقط خدماتِ واقعاً کامل‌شده و فاکتورنشده پذیرفته می‌شوند */
    const available = await availableServicesForPatient(patient.id);
    const availMap = new Map(available.map((s) => [`${s.kind}:${s.refId}`, s]));

    /* برای هویت فاکتور: از پرونده‌های انتخابی اطلاعات رسمی بیمار می‌آید */
    const insuranceNames: string[] = [];
    const nationalIds: string[] = [];

    const items: InvoiceItem[] = [];
    for (const reqItem of requested) {
      const key = `${reqItem.kind}:${reqItem.refId}`;
      const svc = availMap.get(key);
      if (!svc) continue; /* خدمت نامعتبر/تکراری — بی‌صدا حذف */
      const applyInsurance = reqItem.applyInsurance === true && svc.insuranceShare > 0;
      const discount = applyInsurance ? Math.round(svc.basePrice * svc.insuranceShare) : 0;
      /* مورد ۶: بهترین کد تخفیف معتبر سرور (فقط خدمات ویزیت) */
      const dc = await resolveDiscountForService(discountCodeInput, svc.kind);
      const discountAmount = dc ? Math.round((svc.basePrice - discount) * (dc.percent / 100)) : 0;
      items.push({
        kind: svc.kind,
        refId: svc.refId,
        refCode: svc.refCode,
        title: svc.title,
        date: svc.date,
        basePrice: svc.basePrice,
        insuranceApplied: applyInsurance,
        insuranceDiscount: discount,
        discountCode: dc?.code,
        discountPercent: dc?.percent,
        discountAmount,
        payable: svc.basePrice - discount - discountAmount,
      });
    }

    if (items.length === 0) {
      return NextResponse.json(
        { error: "هیچ خدمت معتبری برای صدور فاکتور یافت نشد (ممکن است قبلاً فاکتور شده باشد)" },
        { status: 400 }
      );
    }

    /* اطلاعات هویتی/بیمه از پرونده‌های واقعی همان خدمات (ثبت‌شده هنگام ویزیت) */
    const recordIds = items.filter((i) => i.kind === "visit_online" || i.kind === "visit_clinic").map((i) => i.refId);
    if (recordIds.length > 0) {
      const records = await db.patientRecord.findMany({
        where: { id: { in: recordIds }, patientId: patient.id },
        select: { insurance: true, nationalId: true },
      });
      for (const r of records) {
        if (r.insurance) insuranceNames.push(r.insurance);
        if (r.nationalId) nationalIds.push(r.nationalId);
      }
    }
    /* اگر خدمات دارویی بودند، بیمه از MedRequest هم می‌آید */
    const medReqIds = items.filter((i) => i.kind === "med_request").map((i) => i.refId);
    if (medReqIds.length > 0) {
      const mr = await db.medRequest.findMany({
        where: { id: { in: medReqIds }, patientId: patient.id },
        select: { insuranceName: true, recipientNationalId: true },
      });
      for (const r of mr) {
        if (r.insuranceName) insuranceNames.push(r.insuranceName);
        if (r.recipientNationalId) nationalIds.push(r.recipientNationalId);
      }
    }

    const insurance = insuranceNames[0] ?? "فاقد بیمه";
    const nationalId = nationalIds[0] ?? null;

    const totalBase = items.reduce((s, i) => s + i.basePrice, 0);
    const totalInsurance = items.reduce((s, i) => s + i.insuranceDiscount, 0);
    const totalDiscount = items.reduce((s, i) => s + (i.discountAmount ?? 0), 0);
    const totalPayable = totalBase - totalInsurance - totalDiscount;

    /* ثبت فاکتور — سپس PDF؛ خطای PDF یعنی رکورد ناقص حذف می‌شود */
    const invoice = await db.invoice.create({
      data: {
        code: `INV-TMP-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        patientId: patient.id,
        patientName: patient.fullName,
        phone: patient.phone,
        nationalId,
        insurance,
        items: JSON.stringify(items),
        totalBase,
        totalInsurance,
        totalDiscount,
        totalPayable,
        status: "issued",
        issuedAt: new Date(),
      },
    });

    try {
      await issueInvoicePdf(invoice.id, req.nextUrl.origin);
    } catch (e) {
      await db.invoice.delete({ where: { id: invoice.id } }).catch(() => {});
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "خطا در صدور فاکتور" },
        { status: 500 }
      );
    }

    /* مصرف کدهای تخفیف واقعاً اعمال‌شده — فقط پس از صدور موفق فاکتور */
    const usedCodes = new Set(
      items.map((i) => i.discountCode).filter((c): c is string => Boolean(c))
    );
    for (const c of usedCodes) {
      await consumeDiscount(c).catch(() => {});
    }

    const fresh = await db.invoice.findUnique({ where: { id: invoice.id } });
    return NextResponse.json({ invoice: serializeInvoice(fresh!) });
  } catch (error) {
    console.error("POST /api/invoice error:", error);
    return NextResponse.json({ error: "خطا در صدور فاکتور دیجیتال" }, { status: 500 });
  }
}
