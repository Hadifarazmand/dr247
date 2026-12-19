/* ============================================================
   لایهٔ سازگاری موتور تحلیل محلی آزمایش — دکتر۲۴۷
   ----------------------------------------------------------------
   مورد ۵ کاربر: منطق تحلیل به ۸ موتور تخصصی منتقل شده است
   (src/lib/lab-engines/*.ts) و هر نوع تفسیر با موتور و الگوریتم
   مخصوص خودش انجام می‌شود. این فایل فقط سازگاری با کدهای قدیمی
   (و تست‌ها) را نگه می‌دارد و پیش‌فرضش موتور «تفسیر کامل» است.
   ============================================================ */

import { analyzeLabText, ENGINE_LABELS } from "@/lib/lab-engines";
import type { LocalLabParsed } from "@/lib/lab-engines/core";

export type { LabStatus, LocalLabFinding, LocalLabParsed } from "@/lib/lab-engines/core";

/** برچسب فارسی هر نوع تحلیل — سازگاری با کد قبلی */
export const LAB_TYPE_LABELS = ENGINE_LABELS;

/**
 * تفسیر متن برگه آزمایش — از موتور تخصصی همان نوع استفاده می‌کند؛
 * پارامتر دوم نوع تحلیل است (full|urine|anemia|sperm|prenatal|
 * mammography|thyroid|ultrasound). بدون نوع، موتور کامل تحلیل می‌کند.
 */
export function parseLabFromText(rawText: string, labType?: string, labTypeLabel?: string): LocalLabParsed {
  const type = labType ?? "full";
  const label = labTypeLabel ?? ENGINE_LABELS[type as keyof typeof ENGINE_LABELS] ?? "آزمایش";
  return analyzeLabText(type, rawText, label);
}
