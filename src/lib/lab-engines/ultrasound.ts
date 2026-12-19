/* ============================================================
   موتور ۸ — «تفسیر سونوگرافی» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور (ارگان‌محور):
   ۱) متن گزارش سونوگرافی جمله‌به‌جمله خوانده می‌شود
   ۲) هر جمله به «ارگان» مربوط تخصیص می‌یابد (کبد، کیسهٔ صفرا،
      کلیه‌ها، مثانه، تیروئید، پروستات، رحم/تخمدان‌ها، بارداری…)
   ۳) کلیدواژه‌های بالینی هر ارگان تفسیر ساده می‌گیرند:
      کبد → کبد چرب/هپاتومگالی | صفرا → سنگ/پولیپ
      کلیه → سنگ/کیست/هیدرونفروزیس | تیروئید → ندول + درجهٔ TI-RADS
      بارداری → سن جنین/ضربان قلب/موقعیت جفت و…
   ۴) جمع‌بندی ارگان‌به‌ارگان + یادداشت «این خوانش مقدماتی است؛
      تفسیر رسمی با رادیولوژیست و پزشک»
   ============================================================ */

import {
  normalizeLabText,
  baseAdvice,
  unreadableResult,
  type LocalLabFinding,
  type LocalLabParsed,
} from "./core";

/* ---------- قواعد ارگان‌محور — قلب اختصاصی این موتور ---------- */
interface OrganRule {
  organ: string;
  /** کلیدواژه‌هایی که ارگان را در سطر مشخص می‌کنند */
  triggers: RegExp;
  patterns: { re: RegExp; name: string; meaning: string; status: LocalLabFinding["status"] }[];
}

const ORGAN_RULES: OrganRule[] = [
  {
    organ: "کبد",
    triggers: /(liver|hepat|کبد)/i,
    patterns: [
      { re: /(fatty|steatosis|چرب)/i, name: "کبد چرب", meaning: "تجمع چربی در کبد گزارش شده است؛ شایع‌ترین علت آن اضافه‌وزن، دیابت و چربی خون است و با اصلاح سبک زندگی قابل برگشت است.", status: "unknown" },
      { re: /(hepatomegaly|بزرگ\s*شده)/i, name: "بزرگی کبد", meaning: "کبد بزرگ‌تر از اندازهٔ معمول گزارش شده است؛ با پزشک برای یافتن علت پیگیری شود.", status: "high" },
      { re: /(lesion|hemangioma|توده|ضایعه)/i, name: "ضایعهٔ کبدی", meaning: "در گزارش کبد اشاره به ضایعه/توده شده است؛ متن کامل را به پزشک نشان بدهید تا ماهیت آن تعیین شود.", status: "high" },
    ],
  },
  {
    organ: "کیسهٔ صفرا",
    triggers: /(gallbladder|صفرا)/i,
    patterns: [
      { re: /(stone|calculi|سنگ)/i, name: "سنگ کیسهٔ صفرا", meaning: "سنگ در کیسهٔ صفرا دیده شده است؛ اگر درد بعد از غذا/چربی دارید با پزشک بررسی کنید؛ بی‌علامت بودنش فقط پیگیری می‌خواهد.", status: "high" },
      { re: /(polyp|پولیپ)/i, name: "پولیپ صفرا", meaning: "پولیپ کوچک در صفرا گزارش شده است؛ پولیپ‌های زیر ۷ میلی‌متر معمولاً فقط با سونوگرافی دوره‌ای پیگیری می‌شوند.", status: "unknown" },
      { re: /(sludge|لجن)/i, name: "لجن صفرا", meaning: "رسوب نرم (لجن) در صفرا دیده شده است؛ گذرا و با تغذیه مرتبط است؛ در تکرار بررسی می‌شود.", status: "unknown" },
    ],
  },
  {
    organ: "کلیه‌ها",
    triggers: /(kidney|renal|کلیه)/i,
    patterns: [
      { re: /(stone|calculi|سنگ)/i, name: "سنگ کلیه", meaning: "سنگ در کلیه دیده شده است؛ نوشیدن آب کافی مهم‌ترین اقدام اول است؛ اندازه و محل آن در انتخاب درمان با پزشک نقش دارد.", status: "high" },
      { re: /(cyst|کیست)/i, name: "کیست کلیه", meaning: "کیست کلیه گزارش شده است؛ کیست‌های سادهٔ منفرد در بزرگسالان شایع و خوش‌خیم‌اند و معمولاً فقط پیگیری می‌خواهند.", status: "unknown" },
      { re: /(hydronephro|اتساع|واژگن)/i, name: "اتساع لگنچهٔ کلیه", meaning: "اتساع سیستم جمعه‌کنندهٔ کلیه گزارش شده است؛ می‌تواند با سنگ یا انسداد مرتبط باشد — تفسیر با پزشک.", status: "high" },
    ],
  },
  {
    organ: "تیروئید",
    triggers: /(thyroid|تیروئید)/i,
    patterns: [
      { re: /(nodule|ندول)/i, name: "ندول تیروئید", meaning: "ندول (گره) در تیروئید گزارش شده است؛ اکثر ندول‌ها خوش‌خیم‌اند؛ میزان نگرانی بر اساس TI-RADS مشخص می‌شود.", status: "unknown" },
      { re: /tirads?\s*[:\-]?\s*([1-5])/i, name: "درجهٔ TI-RADS ندول تیروئید", meaning: "درجهٔ TI-RADS گزارش را تعیین می‌کند: ۱-۲ پیگیری معمول، ۳ سونوگرافی مجدد، ۴ و ۵ مشاوره برای نمونه‌برداری — متن کامل را به پزشک نشان بدهید.", status: "high" },
      { re: /(goiter|بزرگ)/i, name: "بزرگی تیروئید", meaning: "حجم تیروئید بیشتر از معمول گزارش شده است؛ آزمایش TSH همراه آن تفسیر را کامل می‌کند.", status: "unknown" },
    ],
  },
  {
    organ: "رحم و تخمدان‌ها",
    triggers: /(uterus|ovar|endometr|رحم|تخمدان)/i,
    patterns: [
      { re: /(fibroid|myoma|mioma|فیبرو|میوم)/i, name: "فیبروم رحمی", meaning: "فیبروم (تودهٔ خوش‌خیم عضلانی رحم) گزارش شده است؛ اندازه و محل آن تعیین‌کنندهٔ نیاز به درمان است.", status: "unknown" },
      { re: /(cyst|کیست)/i, name: "کیست تخمدان", meaning: "کیست تخمدان گزارش شده است؛ کیست‌های ساده و کوچک معمولاً گذرایی‌اند و در سیکل بعدی حل می‌شوند.", status: "unknown" },
      { re: /(endometri|ضخامت)/i, name: "آندومتر (لایهٔ داخلی رحم)", meaning: "در گزارش به ضخامت/وضعیت لایهٔ داخلی رحم اشاره شده است؛ تفسیر آن به فاز سیکل قاعدگی شما بستگی دارد.", status: "unknown" },
    ],
  },
  {
    organ: "پروستات",
    triggers: /(prostate|پروستات)/i,
    patterns: [
      { re: /(enlarg|hypertroph|بزرگ)/i, name: "بزرگی پروستات", meaning: "بزرگی پروستات گزارش شده است؛ در مردان بالای ۵۰ سال شایع است؛ با علائم ادراری و PSA تفسیر می‌شود.", status: "unknown" },
      { re: /(nodule|lesion|توده|ضایعه)/i, name: "ضایعهٔ پروستات", meaning: "در گزارش پروستات اشاره به ضایعه شده است؛ پیگیری با اورولوژیست و در صورت نیاز MRI لازم است.", status: "high" },
    ],
  },
  {
    organ: "بارداری",
    triggers: /(fetal|gestational|جنین|باردار)/i,
    patterns: [
      { re: /(cardiac activity|heartbeat|ضربان\s*قلب)/i, name: "ضربان قلب جنین", meaning: "ضربان قلب جنین دیده شده است — نشانهٔ مهم سلامت بارداری در این مرحله.", status: "normal" },
      { re: /(growth|age|سن\s*جنین|وزن\s*جنین)/i, name: "رشد جنین", meaning: "سن/رشد جنین در گزارش تخمین زده شده است؛ تطابق آن با هفتهٔ بارداری را پزشک بررسی می‌کند.", status: "normal" },
      { re: /(placenta|جفت)/i, name: "موقعیت جفت", meaning: "در گزارش به وضعیت جفت اشاره شده است؛ اگر «پایین» گزارش شده، در سونوگرافی‌های بعدی معمولاً بالا می‌رود — با پزشک پیگیری کنید.", status: "unknown" },
      { re: /(fluid|amniotic|مِی\s*منی)/i, name: "مایع آمنیوتیک", meaning: "در گزارش به مقدار مایع آمنیوتیک اشاره شده است؛ کم یا زیاد بودن آن با پزشک بررسی می‌شود.", status: "unknown" },
    ],
  },
];

export function analyzeUltrasound(rawText: string, labTypeLabel: string): LocalLabParsed {
  const text = normalizeLabText(rawText);
  const findings: LocalLabFinding[] = [];
  const seen = new Set<string>();

  /* خواندن جمله‌به‌جمله — هر جمله فقط یک بار برای هر الگوی ارگان تفسیر می‌شود */
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 8);
  for (const line of lines) {
    for (const rule of ORGAN_RULES) {
      if (!rule.triggers.test(line)) continue;
      for (const p of rule.patterns) {
        const sig = rule.organ + ":" + p.name;
        if (seen.has(sig)) continue;
        if (p.re.test(line)) {
          seen.add(sig);
          findings.push({
            name: `${rule.organ} — ${p.name}`,
            value: "در گزارش ذکر شده",
            unit: "",
            range: "—",
            status: p.status,
            meaning: p.meaning,
          });
        }
      }
    }
  }

  /* متن «Impression / نتیجه» رادیولوژیست */
  const impression = /(?:impression|conclusion|نتیجه|نظر|جمع‌بندی)\s*[:\-]([\s\S]{0,320})/i.exec(text);
  if (impression && impression[1]) {
    const first = impression[1].trim().split(/\r?\n/)[0] ?? "";
    if (first.length > 10) {
      findings.push({
        name: "نتیجهٔ رسمی رادیولوژیست",
        value: first.slice(0, 90),
        unit: "",
        range: "—",
        status: "unknown",
        meaning: "این بخش، جمع‌بندی رسمی رادیولوژیست است و در ویزیت با پزشک تفسیر می‌شود.",
      });
    }
  }

  if (findings.length < 1) return unreadableResult(labTypeLabel);

  const abnormal = findings.filter((f) => f.status === "high");
  const positives = findings.filter((f) => f.status === "unknown");
  const normals = findings.filter((f) => f.status === "normal");

  let overall: string;
  if (abnormal.length === 0 && positives.length === 0 && normals.length > 0) {
    overall = `گزارش با «موتور تخصصی سونوگرافی» دکتر۲۴۷ خوانده شد: بخش‌های شناسایی‌شده (مثل ${normals.map((f) => f.name.replace("بارداری — ", "")).slice(0, 2).join(" و ")}) نشان‌های مطلوب دارند. تفسیر کامل گزارش با رادیولوژیست و پزشک معالج شماست.`;
  } else if (findings.length > 0) {
    const heads = [...abnormal, ...positives].slice(0, 3).map((f) => f.name).join("، ");
    overall = `گزارش با «موتور تخصصی سونوگرافی» دکتر۲۴۷ خوانده شد و ${toFaChars(findings.length)} یافتهٔ کلیدی استخراج شد (${heads}). این خوانش مقدماتی و به زبان ساده است؛ تفسیر رسمی با رادیولوژیست است و متن کامل گزارش را در ویزیت به پزشک نشان بدهید.`;
  } else {
    return unreadableResult(labTypeLabel);
  }

  const advice: string[] = [];
  if (seen.has("کلیه‌ها:سنگ کلیه")) advice.push("روزانه حدود ۸ لیوان آب بنوشید و اگر درد پهلو/تب داری سریع به پزشک مراجعه کن");
  if (abnormal.some((f) => f.name.includes("سنگ کیسهٔ صفرا"))) advice.push("از غذاهای خیلی چرب و سرخ‌کردنی تا ویزیت پزشک پرهیز کن");
  advice.push(...baseAdvice());

  return {
    documentType: "گزارش سونوگرافی",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency: abnormal.length > 0 ? "soon" : "routine",
    urgencyNote:
      abnormal.length > 0
        ? "یافته‌هایی گزارش شده که در چند روز آینده با پزشک پیگیری می‌شود (بدون نگرانی اضافه — خیلی از این یافته‌ها خوش‌خیم‌اند)."
        : "فوریت درمانی ندارد — طبق نظر پزشک پیگیری کنید.",
    found: findings.length,
    abnormal: abnormal.length,
  };
}

function toFaChars(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
