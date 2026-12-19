/* ============================================================
   موتور ۴ — «تفسیر آزمایش مایع منی (اسپرم)» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور:
   ۱) جدول مرجع رسمی WHO 2021 (حداقل‌های طبیعی جمعیت بارور)
      حجم ≥۱٫۴ میلی‌لیتر | pH ≥۷٫۲ | غلظت ≥۱۶ میلیون/میلی‌لیتر
      کل شمار ≥۳۹ میلیون | تحرک کل ≥۴۲٪ | تحرک پیش‌رونده ≥۳۰٪
      مورفولوژی طبیعی ≥۴٪ | زنده‌مانی ≥۵۴٪ | لکوسیت <۱ میلیون
   ۲) امتیاز هر پارامتر جداگانه و جمع‌بندی «الگوی کلی»
   ۳) یادآوری تکرار آزمایش بعد از ۲–۳ ماه (اسپرم‌سازی چرخه دارد)
   ============================================================ */

import {
  extractNumericItems,
  itemToFinding,
  baseAdvice,
  unreadableResult,
  toFa,
  fmtNum,
  type LabTestDef,
  type LocalLabFinding,
  type LocalLabParsed,
  type ParsedItem,
} from "./core";

/* ---------- جدول مرجع WHO 2021 ---------- */
const SPERM_TESTS: LabTestDef[] = [
  {
    keys: ["volume", "vol", "حجم"],
    nameFa: "حجم مایع منی",
    unit: "mL",
    low: 1.4, high: 8, decimals: 1, category: "core",
    meaningLow: "کمتر از حد مرجع WHO (۱٫۴ میلی‌لیتر) است؛ در تکرار آزمایش بررسی می‌شود.",
  },
  {
    keys: ["ph", "pH"],
    nameFa: "pH مایع منی",
    unit: "",
    low: 7.2, high: 8.2, decimals: 1, category: "core",
    meaningLow: "کمتر از حد مرجع WHO (۷٫۲) است؛ می‌تواند با انسداد مجاری یا عفونت مرتبط باشد.",
    meaningHigh: "کمی بالاتر از معمول است؛ به‌تنهایی نگران‌کننده نیست.",
  },
  {
    keys: ["concentration", "density", "count per ml", "غلظت", "تراکم"],
    nameFa: "غلظت اسپرم",
    unit: "میلیون/mL",
    low: 16, high: 400, decimals: 0, category: "core",
    meaningLow: "کمتر از حد مرجع WHO (۱۶ میلیون در میلی‌لیتر) است — «الگوی کم‌حجمی غلظت».",
    criticalLow: 5,
  },
  {
    keys: ["total count", "total sperm", "تعداد کل"],
    nameFa: "شمار کل اسپرم",
    unit: "میلیون",
    low: 39, high: 900, decimals: 0, category: "core",
    meaningLow: "کمتر از حد مرجع WHO (۳۹ میلیون) است.",
  },
  {
    keys: ["total motility", "total motile", "motility", "تحرک کل", "موتالیتی"],
    nameFa: "تحرک کل اسپرم",
    unit: "%",
    low: 42, high: 100, decimals: 0, category: "core",
    meaningLow: "کمتر از حد مرجع WHO (۴۲٪) است — بخشی از اسپرم‌ها بی‌حرکت‌اند.",
  },
  {
    keys: ["progressive", "پیش‌رونده", "progressive motility"],
    nameFa: "تحرک پیش‌رونده",
    unit: "%",
    low: 30, high: 100, decimals: 0, category: "core",
    meaningLow: "کمتر از حد مرجع WHO (۳۰٪) است؛ اسپرم کمتری به‌سمت تخمک حرکت می‌کند.",
  },
  {
    keys: ["vitality", " viability", "زنده‌مانی", "زنده مانی"],
    nameFa: "زنده‌مانی اسپرم",
    unit: "%",
    low: 54, high: 100, decimals: 0, category: "support",
    meaningLow: "کمتر از حد مرجع WHO (۵۴٪) است؛ با تکرار آزمایش بررسی می‌شود.",
  },
  {
    keys: ["morphology", "normal form", "مورفولوژی", "فرم طبیعی"],
    nameFa: "مورفولوژی (فرم طبیعی اسپرم)",
    unit: "%",
    low: 4, high: 100, decimals: 0, category: "core",
    meaningLow: "کمتر از حد مرجع WHO (۴٪) است؛ معیارهای WHO سخت‌گیرانه است و به‌تنهایی ناباروری معنا ندارد.",
  },
  {
    keys: ["round cell", "round cells", "سلول گرد"],
    nameFa: "سلول‌های گرد",
    unit: "میلیون/mL",
    low: 0, high: 5, decimals: 1, category: "support",
    meaningHigh: "بیشتر از معمول است؛ می‌تواند سلول نابالغ یا گویچهٔ سفید باشد؛ در تکرار بررسی می‌شود.",
  },
  {
    keys: ["leukocyte", "wbc", "pus", "لکوسیت"],
    nameFa: "لکوسیت مایع منی",
    unit: "میلیون/mL",
    low: 0, high: 1, decimals: 1, category: "support",
    meaningHigh: "بیشتر از حد مرجع WHO (۱ میلیون) است؛ نشان التهاب/عفونت دستگاه تناسلی — با پزشک بررسی شود.",
    adviceHigh: "برای بررسی عفونت دستگاه تناسلی با پزشک مشورت کنید",
  },
  {
    keys: ["liquefaction", "مایع‌سازی"],
    nameFa: "زمان مایع‌سازی",
    unit: "دقیقه",
    low: 10, high: 60, decimals: 0, category: "support",
    meaningHigh: "بیشتر از معمول طول کشیده است؛ در تکرار آزمایش بررسی می‌شود.",
  },
];

export function analyzeSperm(rawText: string, labTypeLabel: string): LocalLabParsed {
  const items = extractNumericItems(rawText, SPERM_TESTS);
  if (items.length === 0) return unreadableResult(labTypeLabel);

  const findings: LocalLabFinding[] = items.map(itemToFinding);
  const abnormalItems = items.filter((i) => i.status !== "normal");
  const hasCritical = items.some((i) => i.def.criticalLow !== undefined && i.value <= i.def.criticalLow);

  /* امتیاز الگوی کلی — الگوریتم اختصاصی موتور اسپرم */
  const core = items.filter((i) => i.def.category === "core");
  const coreAbnormal = core.filter((i) => i.status !== "normal");
  let overall: string;
  if (coreAbnormal.length === 0) {
    overall = `برگه با «موتور تخصصی اسپرم» دکتر۲۴۷ خوانده شد و پارامترهای اصلی با مراجع WHO ۲۰۲۱ مقایسه شدند: همهٔ ${toFa(core.length)} پارامتر اصلی (حجم، غلظت، تحرک، فرم) در حد طبیعی است — الگوی کلی «نرمال» است.`;
  } else if (coreAbnormal.length >= 3 || hasCritical) {
    overall = `برگه با «موتور تخصصی اسپرم» دکتر۲۴۷ خوانده شد: ${toFa(coreAbnormal.length)} پارامتر اصلی خارج از حد مرجع WHO است (${coreAbnormal.map((i) => `${i.def.nameFa}=${fmtNum(i.value)}`).join("، ")}). الگوی کلی «نیازمند بررسی پزشکی» است؛ این نتیجه با تکرار آزمایش بعد از ۲–۳ ماه و معاینهٔ اورولوژیست تکمیل می‌شود.`;
  } else {
    overall = `برگه با «موتور تخصصی اسپرم» دکتر۲۴۷ خوانده شد: ${toFa(coreAbnormal.length)} پارامتر اصلی (${coreAbnormal.map((i) => i.def.nameFa).join("، ")}) کمی خارج از حد مرجع WHO است. الگوی کلی «مرزی» است — تکرار آزمایش بعد از ۲–۳ ماه (بعد از اصلاح سبک زندگی) قدم منطقی بعدی است.`;
  }

  const advice: string[] = [];
  if (abnormalItems.length > 0)
    advice.push("آزمایش را بعد از ۲ تا ۳ ماه تکرار کنید؛ تولید اسپرم چرخه‌ای است و نتیجهٔ یک‌بار ممکن است گذرا باشد");
  advice.push("مصرف سیگار/قلیان، گرما زیاد (سونا/جکوزی)، لپ‌تاپ روی پا و کم‌خوابی را کم کنید؛ همگی با کیفیت اسپرم مرتبط‌اند");
  advice.push("برای جمع‌بندی باروری و شروع درمان در صورت نیاز، به اورولوژیست مراجعه کنید");
  advice.push(...baseAdvice());

  return {
    documentType: "آزمایش مایع منی (اسپرم)",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency: hasCritical ? "soon" : "routine",
    urgencyNote:
      hasCritical
        ? "یکی از پارامترها خیلی پایین است — مراجعه به اورولوژیست در اولین فرصت."
        : "فوریت درمانی ندارد — پیگیری معمول با اورولوژیست کافی است.",
    found: items.length,
    abnormal: abnormalItems.length,
  };
}
