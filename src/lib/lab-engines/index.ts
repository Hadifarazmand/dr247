/* ============================================================
   رجیستری موتورهای تحلیل آزمایش — دکتر۲۴۷
   ----------------------------------------------------------------
   مورد ۵ کاربر: هر یک از ۸ نوع تفسیر «موتور و الگوریتم مخصوص
   خودش» را دارد؛ درخواست تحلیل با انتخاب کاربر، مستقیم به موتور
   همان نوع می‌رود:

     full         → موتور تفسیر کامل (۴۳ آزمایش + جمع‌بندی دامنه‌ای)
     urine        → موتور ادرار (الگوی عفونت + آنتی‌بیوگرام)
     anemia       → موتور کم‌خونی (طبقه‌بندی MCV + شاخص منتزر)
     sperm        → موتور اسپرم (مراجع WHO ۲۰۲۱)
     prenatal     → موتور غربالگری جنین (الگوهای MoM)
     mammography  → موتور ماموگرافی (طبقه‌بندی BI-RADS)
     thyroid      → موتور تیروئید (درخت تصمیم بالینی)
     ultrasound   → موتور سونوگرافی (خوانش ارگان‌محور)
   ============================================================ */

import type { LabType } from "@/lib/rag/corpus";
import type { LocalLabParsed } from "./core";
import { analyzeFull } from "./full";
import { analyzeUrine } from "./urine";
import { analyzeAnemia } from "./anemia";
import { analyzeSperm } from "./sperm";
import { analyzePrenatal } from "./prenatal";
import { analyzeMammography } from "./mammography";
import { analyzeThyroid } from "./thyroid";
import { analyzeUltrasound } from "./ultrasound";

/** برچسب فارسی هر نوع تحلیل */
export const ENGINE_LABELS: Record<LabType, string> = {
  full: "تفسیر کامل آزمایش",
  urine: "تفسیر آزمایش ادرار",
  anemia: "تفسیر آزمایش کم‌خونی",
  sperm: "تفسیر آزمایش اسپرم",
  prenatal: "تفسیر غربالگری جنین",
  mammography: "تفسیر ماموگرافی",
  thyroid: "تفسیر آزمایش تیروئید",
  ultrasound: "تفسیر سونوگرافی",
};

type EngineFn = (text: string, label: string) => LocalLabParsed;

/** یک موتور مستقل به ازای هر نوع تحلیل */
export const LAB_ENGINES: Record<LabType, { label: string; engine: EngineFn; engineName: string }> = {
  full: { label: ENGINE_LABELS.full, engine: analyzeFull, engineName: "local-full" },
  urine: { label: ENGINE_LABELS.urine, engine: analyzeUrine, engineName: "local-urine" },
  anemia: { label: ENGINE_LABELS.anemia, engine: analyzeAnemia, engineName: "local-anemia" },
  sperm: { label: ENGINE_LABELS.sperm, engine: analyzeSperm, engineName: "local-sperm" },
  prenatal: { label: ENGINE_LABELS.prenatal, engine: analyzePrenatal, engineName: "local-prenatal" },
  mammography: { label: ENGINE_LABELS.mammography, engine: analyzeMammography, engineName: "local-mammography" },
  thyroid: { label: ENGINE_LABELS.thyroid, engine: analyzeThyroid, engineName: "local-thyroid" },
  ultrasound: { label: ENGINE_LABELS.ultrasound, engine: analyzeUltrasound, engineName: "local-ultrasound" },
};

/**
 * تحلیل متن برگه با موتور مخصوص همان نوع آزمایش —
 * اگر نوع نامعتبر باشد، موتور کامل استفاده می‌شود (هرگز نمی‌شکند).
 */
export function analyzeLabText(activeType: string, text: string, labTypeLabel: string): LocalLabParsed {
  const key = (Object.keys(LAB_ENGINES) as LabType[]).includes(activeType as LabType)
    ? (activeType as LabType)
    : "full";
  const { label, engine } = LAB_ENGINES[key];
  return engine(text, labTypeLabel || label);
}
