/* ============================================================
   موتور ۶ — «تفسیر ماموگرافی» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور (طبقه‌بندی BI-RADS):
   ۱) یافتن درجهٔ BI-RADS (۰ تا ۶) در متن گزارش — با قالب‌های
      رایج: «BI-RADS: 2» ، «BIRADS 3» ، «بیرادز ۲» ، «Category 4a»
   ۲) تفسیر اختصاصی هر درجه بر اساس پروتکل ACR:
      ۰ → لازم است تصویر بیشتر/مقایسه با قبلی
      ۱ → منفی | ۲ → تغییرات خوش‌خیم | ۳ → احتمال خوش‌خیم،
      پیگیری ۶ ماهه | ۴ → مشارتک تشخیصی | ۵ → شدیداً مشکوک |
      ۶ → سرطان تأییدشده (گزارش کنترل)
   ۳) خواندن جزئیات گزارش: تراکم پستان (A–D)، توده، کلسفیکاسیون،
      لنفاکس زیر بغل — و توضیح سادهٔ هر یک
   ============================================================ */

import {
  normalizeLabText,
  baseAdvice,
  unreadableResult,
  toFa,
  type LocalLabFinding,
  type LocalLabParsed,
} from "./core";

/* ---------- تفسیر هر درجهٔ BI-RADS بر اساس پروتکل ACR ---------- */
const BIRADS_MEANINGS: Record<number, { title: string; meaning: string; advice: string; status: "normal" | "high" | "unknown" }> = {
  0: {
    title: "BI-RADS صفر — گزارش ناکامل",
    meaning: "تصویر به‌تنهایی کافی نبوده و به عکس بیشتر (تراکم‌سنجی) یا مقایسه با ماموگرافی قبلی نیاز دارد؛ گزارش «بدون نتیجه» است نه «غیرطبیعی».",
    advice: "برای تکمیل بررسی با مرکز تصویربرداری تماس بگیرید و اگر ماموگرافی قبلی دارید به پزشک نشان بدهید",
    status: "unknown",
  },
  1: {
    title: "BI-RADS ۱ — منفی",
    meaning: "هیچ تغییر قابل ذکری دیده نشده است؛ پستان‌ها قرینه و طبیعی گزارش شده‌اند.",
    advice: "طبق برنامهٔ غربالگری معمول ادامه بدهید (معمولاً هر سال یا طبق نظر پزشک)",
    status: "normal",
  },
  2: {
    title: "BI-RADS ۲ — تغییرات خوش‌خیم",
    meaning: "یافته‌ها خوش‌خیم قطعی‌اند (مثل کیست ساده، کلسفیکاسیون نوع خوش‌خیم، غدهٔ لنفاوی داخل پستانی)؛ نیازی به بررسی اضافه نیست.",
    advice: "فقط پیگیری معمول سالانه کافی است؛ نگرانی خاصی ندارد",
    status: "normal",
  },
  3: {
    title: "BI-RADS ۳ — احتمال زیاد خوش‌خیم",
    meaning: "یافته با احتمال بیش از ۹۸٪ خوش‌خیم است؛ پروتکل استاندارد، پیگیری تصویری در ۶ ماه است.",
    advice: "ماموگرافی یا سونوگرافی پیگیری در ۶ ماه را حتماً انجام بدهید؛ اگر سابقهٔ خانوادگی سرطان پستان دارید به پزشک بگویید",
    status: "unknown",
  },
  4: {
    title: "BI-RADS ۴ — مشکوک تشخیصی",
    meaning: "یافته بین خوش‌خیم و بدخیم مرزی است و برای تشخیص قطعی به نمونه‌برداری (بیوپسی) نیاز دارد؛ بیشتر موارد BI-RADS ۴ در نهایت خوش‌خیم گزارش می‌شوند.",
    advice: "برای تصمیم دربارهٔ بیوپسی و انتخاب نوع آن، به جراح پستان یا radiologist معرفی‌کننده مراجعه کنید",
    status: "high",
  },
  5: {
    title: "BI-RADS ۵ — شدیداً مشکوک به بدخیمی",
    meaning: "یافته ظاهر بسیار مشکوکی دارد و احتمال بدخیمی بالاست؛ نیاز به بررسی سریع و درمان‌محور دارد.",
    advice: "در اولین فرصت به جراح پستان مراجعه کنید؛ تأخیر نکنید اما بی‌شتاب و با پزشک گام‌به‌گام پیش بروید",
    status: "high",
  },
  6: {
    title: "BI-RADS ۶ — سرطان تأییدشده (گزارش کنترل)",
    meaning: "این گزارش برای پیگیری/ارزیابی پاسخ پیش از یا در جریان درمان شناخته‌شده است.",
    advice: "پروندهٔ درمان را با پزشک معالج پیگیری کنید",
    status: "high",
  },
};

/* ---------- جزئیات رایج گزارش ---------- */
const DETAIL_PATTERNS: { re: RegExp; name: string; meaning: string; status: LocalLabFinding["status"] }[] = [
  {
    re: /(dense|density\s*[a-d]|تراکم\s*(بالا|پرتراکم))/i,
    name: "تراکم پستان",
    meaning: "پستان تراکم بالا دارد؛ بافت متراکم عکس را کمی سخت‌تر خوانا می‌کند و در برخی مراکز سونوگرافی مکمل توصیه می‌شود.",
    status: "unknown",
  },
  {
    re: /(mass|توده)/i,
    name: "توده",
    meaning: "در گزارش «توده» ذکر شده است؛ شکل، مرز و اندازهٔ آن در متن گزارش میزان نگرانی را تعیین می‌کند — متن کامل را به پزشک نشان بدهید.",
    status: "high",
  },
  {
    re: /(calcif|کلسف|کلسیف)/i,
    name: "کلسفیکاسیون (رسوب کلسیم)",
    meaning: "رسوب کلسیم دیده شده است؛ خیلی از انواع آن خوش‌خیم است؛ نوع و الگوی آن در تفسیر BI-RADS لحاظ شده است.",
    status: "unknown",
  },
  {
    re: /(lymph|لنفا)/i,
    name: "غدد لنفاوی",
    meaning: "در گزارش اشاره به غدهٔ لنفاوی شده است؛ اگر «بدون بزرگ‌شدگی» باشد طبیعی است — عبارت دقیق را با پزشک بررسی کنید.",
    status: "unknown",
  },
  {
    re: /(cyst|کیست)/i,
    name: "کیست",
    meaning: "کیست ذکر شده است؛ کیست سادهٔ خوش‌خیم شایع است و معمولاً فقط پیگیری می‌خواهد.",
    status: "unknown",
  },
];

export function analyzeMammography(rawText: string, labTypeLabel: string): LocalLabParsed {
  const text = normalizeLabText(rawText);
  const findings: LocalLabFinding[] = [];

  /* ---------- ۱) یافتن درجهٔ BI-RADS ---------- */
  let birads: number | null = null;
  const patterns: RegExp[] = [
    /bi[-\s]?rads?\s*[:\-]?\s*(category|cat\.?)?\s*([0-6])\s*(a|b|c)?/i,
    /category\s*([0-6])\s*(a|b|c)?/i,
    /بیرادز?\s*[:\-]?\s*([۰-۶0-6])/,
  ];
  for (const p of patterns) {
    const m = p.exec(text);
    if (m) {
      const digitStr = m[2] ?? m[1];
      const n = Number.parseInt(digitStr.replace(/[۰-۶]/g, (d) => String("۰۱۲۳۴۵۶".indexOf(d))), 10);
      if (Number.isFinite(n) && n >= 0 && n <= 6) {
        birads = n;
        break;
      }
    }
  }

  if (birads === null) {
    /* اگر درجه صریح نیست ولی کلیدواژه‌های تفسیری هست، با ۲ آیتم جزئی ادامه بده */
  }

  if (birads !== null) {
    const info = BIRADS_MEANINGS[birads];
    findings.push({
      name: "طبقه‌بندی BI-RADS",
      value: `درجهٔ ${toFa(birads)}`,
      unit: "",
      range: "۰ تا ۶",
      status: info.status,
      meaning: `${info.title}: ${info.meaning}`,
    });
  }

  /* ---------- ۲) جزئیات گزارش ---------- */
  let detailCount = 0;
  for (const d of DETAIL_PATTERNS) {
    if (detailCount >= 4) break;
    if (d.re.test(text)) {
      detailCount++;
      findings.push({
        name: d.name,
        value: "در گزارش ذکر شده",
        unit: "",
        range: "—",
        status: d.status,
        meaning: d.meaning,
      });
    }
  }

  /* ---------- ۳) یافته‌های آزاد گزارش (جملات یافته‌ها) ---------- */
  const impression = /(?:impression|نتیجه|نظر|جمع‌بندی)\s*[:\-]([\s\S]{0,320})/i.exec(text);
  if (impression && impression[1] && findings.length < 2) {
    const line = impression[1].trim().split(/\r?\n/)[0] ?? "";
    if (line.length > 10) {
      findings.push({
        name: "متن نتیجهٔ رادیولوژیست",
        value: line.slice(0, 90),
        unit: "",
        range: "—",
        status: "unknown",
        meaning: "این بخش، نتیجهٔ رسمی رادیولوژیست است؛ تفسیر کامل آن در ویزیت پزشک انجام می‌شود.",
      });
    }
  }

  if (findings.length === 0) return unreadableResult(labTypeLabel);

  const info = birads !== null ? BIRADS_MEANINGS[birads] : null;
  const abnormal = findings.filter((f) => f.status === "high");

  const overall = info
    ? `گزارش با «موتور تخصصی ماموگرافی» دکتر۲۴۷ خوانده شد: درجهٔ BI-RADS ${toFa(birads!)} شناسایی شد — ${info.meaning} تفسیر نهایی با پزشک/رادیولوژیست است.`
    : `گزارش با «موتور تخصصی ماموگرافی» دکتر۲۴۷ خوانده شد: درجهٔ BI-RADS در متن صریح نبود؛ اما ${toFa(findings.length)} بخش کلیدی گزارش استخراج و به زبان ساده توضیح داده شد. برای تفسیر قطعی، متن کامل را در ویزیت به پزشک نشان بدهید.`;

  const advice: string[] = [];
  if (info?.advice) advice.push(info.advice);
  if (birads !== null && birads >= 4)
    advice.push("همراه گزارش، عکس‌های قبلی ماموگرافی را هم ببرید؛ مقایسه دو دوره در تشخیص بسیار کمک‌کننده است");
  advice.push(...baseAdvice());

  return {
    documentType: "گزارش ماموگرافی",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency: abnormal.length > 0 ? "soon" : birads !== null && birads >= 4 ? "soon" : "routine",
    urgencyNote:
      birads !== null && birads >= 4
        ? "این درجه نیازمند گام بعدی مشخص است — در چند روز آینده با پزشک پیگیری کنید."
        : "فوریت درمانی ندارد — طبق پروتکل پیگیری کنید.",
    found: findings.length,
    abnormal: abnormal.length,
  };
}
