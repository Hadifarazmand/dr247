/* ============================================================
   مورد ۱۸ — فاکتورساز ادمین: مدل سند فاکتور دستی درمانگاه
   ادمین نام/کدملی/بیمه بیمار + ردیف خدمات با مبلغ قابل ویرایش ثبت می‌کند؛
   خروجی PDF روی سربرگ رسمی سایت یا نمایش تحت وب.
   ============================================================ */
import { renderLetterheadDocModel, letterheadDocHtml, jalaliStamp, faMoney, toFa, type DocModel, type DocSection } from "@/lib/doc-pdf";

export interface ClinicInvoiceItem {
  title: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface ClinicInvoiceMeta {
  patientName: string;
  phone: string | null;
  nationalId: string | null;
  insurance: string | null;
}

/** ردیف‌های امن — پاکسازی ورودی ادمین قبل از ذخیره و رندر */
export function sanitizeInvoiceItems(raw: unknown): ClinicInvoiceItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ClinicInvoiceItem[] = [];
  for (const it of raw.slice(0, 30)) {
    const obj = it as Partial<ClinicInvoiceItem>;
    const title = String(obj?.title ?? "").trim().slice(0, 160);
    if (!title) continue;
    const qty = Math.min(999, Math.max(1, Math.floor(Number(obj?.qty) || 1)));
    const unitPrice = Math.min(9_999_999_999, Math.max(0, Math.floor(Number(obj?.unitPrice) || 0)));
    items.push({ title, qty, unitPrice, total: qty * unitPrice });
  }
  return items;
}

export function clinicInvoiceTotal(items: ClinicInvoiceItem[]): number {
  return items.reduce((a, b) => a + b.total, 0);
}

/** شماره یکتای فاکتور دستی — CI-0001 */
export function clinicInvoiceDocNumber(id: number): string {
  return `CI-${String(id).padStart(4, "0")}`;
}

/** مدل سند فاکتور دستی — رندر روی سربرگ رسمی */
export function buildClinicInvoiceDocModel(
  code: string,
  meta: ClinicInvoiceMeta,
  items: ClinicInvoiceItem[],
  total: number,
  note: string | null,
  stampFa: string
): DocModel {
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
    /* ریز خدمات با مبلغ قابل ویرایش توسط ادمین */
    {
      title: "ریز خدمات و مبالغ",
      table: {
        columns: ["#", "شرح خدمت", "تعداد", "مبلغ واحد (تومان)", "مبلغ کل (تومان)"],
        widths: [6, 44, 12, 19, 19],
        rightCols: [1],
        rows: items.map((it, i) => [
          toFa(i + 1),
          it.title,
          toFa(it.qty),
          faMoney(it.unitPrice),
          faMoney(it.total),
        ]),
        totalsRow: ["", "جمع کل", "", "", faMoney(total)],
      },
    },
  ];

  if (note && note.trim()) {
    sections.push({
      title: "توضیحات",
      paragraphs: [note.trim().slice(0, 800)],
    });
  }

  return {
    title: "فاکتور خدمات درمانی",
    docNumber: code,
    stampFa,
    sections,
    footnote:
      "این فاکتور توسط سامانه دکتر ۲۴۷ روی سربرگ رسمی صادر شده است — مبالغ به تومان و تاریخ‌ها شمسی است.",
    signTitle: "مهر و امضای درمانگاه",
  };
}

/** تولید و ذخیره PDF فاکتور دستی روی سربرگ رسمی */
export async function renderClinicInvoicePdf(args: {
  code: string;
  meta: ClinicInvoiceMeta;
  items: ClinicInvoiceItem[];
  total: number;
  note: string | null;
  stampFa: string;
  verifyUrl?: string;
}): Promise<Buffer> {
  const model = buildClinicInvoiceDocModel(args.code, args.meta, args.items, args.total, args.note, args.stampFa);
  if (args.verifyUrl) model.qrUrl = args.verifyUrl;
  return renderLetterheadDocModel(model);
}

/** HTML نمایش تحت وب (همان طرح PDF، بدون QR) */
export function clinicInvoiceHtml(args: {
  code: string;
  meta: ClinicInvoiceMeta;
  items: ClinicInvoiceItem[];
  total: number;
  note: string | null;
  stampFa: string;
}): string {
  const model = buildClinicInvoiceDocModel(args.code, args.meta, args.items, args.total, args.note, args.stampFa);
  return letterheadDocHtml(model);
}

export { jalaliStamp };
