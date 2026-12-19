import { normalizeFa } from "@/lib/rag/retriever";

/* ============================================================
   طبقه‌بند سؤال دستیار پذیرش — منبع واحد برای سرور و کلاینت
   ------------------------------------------------------------
   هدف: پاسخ‌های سریع همیشه «دقیقاً جواب همان سؤال آخر» باشند.
   ۱) نوع سؤال از متن پاسخ دستیار تشخیص داده می‌شود (کل متن، نه فقط جمله آخر)
   ۲) پیشنهادهای مدل فقط وقتی پذیرفته می‌شوند که با نوع سؤال هم‌خوان باشند
   ۳) در غیر این صورت، بانک پیشنهادهای امن همان نوع نمایش داده می‌شود
   ۴) سؤال شدت عددی → فقط نوار لغزنده؛ پایان شرح‌حال → هیچ پیشنهادی
   ============================================================ */

export type QuestionKind =
  | "severity"
  | "fever"
  | "duration"
  | "frequency"
  | "location"
  | "quality"
  | "color"
  | "accompanying"
  | "aggravating"
  | "meds"
  | "history"
  | "yesno"
  | "generic";

export interface ReplyQuestion {
  kind: QuestionKind;
  /** شرح‌حال کامل شده است؟ (پیام پایانی دستیار) */
  finished: boolean;
}

/* ---------- استخراج بخش سؤال ----------
   از آخرین جمله‌ای که «؟» دارد تا پایان پیام؛ چون توضیحِ بعد از سؤال
   (مثلاً «از ۰ تا ۱۰ یک عدد بگو») بخشی از همان سؤال است.
   نسخه پهن‌تر، جمله قبل از سؤال را هم می‌گیرد تا وقتی جمله آخر فقط
   «مثلاً تب، تهوع؟» است، سؤال اصلی (علامت دیگری داری؟) هم دیده شود. */
export function questionPart(reply: string, wider = false): string {
  const text = (reply || "").trim();
  if (!text) return "";
  const sentences = text
    .split(/(?<=[.!؛\n؟?])/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = sentences.length - 1; i >= 0; i--) {
    if (sentences[i].includes("؟") || sentences[i].includes("?")) {
      return sentences.slice(wider ? Math.max(0, i - 1) : i).join(" ");
    }
  }
  return sentences.slice(-2).join(" ") || text;
}

/* پیام پایانی شرح‌حال — بیمار باید دکمه «دریافت کد ویزیت» را بزند */
const FINISHED_RE = /کامل\s*(شده|شد)|دریافت\s*کد\s*ویزیت|کد\s*یکتا|پرونده\s*آماده/;

/* الگوهای هر نوع سؤال — روی «بخش سؤال» اعمال می‌شوند؛ ترتیب از خاص به عمومی */
const KIND_PATTERNS: { kind: QuestionKind; re: RegExp }[] = [
  {
    kind: "severity",
    re: /نوار|لغزنده|اسلایدر|slider|از\s*۰\s*تا\s*۱۰|از\s*0\s*تا\s*10|از\s*۱\s*تا\s*۱۰|از\s*1\s*تا\s*10|۱\s*تا\s*۱۰|1\s*تا\s*10|۰\s*تا\s*۱۰|0\s*تا\s*10|چند\s*از\s*۱۰|چند\s*از\s*10|از\s*۱۰|از\s*10|از\s*ده|مقیاس|با\s*عدد|عددی\s*بین|درصد/,
  },
  { kind: "fever", re: /تب[^؟?]{0,18}(داری|دارید|دارم|داره|است|چقدر|چند|بالا)|دما[^؟?]{0,12}(چقدر|چند|بدن)|چند\s*درجه|درجه\s*(چقدر|چند)/ },
  {
    kind: "duration",
    re: /چه\s*زمانی|از\s*کی|از\s*کِی|کی\s*شروع|کِی\s*شروع|شروع\s*(شده|شد)|آغاز|چقدر\s*پیش|چند\s*وقت|از\s*چه\s*وقت|چند\s*(روز|هفته|ماه|سال)|اولین\s*بار|تقویم|مدت\s*(زمان)?|از\s*چه\s*سنی/,
  },
  {
    kind: "frequency",
    re: /مداوم|قطع|میاد\s*و\s*میره|می\s*آید\s*و\s*می\s*رود|گاهی|دائم|همیشه|چند\s*بار|هر\s*روز|روزانه|الگو|بیشتر\s*(شب|روز|صبح)/,
  },
  {
    kind: "location",
    re: /کجا|کدام\s*(قسمت|ناحیه|بخش|سمت)|کدوم\s*(قسمت|ناحیه|بخش)|سمت\s*(راست|چپ)|نقطه\s*(دقیق)?|محل\s*(دقیق)?/,
  },
  {
    kind: "quality",
    re: /ضربان|حس\s*فشار|سوزش|سوزشی|مثل\s*چیزی|چه\s*حالتی|چه\s*حسی|چنگ|گیر\s*کننده|تیز|گرفتگی|چه\s*طوری|چگونه\s*(احساس|درد)|کشیدگی\s*(درد)?/,
  },
  { kind: "color", re: /رنگ|زرد|سبز|قهوه|شفاف|کف|بوی|بو\s*(می)/ },
  {
    kind: "accompanying",
    re: /علامت\s*دیگ|علائم\s*دیگر|علائم\s*همراه|چیز\s*دیگ|همراه\s*(این|همین)|تهوع|استفراغ|سرگیجه|لرز|بی‌حالی|بی\s*حالی|تعریق|خستگی/,
  },
  {
    kind: "aggravating",
    re: /بدتر|تشدید|بهتر\s*می|کاهش\s*می|آرام\s*(تر)?\s*می|فرقی|چه\s*کاری|چه\s*چیزی|چه\s*عاملی|با\s*(حرکت|استراحت|غذا|راه)/,
  },
  { kind: "meds", re: /دارو|قرص|کپسول|حساسیت|مصرف|انسولین|اسپری|آمپول|شفاف‌کننده|مسکن/ },
  {
    kind: "history",
    re: /سابقه|زمینه|بیماری\s*خاص|جراحی|دیابت|فشار\s*خون|قلبی|آسم|بستری|والدین|خانواده/,
  },
  { kind: "yesno", re: /آیا|(دار(ی|ید|م)|هست(ی|ید)?)\s*[؟?]/ },
];

/* ---------- بانک پیشنهادهای امن هر نوع — جواب مستقیم همان سؤال ---------- */
export const SUGGESTION_BANK: Record<QuestionKind, string[]> = {
  severity: [],
  fever: ["تب ندارم", "تب خفیف دارم", "تب بالای ۳۸ درجه"],
  duration: ["از امروز", "از دیروز", "چند روز پیش", "بیش از یک هفته"],
  frequency: ["مداوم است", "می‌آید و می‌رود", "گاهی اوقات", "بیشتر شب‌ها"],
  location: ["سمت راست", "سمت چپ", "وسط", "جابه‌جا می‌شود"],
  quality: ["ضربانی است", "حس فشار", "سوزشی است", "تیز و برنده"],
  color: ["زرد روشن", "سبز و غلیظ", "شفاف", "قهوه‌ای"],
  accompanying: ["تب هم دارم", "تهوع دارم", "سرگیجه دارم", "فقط همین است"],
  aggravating: ["با حرکت بدتر می‌شود", "با استراحت بهتر می‌شود", "فرقی نمی‌کند"],
  meds: ["دارویی مصرف نمی‌کنم", "استامینوفن خورده‌ام", "داروی فشار خون دارم"],
  history: ["سابقه ندارم", "فشار خون دارم", "دیابت دارم", "حساسیت دارم"],
  yesno: ["بله", "خیر", "گاهی اوقات"],
  generic: [],
};

/* اعتبارسنج پیشنهادهای مدل برای هر نوع — حداقل یکی باید با نوع هم‌خوان باشد */
const KIND_VALIDATOR: Record<QuestionKind, RegExp> = {
  severity: /^$/,
  fever: /تب|دما|درجه/,
  duration: /روز|هفته|ماه|سال|امروز|دیروز|ساعت|پیش|صبح|شب/,
  frequency: /مداوم|گاهی|میاد|می‌آید|قطع|دائم|همیشه|شب|روز/,
  location: /راست|چپ|وسط|جابه|بالا|پایین|پشت|جلو|جا/,
  quality: /ضربان|فشار|سوزش|سوزشی|تیز|گرفتگی|خفیف|کننده/,
  color: /زرد|سبز|شفاف|قهوه|سفید|کف/,
  accompanying: /دارم|فقط|هم/,
  aggravating: /بدتر|بهتر|تشدید|آرام|فرق/,
  meds: /دارو|قرص|کپسول|حساسیت|مصرف|انسولین/,
  history: /سابقه|دیابت|فشار|قلب|آسم|حساسیت|ندارم/,
  yesno: /بله|خیر|گاهی/,
  generic: /^$/,
};

/** نوع سؤال آخرِ دستیار + وضعیت پایان شرح‌حال
 *  اول فقط روی «جمله سؤال» چک می‌شود؛ اگر هیچ الگویی نگرفت، یک جمله
 *  قبل از سؤال هم وارد ملاک می‌شود (مثلاً «علامت دیگری داری؟ مثلاً تب، تهوع؟»). */
export function classifyReply(reply: string): ReplyQuestion {
  const norm = normalizeFa(reply || "");
  if (!norm) return { kind: "generic", finished: false };
  if (FINISHED_RE.test(norm)) return { kind: "generic", finished: true };
  const part = normalizeFa(questionPart(reply));
  for (const { kind, re } of KIND_PATTERNS) {
    if (re.test(part)) return { kind, finished: false };
  }
  const wider = normalizeFa(questionPart(reply, true));
  for (const { kind, re } of KIND_PATTERNS) {
    if (re.test(wider)) return { kind, finished: false };
  }
  return { kind: "generic", finished: false };
}

/**
 * نتیجه نهایی پیشنهادهای یک پاسخ دستیار — نقطه اتصال سرور و کلاینت:
 * - پایان شرح‌حال یا سؤال شدت یا سؤال نامشخص → هیچ چیزی پیشنهاد نمی‌شود
 * - پیشنهادهای مدل فقط اگر با نوع سؤال هم‌خوان باشند
 * - در غیر این صورت بانک امن همان نوع
 */
export function resolveSuggestions(
  reply: string,
  serverSuggestions: string[]
): { suggestions: string[]; kind: QuestionKind; finished: boolean } {
  const { kind, finished } = classifyReply(reply);
  if (finished || kind === "severity" || kind === "generic") {
    return { suggestions: [], kind, finished };
  }
  const clean = (Array.isArray(serverSuggestions) ? serverSuggestions : [])
    .filter((s) => typeof s === "string" && s.trim())
    .slice(0, 4);
  const validator = KIND_VALIDATOR[kind];
  if (clean.length > 0 && clean.some((s) => validator.test(normalizeFa(s)))) {
    return { suggestions: clean, kind, finished };
  }
  return { suggestions: SUGGESTION_BANK[kind], kind, finished };
}
