/* ============================================================
   لایه سرور فاکتور دیجیتال — شناسایی خدمات کامل‌شده، محاسبه بیمه/تخفیف
   و تولید PDF با موتور خالص Node (pdf-engine)
   ============================================================ */
import { db } from "@/lib/db";
import { renderDocModel, toFa, jalaliStamp, faMoney, faShortDate, type DocModel, type DocSection } from "@/lib/doc-pdf";
import { INVOICE_SERVICES, invoiceDocNumber, type InvoiceItem } from "@/lib/invoice";
import { discountMatches, isDiscountableService } from "@/lib/discount";

/* ---------- کد تخفیف (مورد ۶) ---------- */

/**
 * پیدا کردن بهترین کد تخفیف معتبر برای یک خدمت در لحظه فعلی
 * (کد از سمت کلاینت فقط پیشنهاد است؛ سرور معتبرترین را انتخاب می‌کند)
 */
export async function resolveDiscountForService(
  requestedCode: string | null | undefined,
  kind: string,
  now: Date = new Date()
): Promise<{ code: string; percent: number } | null> {
  if (!isDiscountableService(kind)) return null;
  const codes = await db.discountCode.findMany({
    where: requestedCode ? { code: requestedCode.trim().toUpperCase() } : { active: true },
    orderBy: { percent: "desc" },
    take: 25,
  });
  for (const dc of codes) {
    const m = discountMatches(dc, kind, now);
    if (m.ok) return { code: dc.code, percent: dc.percent };
  }
  return null;
}

/** مصرف یک بار از کد تخفیف — اتمی با شرط سقف */
export async function consumeDiscount(code: string): Promise<void> {
  await db.discountCode.updateMany({
    where: { code, OR: [{ maxUses: 0 }, { usedCount: { lt: db.discountCode.fields.maxUses } }] },
    data: { usedCount: { increment: 1 } },
  });
}

/* ---------- تعرفه سفارش دارو (تغییر ۵ — تعیین توسط ادمین) ---------- */

/** کلید تنظیمات تعرفهٔ سرویس سفارش دارو (تومان) */
export const SETTING_MED_ORDER_FEE = "med_order_fee";

/** تعرفهٔ فعلی سرویس سفارش دارو — اگر ادمین ست نکرده باشد، تعرفهٔ پیش‌فرض سامانه */
export async function resolveMedOrderFee(): Promise<number> {
  const row = await db.setting.findUnique({ where: { key: SETTING_MED_ORDER_FEE } });
  const v = Number(row?.value ?? "");
  if (Number.isFinite(v) && v > 0) return Math.round(v);
  return INVOICE_SERVICES.med_order.basePrice;
}

/** ذخیره تعرفهٔ سرویس سفارش دارو توسط ادمین */
export async function saveMedOrderFee(value: number): Promise<void> {
  const fee = Math.max(0, Math.round(Number(value) || 0));
  await db.setting.upsert({
    where: { key: SETTING_MED_ORDER_FEE },
    update: { value: String(fee) },
    create: { key: SETTING_MED_ORDER_FEE, value: String(fee) },
  });
}

/* ---------- شناسایی خدمات کامل‌شده و فاکتورنشده ---------- */

export interface AvailableService {
  kind: string;
  refId: string;
  refCode: string;
  title: string;
  date: string; // ISO
  basePrice: number;
  insuranceShare: number;
}

function toKey(kind: string, refId: string): string {
  return `${kind}:${refId}`;
}

/** نرخ ویزیت مؤثر: نرخ تعریف‌شده پزشک (مورد ۳) یا تعرفه پیش‌فرض سامانه */
function effectiveVisitPrice(doctorVisitRate: number | null | undefined, kind: string): {
  basePrice: number;
  fromDoctor: boolean;
} {
  const svc = INVOICE_SERVICES[kind];
  const rate = typeof doctorVisitRate === "number" && doctorVisitRate > 0 ? doctorVisitRate : 0;
  if (rate > 0) return { basePrice: rate, fromDoctor: true };
  return { basePrice: svc?.basePrice ?? 0, fromDoctor: false };
}

/** عنوان خدمت ویزیت با ذکر منبع نرخ */
function visitTitle(kind: string, fromDoctor: boolean): string {
  const base = kind === "visit_clinic" ? "ویزیت حضوری درمانگاه" : "ویزیت آنلاین (پذیرش هوشمند + ویزیت پزشک)";
  return fromDoctor ? `${base} — طبق نرخ تعریف‌شده پزشک` : base;
}

/** همه خدمات کامل‌شده بیمار که هنوز وارد هیچ فاکتوری نشده‌اند */
export async function availableServicesForPatient(patientId: string): Promise<AvailableService[]> {
  const [records, medOrders, medRequests, invoices] = await Promise.all([
    db.patientRecord.findMany({
      where: { patientId, status: "done" },
      select: {
        id: true,
        code: true,
        source: true,
        updatedAt: true,
        doctor: { select: { visitRate: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.medicineOrder.findMany({
      where: { patientId, status: "delivered" },
      select: { id: true, code: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.medRequest.findMany({
      where: { patientId, status: "delivered" },
      select: { id: true, code: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.invoice.findMany({
      where: { patientId, status: "issued" },
      select: { items: true },
    }),
  ]);

  /* جلوگیری از صدور تکراری: خدماتی که قبلاً فاکتور شده‌اند حذف می‌شوند */
  const used = new Set<string>();
  for (const inv of invoices) {
    try {
      const items = JSON.parse(inv.items) as InvoiceItem[];
      for (const it of items) used.add(toKey(it.kind, it.refId));
    } catch {
      /* ignore */
    }
  }

  const list: AvailableService[] = [];
  /* تغییر ۵: تعرفهٔ سرویس سفارش دارو از تنظیمات ادمین خوانده می‌شود (پیش‌فرض: تعرفهٔ سامانه) */
  const medFee = await resolveMedOrderFee();
  for (const r of records) {
    const kind = r.source === "clinic" ? "visit_clinic" : "visit_online";
    const svc = INVOICE_SERVICES[kind];
    if (!svc || used.has(toKey(kind, r.id))) continue;
    const price = effectiveVisitPrice(r.doctor?.visitRate, kind);
    list.push({
      kind,
      refId: r.id,
      refCode: r.code,
      title: visitTitle(kind, price.fromDoctor),
      date: r.updatedAt.toISOString(),
      basePrice: price.basePrice,
      insuranceShare: svc.insuranceShare,
    });
  }
  for (const o of medOrders) {
    const svc = INVOICE_SERVICES.med_order;
    if (used.has(toKey("med_order", o.id))) continue;
    list.push({
      kind: "med_order",
      refId: o.id,
      refCode: o.code,
      title: svc.title,
      date: o.updatedAt.toISOString(),
      basePrice: medFee, /* تغییر ۵: تعرفهٔ تنظیم‌شدهٔ ادمین */
      insuranceShare: svc.insuranceShare,
    });
  }
  for (const m of medRequests) {
    const svc = INVOICE_SERVICES.med_request;
    if (used.has(toKey("med_request", m.id))) continue;
    list.push({
      kind: "med_request",
      refId: m.id,
      refCode: m.code,
      title: svc.title,
      date: m.updatedAt.toISOString(),
      basePrice: medFee, /* تغییر ۵: تعرفهٔ تنظیم‌شدهٔ ادمین */
      insuranceShare: svc.insuranceShare,
    });
  }
  return list;
}

/* ---------- مدل PDF فاکتور ---------- */

export function buildInvoiceDocModel(
  code: string,
  meta: { patientName: string; phone: string | null; nationalId: string | null; insurance: string | null },
  items: InvoiceItem[],
  totals: { totalBase: number; totalInsurance: number; totalDiscount: number; totalPayable: number },
  stampFa: string
): DocModel {
  const hasDiscount = totals.totalDiscount > 0;

  const columns = hasDiscount
    ? ["#", "شرح خدمت", "کد پیگیری", "تاریخ خدمت", "مبلغ پایه", "سهم بیمه", "تخفیف", "سهم بیمار"]
    : ["#", "شرح خدمت", "کد پیگیری", "تاریخ خدمت", "مبلغ پایه", "سهم بیمه", "سهم بیمار"];

  const rows = items.map((item, index) => {
    const row = [
      toFa(index + 1),
      item.title,
      item.refCode,
      faShortDate(item.date),
      faMoney(item.basePrice),
      item.insuranceApplied ? faMoney(item.insuranceDiscount) : "—",
    ];
    if (hasDiscount) {
      row.push(
        item.discountAmount && item.discountAmount > 0
          ? `${item.discountPercent ?? 0}٪ — ${faMoney(item.discountAmount)}`
          : "—"
      );
    }
    row.push(faMoney(item.payable));
    return row;
  });

  const totalsRow = hasDiscount
    ? ["", "جمع کل", "", "", faMoney(totals.totalBase), faMoney(totals.totalInsurance), faMoney(totals.totalDiscount), faMoney(totals.totalPayable)]
    : ["", "جمع کل", "", "", faMoney(totals.totalBase), faMoney(totals.totalInsurance), faMoney(totals.totalPayable)];

  const sections: DocSection[] = [
    /* مشخصات بیمار */
    {
      title: "مشخصات بیمار",
      accent: true,
      kv: [
        { k: "نام و نام خانوادگی", v: meta.patientName || "—", bold: true },
        { k: "کد ملی", v: meta.nationalId || "—", ltr: true },
        { k: "شماره تماس", v: meta.phone || "—", ltr: true },
        { k: "بیمه", v: meta.insurance || "—" },
      ],
    },
    /* ریز خدمات */
    {
      title: "ریز خدمات ثبت‌شده",
      table: {
        columns,
        /* # و شرح و کد و تاریخ و مبالغ */
        widths: [4, 26, 13, 14, 13, 12, ...(hasDiscount ? [12] : []), 13],
        rightCols: [1, 2, 3],
        rows,
        totalsRow,
      },
    },
    /* توضیح سهم بیمه و تخفیف */
    {
      title: "توضیحات محاسبات",
      warn: true,
      paragraphs: [
        "سهم بیمه فقط برای خدماتی اعمال شده که شما هنگام صدور فاکتور، تیک «لحاظ شدن بیمه» آن‌ها را تأیید کرده‌اید. طبق سیاست سامانه، ویزیت آنلاین بدون لحاظ شدن بیمه محاسبه می‌شود و سرویس سفارش آنلاین دارو نیز مشمول بیمه و کد تخفیف نیست.",
        hasDiscount
          ? "تخفیف اعمال‌شده از کد تخفیف معتبر سامانه روی خدمات ویزیت محاسبه و در این فاکتور منعکس شده است."
          : "این فاکتور سند حساب خدمات سامانه دکتر ۲۴۷ است و به‌معنای رسید پرداخت آنلاین یا تأیید پذیرش در مرکز دیگری نیست.",
      ],
    },
  ];

  return {
    title: "فاکتور دیجیتال خدمات",
    docNumber: code,
    stampFa,
    sections,
    footnote:
      "اصالت این فاکتور با بارکد بالا در سامانه دکتر ۲۴۷ قابل استعلام است — هیچ اطلاعات پزشکی محرمانه‌ای در استعلام عمومی نمایش داده نمی‌شود.",
    signTitle: "مهر و امضای سامانه",
  };
}

/** تولید و ذخیره PDF فاکتور + تعیین کد یکتا بر اساس id */
export async function issueInvoicePdf(invoiceId: number, origin: string): Promise<void> {
  const invoice = await db.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new Error("فاکتور یافت نشد");

  const code = invoiceDocNumber(invoiceId);
  const items = (() => {
    try {
      const v = JSON.parse(invoice.items);
      return Array.isArray(v) ? (v as InvoiceItem[]) : [];
    } catch {
      return [];
    }
  })();

  const stampFa = jalaliStamp(invoice.issuedAt);
  const model = buildInvoiceDocModel(
    code,
    {
      patientName: invoice.patientName,
      phone: invoice.phone,
      nationalId: invoice.nationalId,
      insurance: invoice.insurance,
    },
    items,
    {
      totalBase: invoice.totalBase,
      totalInsurance: invoice.totalInsurance,
      totalDiscount: invoice.totalDiscount,
      totalPayable: invoice.totalPayable,
    },
    stampFa
  );
  model.qrUrl = `${origin}/?view=verify-doc&kind=invoice&n=${invoiceId}`;

  let pdf: Buffer;
  try {
    pdf = await renderDocModel(model);
  } catch (err) {
    console.error("invoice PDF render error:", err);
    throw new Error("خطا در تولید فایل PDF فاکتور؛ صدور انجام نشد");
  }

  await db.invoice.update({
    where: { id: invoiceId },
    data: {
      code,
      pdfName: `فاکتور-${code}.pdf`,
      pdfMime: "application/pdf",
      pdfSize: pdf.length,
      pdfData: new Uint8Array(pdf),
    },
  });
}
