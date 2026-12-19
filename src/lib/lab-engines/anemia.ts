/* ============================================================
   موتور ۳ — «تفسیر آزمایش کم‌خونی» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور (طبقه‌بندی بالینی کم‌خونی):
   ۱) شدت کم‌خونی بر اساس هموگلوبین (خفیف / متوسط / شدید)
   ۲) اندازهٔ گویچه‌ها بر اساس MCV:
      • میکروسیتیک (MCV<80) → فقر آهن یا تالاسمی مینور؛ تفکیک با
        «شاخص منتزر» = MCV ÷ RBC (کمتر از ۱۳ → تالاسمی محتمل‌تر)
      • نورموسیتیک (۸۰–۱۰۰) → کم‌خونی بیماری زمینه‌ای/فاز حاد
      • ماکروسیتیک (MCV>100) → کمبود B12/فولات
   ۳) تأیید با فریتین / آهن / B12 اگر روی برگه باشد
   ۴) توصیهٔ هدفمند مطابق همان الگو (آهن‌درمانی، B12، ژنتیک تالاسمی…)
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

/* ---------- جدول مرجع موتور کم‌خونی ---------- */
const ANEMIA_TESTS: LabTestDef[] = [
  {
    keys: ["hgb", "hemoglobin", "haemoglobin", "هموگلوبین"],
    nameFa: "هموگلوبین (HGB)",
    unit: "g/dL",
    low: 12, high: 17, decimals: 1, category: "core",
    meaningLow: "پایین‌تر از طبیعی است — نشانهٔ کم‌خونی؛ الگوی آن در ادامه تعیین می‌شود.",
    adviceLow: "برای بررسی علت کم‌خونی با پزشک مشورت کنید",
    criticalLow: 7,
  },
  {
    keys: ["hct", "hematocrit", "pcv"],
    nameFa: "هماتوکریت (HCT)",
    unit: "%",
    low: 36, high: 50, decimals: 1, category: "core",
    meaningLow: "پایین‌تر از طبیعی است؛ همراه با هموگلوبین پایین نشانهٔ کم‌خونی است.",
  },
  {
    keys: ["rbc", "erythrocyte count", "erythrocyte", "گویچه های قرمز"],
    nameFa: "گویچه‌های قرمز خون (RBC)",
    unit: "10^6/µL",
    low: 4.0, high: 6.0, decimals: 1, category: "core",
    meaningLow: "کمتر از معمول است و می‌تواند از نشانه‌های کم‌خونی باشد.",
  },
  {
    keys: ["mcv"],
    nameFa: "حجم متوسط گویچه قرمز (MCV)",
    unit: "fL",
    low: 80, high: 100, decimals: 1, category: "core",
    meaningHigh: "گویچه‌های خون بزرگ‌تر از معمول‌اند؛ الگوی کمبود ویتامین B12 یا فولات.",
    meaningLow: "گویچه‌های خون کوچک‌تر از معمول‌اند؛ الگوی فقر آهن یا تالاسمی مینور.",
  },
  {
    keys: ["mch"],
    nameFa: "میانگین هموگلوبین گویچه (MCH)",
    unit: "pg",
    low: 27, high: 33, decimals: 1, category: "core",
    meaningLow: "کمتر از معمول است؛ با کم‌خونی فقر آهن سازگار است.",
  },
  {
    keys: ["mchc"],
    nameFa: "غلظت هموگلوبین گویچه (MCHC)",
    unit: "g/dL",
    low: 32, high: 36, decimals: 1, category: "core",
    meaningLow: "کمتر از معمول است؛ رنگ‌پریدگی گویچه‌ها — با فقر آهن سازگار است.",
  },
  {
    keys: ["rdw", "rdw-cv"],
    nameFa: "پراکندگی حجم گویچه‌ها (RDW)",
    unit: "%",
    low: 11.5, high: 14.5, decimals: 1, category: "support",
    meaningHigh: "بالاتر از معمول است؛ اندازهٔ گویچه‌ها ناهمگون شده — در فقر آهن فعال یا کمبود B12 بالا می‌رود.",
  },
  {
    keys: ["ferritin", "فریتین"],
    nameFa: "فریتین (ذخیرهٔ آهن)",
    unit: "ng/mL",
    low: 30, high: 400, decimals: 0, category: "support",
    meaningLow: "پایین‌تر از طبیعی است — ذخیرهٔ آهن بدن خالی شده است؛ علت اصلی شایع کم‌خونی میکروسیتیک.",
    adviceLow: "درمان آهن را فقط با نظر پزشک شروع کنید؛ آزمایش مجدد بعد از ۲-۳ ماه لازم است",
  },
  {
    keys: ["iron", "serum iron", "آهن خون"],
    nameFa: "آهن خون",
    unit: "µg/dL",
    low: 60, high: 170, decimals: 0, category: "support",
    meaningLow: "کمتر از طبیعی است؛ همراه فریتین پایین، نشان فقر آهن است.",
  },
  {
    keys: ["tibc", "total iron binding"],
    nameFa: "ظرفیت اتصال آهن (TIBC)",
    unit: "µg/dL",
    low: 250, high: 450, decimals: 0, category: "support",
    meaningHigh: "بالاتر از معمول است؛ بدن به‌دنبال آهن می‌گردد — الگوی فقر آهن.",
  },
  {
    keys: ["vitamin b12", "b12", "cobalamin", "ویتامین ب۱۲"],
    nameFa: "ویتامین B12",
    unit: "pg/mL",
    low: 200, high: 900, decimals: 0, category: "support",
    meaningLow: "پایین‌تر از طبیعی است؛ علت شایع کم‌خونی ماکروسیتیک و خواب‌اندازی/سوزش دست‌وپا.",
    adviceLow: "برای تأیید کمبود B12 و شروع درمان با پزشک مشورت کنید",
  },
  {
    keys: ["folate", "folic", "فولات"],
    nameFa: "فولات (اسید فولیک)",
    unit: "ng/mL",
    low: 3, high: 17, decimals: 1, category: "support",
    meaningLow: "پایین‌تر از طبیعی است؛ همراه B12 پایین علت کم‌خونی ماکروسیتیک است.",
  },
];

interface AnemiaPattern {
  key: string;
  title: string;
  detail: string;
}

/** الگوریتم طبقه‌بندی کم‌خونی — قلب اختصاصی این موتور */
function classifyAnemia(items: ParsedItem[]): AnemiaPattern | null {
  const get = (fa: string) => items.find((i) => i.def.nameFa.includes(fa));
  const hgb = get("هموگلوبین");
  const mcv = get("(MCV)");
  const rbc = get("(RBC)");
  const ferritin = get("فریتین");

  if (!hgb || hgb.status === "normal") return null;

  const patterns: AnemiaPattern[] = [];
  if (mcv) {
    if (mcv.value < 80) {
      /* میکروسیتیک — تفکیک فقر آهن از تالاسمی با شاخص منتزر */
      if (ferritin && ferritin.status === "low") {
        patterns.push({
          key: "iron-def",
          title: "الگوی کم‌خونی فقر آهن (میکروسیتیک)",
          detail: `گویچه‌های کوچک (MCV=${fmtNum(mcv.value)}) همراه با ذخیرهٔ آهن خالی (فریتین=${fmtNum(ferritin.value)}) — شایع‌ترین نوع کم‌خونی؛ با درمان آهن معمولاً جبران می‌شود.`,
        });
      } else if (rbc && mcv.value > 0) {
        const mentzer = mcv.value / rbc.value;
        if (mentzer < 13) {
          patterns.push({
            key: "thalassemia",
            title: "احتمال ویژگی تالاسمی مینور (میکروسیتیک)",
            detail: `شاخص منتزر (${fmtNum(mentzer)}) کمتر از ۱۳ است؛ با فریتین طبیعی این الگو بیش از فقر آهن به «ویژگی تالاسمی» شبیه است — آزمایش الگوفردی هموگلوبین (Hb electrophoresis) مشخص می‌کند.`,
          });
        } else {
          patterns.push({
            key: "iron-def-likely",
            title: "الگوی کم‌خونی فقر آهن (میکروسیتیک)",
            detail: `گویچه‌های کوچک (MCV=${fmtNum(mcv.value)}) — با آزمایش فریتین و آهن تأیید می‌شود.`,
          });
        }
      } else {
        patterns.push({
          key: "micro-unspec",
          title: "کم‌خونی میکروسیتیک (گویچه‌های کوچک)",
          detail: "شایع‌ترین علل: فقر آهن و ویژگی تالاسمی؛ آزمایش فریتین و آهن برای تفکیک لازم است.",
        });
      }
    } else if (mcv.value > 100) {
      patterns.push({
        key: "macro",
        title: "الگوی کم‌خونی ماکروسیتیک (گویچه‌های بزرگ)",
        detail: "معمولاً با کمبود ویتامین B12 یا فولات همراه است؛ اگر این آزمایش‌ها روی برگه نیست، درخواستشان به پزشک گفته شود.",
      });
    } else {
      patterns.push({
        key: "normo",
        title: "کم‌خونی نورموسیتیک (گویچه‌های اندازهٔ طبیعی)",
        detail: "می‌تواند فاز حاد بیماری، کم‌خونی بیماری زمینه‌ای یا خون‌ریزی اخیر باشد؛ تفسیر با پزشک لازم است.",
      });
    }
  }

  /* شدت بر اساس هموگلوبین */
  const v = hgb.value;
  let severity: AnemiaPattern | null = null;
  if (v < 8) severity = { key: "sev3", title: "کم‌خونی شدید", detail: "هموگلوبین خیلی پایین است — پیگیری پزشکی سریع لازم دارد." };
  else if (v < 10.5) severity = { key: "sev2", title: "کم‌خونی متوسط", detail: "درصدی پایین‌تر از حد طبیعی است؛ در چند هفته با درمان پیگیری می‌شود." };
  else severity = { key: "sev1", title: "کم‌خونی خفیف", detail: "کمی پایین‌تر از حد طبیعی است؛ با اصلاح تغذیه/درمان پزشک جبران‌پذیر است." };

  return { key: severity!.key, title: `${severity!.title}${patterns.length ? ` — ${patterns[0].title}` : ""}`, detail: `${severity!.detail} ${patterns[0]?.detail ?? ""}`.trim() };
}

export function analyzeAnemia(rawText: string, labTypeLabel: string): LocalLabParsed {
  const items = extractNumericItems(rawText, ANEMIA_TESTS);
  if (items.length === 0) return unreadableResult(labTypeLabel);

  const findings: LocalLabFinding[] = items.map(itemToFinding);
  const abnormalItems = items.filter((i) => i.status !== "normal");
  const hasCritical = items.some(
    (i) => i.def.criticalLow !== undefined && i.value <= i.def.criticalLow
  );

  const pattern = classifyAnemia(items);

  let overall: string;
  if (pattern) {
    overall = `برگه با «موتور تخصصی کم‌خونی» دکتر۲۴۷ خوانده شد: ${pattern.title}. ${pattern.detail} تفسیر نهایی و شروع درمان فقط با پزشک انجام می‌شود.`;
  } else if (abnormalItems.length === 0) {
    overall = `برگه با «موتور تخصصی کم‌خونی» دکتر۲۴۷ خوانده شد: هموگلوبین و شاخص‌های خون‌سازی در محدودهٔ طبیعی است و الگوی کم‌خونی دیده نمی‌شود.`;
  } else {
    const names = abnormalItems.slice(0, 3).map((i) => i.def.nameFa).join("، ");
    overall = `برگه با «موتور تخصصی کم‌خونی» دکتر۲۴۷ خوانده شد: از ${toFa(items.length)} آیتم، ${toFa(abnormalItems.length)} مورد خارج از محدوده است (${names})؛ الگوی مشخص کم‌خونی با داده‌های برگه قابل تعیین نبود و با پزشک بررسی می‌شود.`;
  }

  const advice: string[] = [];
  if (pattern?.key.startsWith("iron")) advice.push("غذاهای غنی از آهن (گوشت قرمز، جگر، عدس، اسفناج) و هم‌زمان ویتامین C کمک‌کننده است؛ چای/قهوه را با فاصلهٔ ۲ ساعت از غذا بنوشید");
  if (pattern?.key === "thalassemia") advice.push("قبل از مصرف مکمل آهن با پزشک مشورت کنید؛ در ویژگی تالاسمی آهن اضافه مفید نیست");
  if (pattern?.key === "macro") advice.push("منابع B12 (گوشت، تخم‌مرغ، لبنیات) و فولات (سبزیجات برگ‌سبز) را بیشتر کنید و آزمایش B12/فولات درخواست کنید");
  for (const it of abnormalItems.slice(0, 3)) {
    const a = it.status === "low" ? it.def.adviceLow : it.status === "high" ? it.def.adviceHigh : undefined;
    if (a && !advice.includes(a)) advice.push(a);
  }
  advice.push(...baseAdvice());

  const urgency = pattern?.key === "sev3" ? "urgent" : hasCritical ? "urgent" : "soon";

  return {
    documentType: "آزمایش کم‌خونی و خون‌سازی",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency,
    urgencyNote:
      urgency === "urgent"
        ? "هموگلوبین در ناحیهٔ حساس است — همین امروز با پزشک تماس بگیرید."
        : "کم‌خونی به درمان پیگیرانه نیاز دارد — در چند روز آینده به پزشک مراجعه کنید.",
    found: items.length,
    abnormal: abnormalItems.length,
  };
}
