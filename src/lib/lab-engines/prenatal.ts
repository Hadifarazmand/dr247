/* ============================================================
   موتور ۵ — «تفسیر غربالگری جنین» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور:
   ۱) خواندن مارکرهای غربالگری سه‌ماههٔ اول/دوم:
      PAPP-A، hCG آزاد بتا، AFP، uE3، اینهیبین A و NT (میلی‌متر)
   ۲) خواندن نسبت MoM (Multiple of Median) اگر روی برگه چاپ شده
   ۳) الگوی خطر سندروم داون: AFP کم + hCG بالا + uE3 کم؛
      الگوی خطر ترزومی ۱۸: همهٔ سه مارکر پایین؛
      خطر اسپینا بیفیدا: AFP بالا
   ۴) کلمات «Low Risk / High Risk / ریسک پایین / ریسک بالا»
      روی برگه هم خوانده می‌شود
   ۵) پیام محتاطانه: غربالگری «خطر» را تخمین می‌زند نه تشخیص قطعی —
      گام بعدی مشاورهٔ ژنتیک/تست‌های تشخیصی با پزشک است
   ============================================================ */

import {
  normalizeLabText,
  extractQualItems,
  baseAdvice,
  unreadableResult,
  toFa,
  fmtNum,
  type LocalLabFinding,
  type LocalLabParsed,
  type QualTestDef,
} from "./core";

/* ---------- مارکرهای کمّی با الگوی «نام = عدد MoM» ---------- */
interface MarkerDef {
  keys: string[];
  nameFa: string;
  /** محدودهٔ معمول MoM */
  momLow: number;
  momHigh: number;
  meaningHigh: string;
  meaningLow: string;
}

const MARKERS: MarkerDef[] = [
  {
    keys: ["papp-a", "pappa", "papp"],
    nameFa: "PAPP-A",
    momLow: 0.5, momHigh: 2.5,
    meaningHigh: "بالای حد میانهٔ معمول است؛ به‌تنهایی نگران‌کننده نیست.",
    meaningLow: "کمتر از حد میانه است؛ در غربالگری سه‌ماههٔ اول همراه NT و hCG تفسیر می‌شود.",
  },
  {
    keys: ["free beta hcg", "free β-hcg", "beta hcg", "bhcg", "hcg"],
    nameFa: "hCG آزاد بتا",
    momLow: 0.5, momHigh: 2.5,
    meaningHigh: "بالاتر از حد میانه است؛ همراه AFP/uE3 پایین، در الگوی خطر داون قرار می‌گیرد.",
    meaningLow: "پایین‌تر از حد میانه است؛ در کنار بقیهٔ مارکرها تفسیر می‌شود.",
  },
  {
    keys: ["afp", "alpha fetoprotein", "آلفا فیتوپروتئین"],
    nameFa: "AFP",
    momLow: 0.5, momHigh: 2.5,
    meaningHigh: "بالاتر از حد میانه است؛ می‌تواند با نقص دیوارهٔ شکمی/عصبی مرتبط باشد — سونوگرافی تخصصی لازم است.",
    meaningLow: "پایین‌تر از حد میانه است؛ در الگوی خطر داون قرار می‌گیرد.",
  },
  {
    keys: ["ue3", "estriol", "unconjugated estriol", "استریول"],
    nameFa: "uE3 (استریول)",
    momLow: 0.5, momHigh: 2.5,
    meaningLow: "پایین‌تر از حد میانه است؛ در الگوی خطر داون یا ترزومی ۱۸ قرار می‌گیرد.",
    meaningHigh: "در محدودهٔ معمول است.",
  },
  {
    keys: ["inhibin", "اینهیبین"],
    nameFa: "اینهیبین A",
    momLow: 0.5, momHigh: 2.5,
    meaningHigh: "بالاتر از حد میانه است؛ در غربالگری چهارگانه با بقیهٔ مارکرها تفسیر می‌شود.",
    meaningLow: "در محدودهٔ معمول است.",
  },
];

/** NT و سایر اندازه‌های میلی‌متری */
const MM_MARKERS: MarkerDef[] = [
  {
    keys: ["nt", "nuchal translucency", "شفافیت پس گردن"],
    nameFa: "شفافیت پس‌گردن (NT)",
    momLow: 0, momHigh: 3.0,
    meaningHigh: "بیشتر از حد معمول (حدود ۳ میلی‌متر در هفته‌های متناظر) است؛ سونوگرافی و مشاورهٔ ژنتیک لازم است.",
    meaningLow: "در حد معمول است.",
  },
];

/* ---------- ریسک اعلام‌شده روی برگه ---------- */
const RISK_DEFS: QualTestDef[] = [
  {
    keys: ["trisomy 21", "down syndrome", "داون", "t21"],
    nameFa: "ریسک اعلام‌شده — سندروم داون",
    meaningPositive: "برگه این خطر را «بالا» اعلام کرده است؛ این یک تخمین آماری است نه تشخیص — گام بعدی مشاورهٔ ژنتیک و در صورت نیاز تست تشخیصی (نیوکال/آمنیوسنتز) با پزشک است.",
    meaningNegative: "برگه این خطر را «پایین» اعلام کرده است — یعنی احتمال آماری کم است؛ غربالگری قطعی نیست.",
  },
  {
    keys: ["trisomy 18", "edwards", "ترزومی ۱۸"],
    nameFa: "ریسک اعلام‌شده — ترزومی ۱۸",
    meaningPositive: "برگه این خطر را «بالا» اعلام کرده است؛ مشاورهٔ ژنتیک برای گام بعدی لازم است.",
    meaningNegative: "برگه این خطر را «پایین» اعلام کرده است.",
  },
  {
    keys: ["neural tube", "spina bifida", "لوله عصبی"],
    nameFa: "ریسک اعلام‌شده — نقص لولهٔ عصبی",
    meaningPositive: "برگه این خطر را «بالا» اعلام کرده است؛ سونوگرافی تخصصی سه‌ماههٔ دوم بررسی می‌کند.",
    meaningNegative: "برگه این خطر را «پایین» اعلام کرده است.",
  },
];

function isHighRiskLine(line: string): boolean {
  return /(high risk|بالا| повышенный)/i.test(line) && /(risk|ریسک|خطر)/i.test(line);
}

function isLowRiskLine(line: string): boolean {
  return /(low risk|پایین)/i.test(line) && /(risk|ریسک|خطر)/i.test(line);
}

export function analyzePrenatal(rawText: string, labTypeLabel: string): LocalLabParsed {
  const text = normalizeLabText(rawText);
  const findings: LocalLabFinding[] = [];

  /* ---------- خواندن مارکرها: عدد MoM کنار نام هر مارکر ---------- */
  const lines = text.split(/\r?\n/);
  interface FoundMarker { def: MarkerDef; mom: number; hasMom: boolean }
  const found: FoundMarker[] = [];
  const used = new Set<MarkerDef>();
  for (const line of lines) {
    const ll = line.toLowerCase();
    for (const def of [...MARKERS, ...MM_MARKERS]) {
      if (used.has(def)) continue;
      for (const key of def.keys) {
        const idx = ll.indexOf(key.toLowerCase());
        if (idx === -1) continue;
        const window = ll.slice(idx + key.length, idx + key.length + 70);
        const momMatch = /(\d+(?:\.\d{1,2})?)\s*(?:mom|موم)/i.exec(window);
        const numMatch = /(\d+(?:\.\d{1,2})?)/.exec(window.replace(/mom/i, ""));
        if (momMatch) {
          found.push({ def, mom: parseFloat(momMatch[1]), hasMom: true });
          used.add(def);
        } else if (numMatch) {
          const v = parseFloat(numMatch[1]);
          if (Number.isFinite(v)) {
            /* عدد بدون MoM — برای NT میلی‌متر معنا دارد؛ برای بقیه فقط اگر بین ۰٫۱ تا ۱۰ باشد MoM فرض می‌شود */
            if (v >= 0.05 && v <= 10 && def.momLow > 0) {
              found.push({ def, mom: v, hasMom: false });
              used.add(def);
            } else if (def.keys.includes("nt") && v >= 0.5 && v <= 15) {
              found.push({ def, mom: v, hasMom: false });
              used.add(def);
            }
          }
        }
        break;
      }
    }
  }

  for (const f of found) {
    const abnormal = f.mom < f.def.momLow || f.mom > f.def.momHigh;
    findings.push({
      name: f.def.nameFa,
      value: `${fmtNum(f.mom)}${f.hasMom ? " MoM" : ""}`,
      unit: f.hasMom ? "MoM" : "",
      range: f.hasMom ? `${fmtNum(f.def.momLow)} تا ${fmtNum(f.def.momHigh)} MoM` : "—",
      status: abnormal ? "high" : "normal",
      meaning: f.mom > (f.def.momLow + f.def.momHigh) / 2 ? f.def.meaningHigh : f.def.meaningLow,
    });
  }

  /* ---------- ریسک اعلام‌شده روی برگه ---------- */
  const riskResults = extractQualItems(text, RISK_DEFS);
  for (const r of riskResults) {
    findings.push({
      name: r.def.nameFa,
      value: r.valueLabel === "منفی" ? "پایین" : "بالا",
      unit: "",
      range: "—",
      status: r.valueLabel === "منفی" ? "normal" : "high",
      meaning: r.meaning,
    });
  }

  if (findings.length === 0) return unreadableResult(labTypeLabel);

  /* ---------- الگوی ترکیبی مارکرها (الگوریتم اختصاصی موتور غربالگری) ---------- */
  const getMom = (fa: string) => found.find((f) => f.def.nameFa.includes(fa));
  const afp = getMom("AFP");
  const hcg = getMom("hCG");
  const ue3 = getMom("uE3");
  const downPattern = afp && hcg && ue3 && afp.mom < 0.75 && hcg.mom > 1.5 && ue3.mom < 0.75;
  const t18Pattern = afp && hcg && ue3 && afp.mom < 0.6 && hcg.mom < 0.6 && ue3.mom < 0.6;
  const ntHigh = found.find((f) => f.def.keys.includes("nt") && f.mom > 3.0);

  const declaredHigh = findings.some((f) => f.name.startsWith("ریسک") && f.status === "high");
  const declaredLow = findings.some((f) => f.name.startsWith("ریسک") && f.status === "normal");
  const abnormal = findings.filter((f) => f.status !== "normal");

  let overall: string;
  if (declaredHigh || downPattern || t18Pattern || ntHigh) {
    const why = [
      declaredHigh && "خطرِ اعلام‌شده روی برگه «بالا» است",
      downPattern && "الگوی مارکرها (AFP پایین + hCG بالا + uE3 پایین) با الگوی خطر سندروم داون سازگار است",
      t18Pattern && "هر سه مارکر پایین‌اند — الگوی مورد بررسی ترزومی ۱۸",
      ntHigh && "شفافیت پس‌گردن بالاتر از حد معمول است",
    ].filter(Boolean).join("؛ ");
    overall = `برگه با «موتور تخصصی غربالگری جنین» دکتر۲۴۷ خوانده شد: ${why}. نکتهٔ مهم: غربالگری «احتمال» را تخمین می‌زند نه تشخیص قطعی؛ گام بعدی مراجعه به مشاورهٔ ژنتیک و در صورت نیاز انجام تست تشخیصی (NIPT یا آمنیوسنتز) با نظر پزشک است.`;
  } else if (declaredLow || abnormal.length === 0) {
    overall = `برگه با «موتور تخصصی غربالگری جنین» دکتر۲۴۷ خوانده شد: ${declaredLow ? "خطر اعلام‌شده روی برگه «پایین» است" : `هر ${toFa(findings.length)} مارکر خوانده‌شده در محدودهٔ معمول است`} — یعنی احتمال آماری نگران‌کننده نیست. به یاد داشته باشید غربالگری قطعی نیست و نتایج با سونوگرافی‌های بعدی و پزشک پیگیری می‌شود.`;
  } else {
    const names = abnormal.slice(0, 3).map((f) => f.name).join("، ");
    overall = `برگه با «موتور تخصصی غربالگری جنین» دکتر۲۴۷ خوانده شد: ${toFa(abnormal.length)} مارکر خارج از محدودهٔ میانهٔ معمول است (${names}). مارکرها فقط با هم و با سن بارداری/وزن مادر تفسیر می‌شوند — جمع‌بندی نهایی با پزشک و در صورت نیاز مشاورهٔ ژنتیک است.`;
  }

  const advice: string[] = [];
  if (declaredHigh || downPattern || t18Pattern || ntHigh)
    advice.push("برای گام بعدی به مشاورهٔ ژنتیک مراجعه کنید؛ تست‌های تشخیصی فقط با نظر پزشک انجام می‌شوند");
  advice.push("نتایج غربالگری را با سونوگرافی‌های بعدی بارداری و پروندهٔ پزشک خود تطبیق بدهید");
  advice.push(...baseAdvice());

  return {
    documentType: "غربالگری بارداری (مارکرهای جنین)",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency: declaredHigh || downPattern || t18Pattern || ntHigh ? "soon" : "routine",
    urgencyNote:
      declaredHigh || downPattern || t18Pattern || ntHigh
        ? "الگوی خطر بالا دیده شده است — در اولین فرصت با پزشک/مشاورهٔ ژنتیک تماس بگیرید (بدون نگرانی اضافه؛ این تخمین است نه تشخیص)."
        : "فوریت درمانی ندارد — طبق برنامهٔ مراقبت بارداری پیگیری کنید.",
    found: findings.length,
    abnormal: abnormal.length,
  };
}
