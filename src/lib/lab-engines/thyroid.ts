/* ============================================================
   موتور ۷ — «تفسیر آزمایش تیروئید» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور (درخت تصمیم بالینی):
   ۱) خواندن TSH، FT4، FT3، Anti-TPO، Anti-Tg
   ۲) درخت تصمیم:
      TSH بالا + FT4 پایین → کم‌کاری آشکار تیروئید
      TSH بالا + FT4 طبیعی → کم‌کاری تحت‌بالینی
      TSH پایین + FT4 بالا → پرکاری آشکار
      TSH پایین + FT4 طبیعی → پرکاری تحت‌بالینی
      TSH پایین + FT4 پایین → الگوی مرکزی (هیپوفیزی) — نادر
      همه طبیعی → یوتایرود (عملکرد طبیعی)
   ۳) آنتی‌بادی مثبت → یادداشت «منشا خودایمنی» (هایاشیموتو/گریوز)
   ۴) یادداشت بارداری: در بارداری محدودهٔ TSH متفاوت است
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

/* ---------- جدول مرجع موتور تیروئید ---------- */
const THYROID_TESTS: LabTestDef[] = [
  {
    keys: ["tsh"],
    nameFa: "TSH (هیپوفیز — تنظیم تیروئید)",
    unit: "mIU/L",
    low: 0.4, high: 4.5, decimals: 2, category: "core",
    meaningHigh: "بالاتر از محدوده است؛ هیپوفیز به تیروئید «سخت‌تر دستور می‌دهد» — الگوی کم‌کاری تیروئید.",
    meaningLow: "پایین‌تر از محدوده است؛ هیپوفیز «فشار کمتری» می‌دهد — الگوی پرکاری تیروئید.",
    criticalLow: 0.01,
    criticalHigh: 12,
  },
  {
    keys: ["ft4", "free t4", "free thyroxine", "تیروکسین آزاد"],
    nameFa: "هورمون تیروئید آزاد (FT4)",
    unit: "pmol/L",
    low: 12, high: 22, decimals: 1, category: "core",
    meaningHigh: "بالاتر از محدوده است؛ با تپش قلب، تعریق و کاهش وزن ناخواسته همراه است.",
    meaningLow: "پایین‌تر از محدوده است؛ با خستگی، سردی بدن و اضافه‌وزن همراه است.",
  },
  {
    keys: ["ft3", "free t3", "triiodothyronine", "تری‌یدوتیرونین آزاد"],
    nameFa: "هورمون تیروئید آزاد (FT3)",
    unit: "pmol/L",
    low: 3.1, high: 6.8, decimals: 1, category: "core",
    meaningHigh: "بالاتر از محدوده است؛ همراه با الگوی پرکاری تیروئید.",
    meaningLow: "پایین‌تر از محدوده است؛ همراه با الگوی کم‌کاری تیروئید.",
  },
  {
    keys: ["anti-tpo", "anti tpo", "tpoab", "antitpo"],
    nameFa: "آنتی‌بادی تیروئید (Anti-TPO)",
    unit: "IU/mL",
    low: 0, high: 34, decimals: 0, category: "ab",
    meaningHigh: "مثبت است؛ نشان منشا خودایمنی است (شایع‌ترین علت کم‌کاری: هایاشیموتو؛ و در پرکاری: گریوز).",
    adviceHigh: "آنتی‌بادی مثبت به‌تنهایی درمان لازم ندارد اما پیگیری دوره‌ای عملکرد تیروئید را لازم می‌کند",
  },
  {
    keys: ["anti-tg", "thyroglobulin ab", "tgab"],
    nameFa: "آنتی‌بادی تیروگلوبولین (Anti-Tg)",
    unit: "IU/mL",
    low: 0, high: 115, decimals: 0, category: "ab",
    meaningHigh: "مثبت است؛ همراه Anti-TPO، منشا خودایمنی را تأیید می‌کند.",
  },
];

/** الگوی نهایی — خروجی اختصاصی موتور تیروئید */
interface ThyroidPattern {
  title: string;
  detail: string;
  urgency: LocalLabParsed["urgency"];
}

function classifyThyroid(items: ParsedItem[]): ThyroidPattern | null {
  const get = (fa: string) => items.find((i) => i.def.nameFa.includes(fa));
  const tsh = get("TSH");
  const ft4 = get("(FT4)");
  const ft3 = get("(FT3)");
  const tpo = get("Anti-TPO");

  if (!tsh) return null;

  const tshHigh = tsh.status === "high";
  const tshLow = tsh.status === "low";
  const ft4Low = ft4?.status === "low";
  const ft4High = ft4?.status === "high";

  if (tshHigh && ft4Low) {
    return {
      title: `کم‌کاری آشکار تیروئید (TSH=${fmtNum(tsh.value)} بالا، FT4=${ft4 ? fmtNum(ft4.value) : "—"} پایین)`,
      detail: `تیروئید هورمون کمتر از نیاز بدن تولید می‌کند؛ درمان جایگزینی لوتروکس معمولاً ساده و مؤثر است${tpo && tpo.status === "high" ? " و آنتی‌بادی مثبت نشان منشا هایاشیموتو (خودایمنی) است" : ""}.`,
      urgency: "soon",
    };
  }
  if (tshHigh && !ft4Low) {
    return {
      title: `کم‌کاری تحت‌بالینی تیروئید (TSH=${fmtNum(tsh.value)} بالا، FT4 طبیعی)`,
      detail: `تیروئید کمی آهسته‌تر از نیاز بدن کار می‌کند${tpo && tpo.status === "high" ? " و آنتی‌بادی مثبت احتمال پیشرفت به کم‌کاری آشکار را نشان می‌دهد" : ""}؛ تصمیم شروع دارو بر اساس مقدار TSH، سن و بارداری با پزشک است.`,
      urgency: "routine",
    };
  }
  if (tshLow && ft4High) {
    return {
      title: `پرکاری آشکار تیروئید (TSH=${fmtNum(tsh.value)} پایین، FT4=${ft4 ? fmtNum(ft4.value) : "—"} بالا)`,
      detail: "تیروئید بیش از نیاز کار می‌کند؛ گام‌های بعدی اسکن تیروئید و تصمیم درمان با پزشک (اندوکرینولوژیست) است.",
      urgency: "soon",
    };
  }
  if (tshLow && !ft4High) {
    if (ft4Low) {
      return {
        title: "الگوی مرکزی (هیپوفیزی) — نادر",
        detail: "TSH و FT4 هر دو پایین‌اند؛ الگوی نادری که منشا آن هیپوفیز است و بررسی تخصصی لازم دارد.",
        urgency: "soon",
      };
    }
    return {
      title: `پرکاری تحت‌بالینی (TSH=${fmtNum(tsh.value)} پایین، FT4 طبیعی)`,
      detail: "بعضی افراد علامت ندارند؛ تصمیم درمان به علائم، سن و مقدار TSH بستگی دارد — پیگیری با اندوکرینولوژیست.",
      urgency: "routine",
    };
  }
  if (tpo && tpo.status === "high") {
    return {
      title: "عملکرد تیروئید طبیعی با آنتی‌بادی خودایمنی مثبت",
      detail: "الان تیروئید خوب کار می‌کند، اما آنتی‌بادی مثبت خطر افت عملکرد در آینده را بیشتر می‌کند؛ آزمایش دوره‌ای (هر ۶–۱۲ ماه) توصیه می‌شود.",
      urgency: "routine",
    };
  }
  return {
    title: "عملکرد طبیعی تیروئید (یوتایرود)",
    detail: `TSH و هورمون‌های آزاد در محدودهٔ طبیعی است${ft3 ? " و FT3 هم طبیعی است" : ""}.`,
    urgency: "routine",
  };
}

export function analyzeThyroid(rawText: string, labTypeLabel: string): LocalLabParsed {
  const items = extractNumericItems(rawText, THYROID_TESTS);
  if (items.length === 0) return unreadableResult(labTypeLabel);

  const findings: LocalLabFinding[] = items.map(itemToFinding);
  const abnormalItems = items.filter((i) => i.status !== "normal");
  const hasCritical = items.some(
    (i) =>
      (i.def.criticalHigh !== undefined && i.value >= i.def.criticalHigh) ||
      (i.def.criticalLow !== undefined && i.value <= i.def.criticalLow)
  );

  const pattern = classifyThyroid(items);
  const isPregnancy = /(pregnan|باردار|بارداری)/i.test(rawText);

  let overall: string;
  if (pattern) {
    overall = `برگه با «موتور تخصصی تیروئید» دکتر۲۴۷ خوانده شد: ${pattern.title}. ${pattern.detail} تفسیر نهایی و شروع/تنظیم دارو فقط با پزشک انجام می‌شود.`;
  } else {
    const names = abnormalItems.slice(0, 3).map((i) => i.def.nameFa).join("، ");
    overall = `برگه با «موتور تخصصی تیروئید» دکتر۲۴۷ خوانده شد: از ${toFa(items.length)} آیتم، ${toFa(abnormalItems.length)} مورد خارج از محدوده است (${names})؛ الگوی کامل با این داده‌ها تعیین نشد و با پزشک بررسی می‌شود.`;
  }
  if (isPregnancy) {
    overall += " نکتهٔ بارداری: در بارداری محدودهٔ مرجع TSH پایین‌تر است (حدود تا ۲٫۵-۳) و تفسیر با پزشک انجام می‌شود.";
  }

  const advice: string[] = [];
  if (pattern?.title.includes("کم‌کاری"))
    advice.push("لوتروکس را صبح ناشتا و با آب، حداقل ۳۰-۶۰ دقیقه قبل از صبحانه بگیرید؛ کلسیم/آهن را با فاصلهٔ ۴ ساعت مصرف کنید");
  if (pattern?.title.includes("پرکاری"))
    advice.push("تا تنظیم درمان، کافئین و انرژی‌زاهای سنگین را کم کنید و ضربان قلب/کاهش وزن را به پزشک گزارش بدهید");
  const tpo = items.find((i) => i.def.nameFa.includes("Anti-TPO"));
  if (tpo && tpo.status === "high")
    advice.push("آزمایش تیروئید را طبق نظر پزشک هر ۶–۱۲ ماه تکرار کنید");
  advice.push(...baseAdvice());

  return {
    documentType: "پروفایل تیروئید",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency: hasCritical || pattern?.urgency === "soon" ? "soon" : "routine",
    urgencyNote:
      hasCritical || pattern?.urgency === "soon"
        ? "این الگو در چند روز آینده پیگیری پزشکی لازم دارد."
        : "فوریت درمانی ندارد — پیگیری معمول با پزشک کافی است.",
    found: items.length,
    abnormal: abnormalItems.length,
  };
}
