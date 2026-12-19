/* ============================================================
   موتور سند رسمی دکتر ۲۴۷ (سرور فقط)
   - موتور رندر: pdfkit + قلم Vazirmatn — خالص Node.js، بدون پایتون/WeasyPrint
     (فارسی RTL کامل با شکل‌دهی fontkit + دوجهته‌سازی داخلی + QR)
   - همه اسناد (معرفی‌نامه، فاکتور و اسناد آینده) از همین موتور مشترک استفاده می‌کنند
   - خروجی: بافر PDF برای ذخیره در دیتابیس و دانلود مجاز بیمار/پزشک/مدیر
   ============================================================ */
export {
  toFa,
  faMoney,
  jalaliStamp,
  faShortDate,
  compensateDigits,
  renderDocModel,
  /* مورد ۱۸ — رندر روی سربرگ رسمی آپلودشده */
  renderLetterheadDocModel,
  letterheadDocHtml,
} from "@/lib/pdf-engine";
export type { DocModel, DocSection, DocKvRow, DocTable } from "@/lib/pdf-engine";

/** escapeHtml دیگر برای موتور جدید لازم نیست؛ برای سازگاری کد قدیمی حفظ شده */
export function escapeHtml(text: string): string {
  return String(text ?? "");
}
