/* ============================================================
   موتور ۲ — «تفسیر آزمایش ادرار» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور:
   ۱) آیتم‌های کیفی نوار ادرار (پروتئین، قند، کتون، نیتریت،
      لکوسیت استراز، خون) — منفی/ردی/مثبت
   ۲) آیتم‌های میکروسکوپی (گویچه سفید/قرمز، اپیتلیال، کست، کریستال)
   ۳) «الگوی عفونت ادراری»: نیتریت مثبت + لکوسیت استراز مثبت یا
      WBC بالا → اعلام الگوی عفونت با زبان ساده
   ۴) پشتیبانی از آنتی‌بیوگرام: حساس (S) و مقاوم (R) برای هر آنتی‌بیوتیک
   ============================================================ */

import {
  extractNumericItems,
  extractQualItems,
  itemToFinding,
  urgencyFrom,
  urgencyNoteFor,
  baseAdvice,
  unreadableResult,
  toFa,
  type LabTestDef,
  type LocalLabFinding,
  type LocalLabParsed,
  type QualTestDef,
} from "./core";

/* ---------- آیتم‌های کمّی میکروسکوپی ادرار ---------- */
const URINE_MICRO_TESTS: LabTestDef[] = [
  {
    keys: ["wbc", "wbc/hpf", "pus cell", "goyche sefid", "گویچه های سفید"],
    nameFa: "گویچه‌های سفید ادرار (WBC)",
    unit: "در میدان دید",
    low: 0, high: 5, decimals: 0, category: "micro",
    meaningHigh: "بیشتر از معمول است؛ نشانهٔ التهاب یا عفونت مجاری ادراری است؛ با نیتریت و علائم شما تفسیر می‌شود.",
    adviceHigh: "اگر سوزش ادرار، تکرر یا تب داری، برای بررسی عفونت ادراری به پزشک مراجعه کن",
  },
  {
    keys: ["rbc", "rbc/hpf", "red cell", "گویچه های قرمز"],
    nameFa: "گویچه‌های قرمز ادرار (RBC)",
    unit: "در میدان دید",
    low: 0, high: 3, decimals: 0, category: "micro",
    meaningHigh: "بیشتر از معمول است؛ خون در ادرار در عفونت، سنگ کلیه یا سایر شرایط دیده می‌شود؛ پیگیری لازم دارد.",
    adviceHigh: "پیگیری خون در ادرار با پزشک الزامی است؛ حتی اگر بی‌درد باشد",
  },
  {
    keys: ["epithelial", "اپیتلیال"],
    nameFa: "سلول‌های اپیتلیال ادرار",
    unit: "در میدان دید",
    low: 0, high: 5, decimals: 0, category: "micro",
    meaningHigh: "بیشتر از معمول است؛ معمولاً آلودگی نمونه از پوست است؛ در صورت تعداد خیلی زیاد، نمونه‌گیری دوباره توصیه می‌شود.",
  },
  {
    keys: ["cast", "cylinder", "کست", "سیلندر"],
    nameFa: "کست‌های ادرار",
    unit: "در میدان دید",
    low: 0, high: 1, decimals: 0, category: "micro",
    meaningHigh: "دیده شده است؛ بسته به نوع کست می‌تواند با کم‌آبی، تمرین سنگین یا درگیری کلیه مرتبط باشد؛ با پزشک بررسی شود.",
  },
  {
    keys: ["crystal", "کریستال", "بلور"],
    nameFa: "کریستال‌های ادرار",
    unit: "",
    low: 0, high: 0, decimals: 0, category: "micro",
    meaningHigh: "دیده شده است؛ در خوردن کم آب یا تمایل به سنگ ادراری رخ می‌دهد؛ نوشیدن آب کافی و پیگیری پزشک توصیه می‌شود.",
    adviceHigh: "روزانه حدود ۸ لیوان آب بنوشید و برای بررسی تمایل به سنگ ادراری با پزشک مشورت کنید",
  },
  {
    keys: ["bacteria", "bacteriuria", "باکتری"],
    nameFa: "باکتری ادرار",
    unit: "",
    low: 0, high: 0, decimals: 0, category: "micro",
    meaningHigh: "دیده شده است؛ همراه با گویچه‌های سفید بالا، نشان عفونت ادراری است؛ کشت ادرار جهت انتخاب آنتی‌بیوتیک کمک‌کننده است.",
  },
];

/* ---------- آیتم‌های کیفی نوار ادرار ---------- */
const URINE_QUAL_TESTS: QualTestDef[] = [
  {
    keys: ["albumin", "protein", "پروتئین"],
    nameFa: "پروتئین ادرار",
    meaningPositive: "پروتئین در ادرار مثبت است؛ در شرایط طبیعی باید منفی باشد؛ بررسی کلیه و تکرار آزمایش لازم است.",
    meaningNegative: "منفی است — مورد انتظار طبیعی.",
    advice: "برای بررسی علت پروتئین ادرار با پزشک مشورت کنید",
    contextOnly: /(urin|uria|\(ur\)|ادرار)/i,
  },
  {
    keys: ["glucose"],
    nameFa: "گلوکز ادرار",
    meaningPositive: "قند در ادرار دیده شده است؛ معمولاً وقتی قند خون خیلی بالا باشد رخ می‌دهد؛ با آزمایش قند خون بررسی شود.",
    meaningNegative: "منفی است — مورد انتظار طبیعی.",
    contextOnly: /(urin|uria|\(ur\)|ادرار)/i,
  },
  {
    keys: ["ketone", "کتون"],
    nameFa: "کتون ادرار",
    meaningPositive: "کتون در ادرار مثبت است؛ در گرسنگی طولانی یا قند خیلی بالا رخ می‌دهد؛ همراه قند خون با پزشک بررسی شود.",
    meaningNegative: "منفی است — مورد انتظار طبیعی.",
  },
  {
    keys: ["nitrite", "نیتریت"],
    nameFa: "نیتریت ادرار",
    meaningPositive: "نیتریت مثبت معمولاً نشان عفونت ادراری است؛ در صورت سوزش ادرار یا تب، به پزشک مراجعه کنید.",
    meaningNegative: "منفی است — البته نیتریت منفی عفونت را کاملاً رد نمی‌کند.",
    advice: "در صورت سوزش ادرار یا تب، درمان عفونت ادراری را با پزشک پیگیری کنید",
  },
  {
    keys: ["leukocyte esterase", "leuk esterase", "لکوسیت استراز"],
    nameFa: "لکوسیت استراز ادرار",
    meaningPositive: "مثبت است و نشان گویچه‌های سفید در ادرار است؛ با عفونت یا التهاب مجاری ادراری همراه است.",
    meaningNegative: "منفی است — مورد انتظار طبیعی.",
  },
  {
    keys: ["blood", "خون ادرار"],
    nameFa: "خون در ادرار",
    meaningPositive: "خون در ادرار دیده شده است؛ در عفونت، سنگ کلیه یا سایر شرایط رخ می‌دهد؛ پیگیری پزشکی لازم است.",
    meaningNegative: "منفی است — مورد انتظار طبیعی.",
    advice: "پیگیری خون ادرار با پزشک الزامی است",
    contextOnly: /(urin|uria|\(ur\)|ادرار)/i,
  },
  {
    keys: ["urobilinogen", "یوروبیلینوژن"],
    nameFa: "یوروبیلینوژن ادرار",
    meaningPositive: "بالاتر از معمول است؛ با کبد و همولیز (شکستن گویچه‌های قرمز) مرتبط است؛ با آزمایش کبد بررسی شود.",
    meaningNegative: "منفی یا در حد طبیعی است.",
  },
  {
    keys: ["bilirubin", "بیلی‌روبین"],
    nameFa: "بیلی‌روبین ادرار",
    meaningPositive: "مثبت است؛ در شرایط طبیعی باید منفی باشد؛ با درگیری کبد یا صفرا مرتبط است؛ آزمایش کبد لازم است.",
    meaningNegative: "منفی است — مورد انتظار طبیعی.",
  },
];

/* ---------- الگوریتم اصلی تفسیر ادرار ---------- */
export function analyzeUrine(rawText: string, labTypeLabel: string): LocalLabParsed {
  const findings: LocalLabFinding[] = [];

  const microItems = extractNumericItems(rawText, URINE_MICRO_TESTS);
  const qualResults = extractQualItems(rawText, URINE_QUAL_TESTS);

  for (const it of microItems) findings.push(itemToFinding(it));
  for (const q of qualResults) {
    findings.push({
      name: q.def.nameFa,
      value: q.valueLabel,
      unit: "",
      range: "منفی",
      status: q.status,
      meaning: q.meaning,
    });
  }

  if (findings.length === 0) return unreadableResult(labTypeLabel);

  /* ---------- الگوی عفونت ادراری (الگوریتم اختصاصی موتور ادرار) ---------- */
  const nitritePos = qualResults.some((q) => q.def.nameFa === "نیتریت ادرار" && q.status === "high");
  const esterasePos = qualResults.some((q) => q.def.nameFa === "لکوسیت استراز ادرار" && q.status === "high");
  const wbcItem = microItems.find((i) => i.def.keys.includes("wbc"));
  const wbcHigh = wbcItem ? wbcItem.status === "high" : false;
  const bacteriaSeen = microItems.some((i) => i.def.keys.includes("bacteria") && i.status === "high");
  const utiSigns = [nitritePos, esterasePos, wbcHigh, bacteriaSeen].filter(Boolean).length;
  const utiPattern = utiSigns >= 2;

  /* ---------- آنتی‌بیوگرام: حساس/مقاوم ---------- */
  const abxFindings: LocalLabFinding[] = [];
  const abxLines = rawText.split(/\r?\n/).filter((l) => /\b(S|R)\b\s*(\/|\||$|\b)/i.test(l) && /(cipro|cefixime|nitrofurantoin|amoxicillin|cotrimoxazole|co-trimoxazole|gentamicin|ceftriaxone|levofloxacin|nalidixic|tetracycline|cephalexin|azithromycin|fosfomycin|itrus|amikacin)/i.test(l));
  for (const line of abxLines.slice(0, 8)) {
    const name = line.replace(/[^\w\s-]/g, " ").trim().split(/\s+/)[0] ?? "";
    if (!name) continue;
    const isResistant = /\bR\b/.test(line) && !/\bS\b/.test(line);
    abxFindings.push({
      name: `آنتی‌بیوگرام — ${name}`,
      value: isResistant ? "مقاوم (R)" : "حساس (S)",
      unit: "",
      range: "—",
      status: isResistant ? "high" : "normal",
      meaning: isResistant
        ? "این باکتری به این آنتی‌بیوتیک مقاوم است؛ پزشک از بین «حساس‌ها» دارو را انتخاب می‌کند."
        : "باکتری عامل عفونت به این آنتی‌بیوتیک حساس است — انتخاب نهایی دارو با پزشک است.",
    });
  }
  findings.push(...abxFindings);

  const abnormal = findings.filter((f) => f.status !== "normal");
  const urgency = urgencyFrom([], abnormal.some((f) => f.status === "high") && abnormal.length >= 3);

  /* ---------- جمع‌بندی ---------- */
  let overall: string;
  if (utiPattern) {
    const utiParts = [
      nitritePos ? "نیتریت مثبت" : "",
      esterasePos ? "لکوسیت استراز مثبت" : "",
      wbcHigh ? "گویچه‌های سفید بالا" : "",
      bacteriaSeen ? "باکتری دیده‌شده" : "",
    ].filter(Boolean);
    overall = `برگه با «موتور تخصصی ادرار» دکتر۲۴۷ خوانده شد: الگوی آزمایش با عفونت مجاری ادراری سازگار است (${utiParts.join("، ")}). انتخاب آنتی‌بیوتیک فقط با پزشک و ترجیحاً با کشت ادرار انجام می‌شود.`;
  } else if (abnormal.length === 0) {
    overall = `برگه با «موتور تخصصی ادرار» دکتر۲۴۷ خوانده شد: همهٔ ${toFa(findings.length)} آیتم خوانده‌شده منفی یا در محدودهٔ طبیعی است؛ الگوی عفونت ادراری دیده نمی‌شود.`;
  } else {
    const names = abnormal.slice(0, 4).map((f) => f.name).join("، ");
    overall = `برگه با «موتور تخصصی ادرار» دکتر۲۴۷ خوانده شد: از ${toFa(findings.length)} آیتم، ${toFa(abnormal.length)} مورد خارج از حالت طبیعی است (${names}). تفسیر نهایی با توجه به علائم شما در ویزیت پزشک انجام می‌شود.`;
  }

  const advice: string[] = [];
  if (utiPattern) advice.push("برای شروع درمان مناسب، نتیجهٔ کشت ادرار را به پزشک نشان بده و خوددرمانی نکن");
  for (const q of qualResults) {
    if (q.status === "high" && q.def.advice && !advice.includes(q.def.advice)) advice.push(q.def.advice);
  }
  for (const it of microItems) {
    if (it.status === "high") {
      const a = it.status === "high" ? it.def.adviceHigh : it.def.adviceLow;
      if (a && !advice.includes(a)) advice.push(a);
    }
  }
  advice.push("روزانه حدود ۸ لیوان آب بنوشید؛ مگر اینکه پزشک محدودیت مایعات برایتان داده باشد");
  advice.push(...baseAdvice());

  return {
    documentType: "آزمایش کامل ادرار",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency: urgency === "urgent" ? "soon" : urgency,
    urgencyNote:
      utiPattern
        ? "الگوی عفونت ادراری دیده شده است — در چند روز آینده به پزشک مراجعه کنید؛ در صورت تب و لرز زودتر."
        : urgencyNoteFor(urgency),
    found: findings.length,
    abnormal: abnormal.length,
  };
}
