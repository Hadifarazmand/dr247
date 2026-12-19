/* ============================================================
   هستهٔ مشترک موتورهای تحلیل آزمایش — دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   مورد ۵ کاربر: برای هر نوع تفسیر آزمایش یک «موتور تخصصی جداگانه»
   وجود دارد (src/lib/lab-engines/*.ts) و هر موتور الگوریتم و
   جدول مرجع مخصوص خودش را دارد. این فایل فقط ابزارهای مشترک
   خواندن متن برگه (OCR/PDF/متن) را در اختیار همهٔ موتورها می‌گذارد:

     • نرمال‌سازی متن (ارقام فارسی/عربی → لاتین، اصلاح نویز OCR)
     • یافتن اولین عدد واقعی بعد از نام هر آزمایش
     • خواندن محدودهٔ مرجع چاپ‌شده روی برگه
     • قالب‌بندی اعداد فارسی

   خروجی همهٔ موتورها دقیقاً همان ساختار استاندارد است تا رابط
   کاربری و تست‌ها بدون تغییر کار کنند.
   ============================================================ */

export type LabStatus = "normal" | "low" | "high" | "unknown";

export interface LocalLabFinding {
  name: string;
  value: string;
  unit: string;
  range: string;
  status: LabStatus;
  meaning: string;
}

export interface LocalLabParsed {
  documentType: string;
  readable: boolean;
  overall: string;
  findings: LocalLabFinding[];
  advice: string[];
  urgency: "routine" | "soon" | "urgent";
  urgencyNote: string;
  /** چند آیتم پیدا شد (برای سنجش اعتماد خوانش) */
  found: number;
  abnormal: number;
}

/** تعریف یک آزمایش کمّی در جدول مرجع هر موتور */
export interface LabTestDef {
  /* نام‌های انگلیسی/فارسی که روی برگه می‌آید (با مرز کلمه جستجو می‌شود) */
  keys: string[];
  nameFa: string;
  unit: string;
  low: number;
  high: number;
  /** تعداد رقم اعشار معمول مقدار — برای ترمیم نقطهٔ اعشار حذف‌شده در OCR */
  decimals: number;
  meaningHigh?: string;
  meaningLow?: string;
  adviceHigh?: string;
  adviceLow?: string;
  criticalHigh?: number;
  criticalLow?: number;
  /** دسته‌بندی داخلی موتور (مثل cbc / lipid / liver) */
  category?: string;
}

/** تعریف یک آیتم کیفی (منفی/ردی/مثبت) */
export interface QualTestDef {
  keys: string[];
  nameFa: string;
  meaningPositive: string;
  meaningNegative?: string;
  advice?: string;
  /** فقط وقتی خط، مربوط به همین آزمایش باشد (مثلاً «خون» فقط در ادرار) */
  contextOnly?: RegExp;
}

export interface ParsedItem {
  def: LabTestDef;
  value: number;
  rangeLow: number;
  rangeHigh: number;
  rangeSource: "report" | "builtin";
  status: LabStatus;
  severity: "mild" | "moderate" | "severe";
  ratio: number;
}

export interface QualResult {
  def: QualTestDef;
  valueLabel: string;
  status: LabStatus;
  meaning: string;
}

/* ---------- عبارت‌های کیفی ---------- */
export const QUAL_NORMAL = /(neg|منفی|absent)/i;
export const QUAL_TRACE = /(trace|ردی)/i;
export const QUAL_POSITIVE = /(\+\+|\+|\d\s*\+|positive|مثبت)/i;

export const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
export const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** نرمال‌سازی متن OCR: ارقام فارسی→لاتین، ٫→.، حذف نویز اتصال */
export function normalizeLabText(raw: string): string {
  let t = raw ?? "";
  t = t.replace(/[\u200c\u200f\u200e]/g, " ");
  for (let i = 0; i < 10; i++) {
    t = t.split(FA_DIGITS[i]).join(String(i)).split(AR_DIGITS[i]).join(String(i));
  }
  t = t.split("٫").join(".").split("،").join(",");
  /* در عکس‌های کج، N از بین می‌رود و فقط «egative» می‌ماند */
  t = t.replace(/egative/gi, "negative");
  return t;
}

/** ترمیم اعشار حذف‌شده در OCR: مثل «Cr 11» که در واقع ۱٫۱ است یا «HGB 96» که ۹٫۶ است
    شرط ایمنی: فقط وقتی مقدار برای این آزمایش «غیرقابل‌باور بزرگ» باشد (بیش از ۱٫۸ برابر
    سقف مرجع) و حاصل تقسیم، داخل بازهٔ قابل‌باور [۸۰٪ کف مرجع … ۱۳۵٪ سقف مرجع] بیفتد.
    به‌این ترتیب کم‌خونی واقعی (۹٫۶) و عفونت واقعی (۱۲٫۵) ترمیم می‌شوند ولی قند واقعاً
    بالا (۳۵۰) یا عفونت شدید (۲۵) هرگز دست‌نخورده و «بحرانی» گزارش می‌شوند. */
export function restoreValue(value: number, def: LabTestDef, hadDecimal: boolean): number {
  if (hadDecimal || def.decimals === 0) return value;
  if (value <= def.high * 1.8) return value; /* مقدار هنوز قابل‌باور است — دست نمی‌زنیم */
  const r = (x: number) => Math.round(x * 10) / 10;
  /* تحمل ۰٫۰۵ برای خطای ممیز شناور (مثل 0.8×12 = 9.600000000000001 که با 9.6 مقایسه می‌شود) */
  const tol = 0.05;
  const by10 = value / 10;
  if (by10 >= def.low * 0.8 - tol && by10 <= def.high * 1.35 + tol) return r(by10);
  const by100 = value / 100;
  if (by100 >= def.low * 0.8 - tol && by100 <= def.high * 1.35 + tol) return r(by100);
  return value;
}

export function fmtNum(v: number): string {
  if (Number.isInteger(v)) return String(v);
  let s = v.toFixed(2);
  if (s.endsWith("0")) s = s.slice(0, -1);
  return s;
}

export function fmtRangeText(low: number, high: number): string {
  return `${fmtNum(low)} تا ${fmtNum(high)}`;
}

export function toFa(n: number): string {
  return String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

/** محدودهٔ خوانده‌شده از برگه فقط وقتی استفاده می‌شود که «منطقی» باشد */
export function saneRange(low: number, high: number, def: LabTestDef): boolean {
  if (!(high > low)) return false;
  const okLow = low >= Math.max(0, def.low * 0.25) && low <= Math.max(2, def.low * 2.2);
  const okHigh = high >= def.high * 0.3 && high <= def.high * 2.2;
  return okLow && okHigh;
}

export function classifyValue(
  def: LabTestDef,
  value: number,
  rLow: number,
  rHigh: number
): { status: LabStatus; severity: ParsedItem["severity"]; ratio: number } {
  let status: LabStatus = "normal";
  if (value < rLow) status = "low";
  else if (value > rHigh) status = "high";
  if (status === "normal") return { status, severity: "mild", ratio: 0 };
  const excess = status === "high" ? value - rHigh : rLow - value;
  const width = Math.max(0.001, rHigh - rLow);
  const ratio = excess / width;
  const severity: ParsedItem["severity"] = ratio <= 0.4 ? "mild" : ratio <= 1.2 ? "moderate" : "severe";
  if (def.criticalHigh !== undefined && value >= def.criticalHigh) return { status, severity: "severe", ratio };
  if (def.criticalLow !== undefined && value <= def.criticalLow) return { status, severity: "severe", ratio };
  return { status, severity, ratio };
}

/** اولین عدد واقعی بعد از نام آزمایش — اعداد داخل پرانتز مثل «(A1c)» نادیده گرفته می‌شوند */
export function firstNumberAfter(text: string, from: number, maxGap = 26): { num: string; hadDecimal: boolean } | null {
  const window = text.slice(from, from + maxGap + 20);
  const re = /\d+(?:[.,]\d{1,3})?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(window)) !== null) {
    if (m.index > maxGap) return null; /* عدد باید نزدیک نام آزمایش باشد */
    /* داخل پرانتز باز: مثل «(A1c)» — بپر و سراغ عدد بعدی برو */
    const open = window.lastIndexOf("(", m.index);
    if (open !== -1) {
      const close = window.indexOf(")", open);
      if (close === -1 || close > m.index) {
        re.lastIndex = m.index + m[0].length;
        continue;
      }
    }
    const raw = m[0];
    const hadDecimal = /[.,]\d/.test(raw);
    return { num: raw.replace(",", "."), hadDecimal };
  }
  return null;
}

/** آخرین جفت «کمینه–بیشینه» سطر = محدودهٔ مرجع چاپ‌شده */
export function lastRangeInLine(text: string): { low: number; high: number } | null {
  const re = /(\d+(?:\.\d{1,2})?)\s*(?:-|–|—|~|to)\s*(\d+(?:\.\d{1,2})?)/gi;
  let m: RegExpExecArray | null;
  let last: { low: number; high: number } | null = null;
  while ((m = re.exec(text)) !== null) {
    const low = parseFloat(m[1]);
    const high = parseFloat(m[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) last = { low, high };
  }
  return last;
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * استخراج همهٔ آیتم‌های کمّی متن با یک جدول مرجع —
 * هر موتور جدول خودش را می‌دهد؛ الگوریتم تطبیق مشترک است.
 */
export function extractNumericItems(text: string, defs: LabTestDef[]): ParsedItem[] {
  const lines = text.split(/\r?\n/);
  const items: ParsedItem[] = [];
  const usedDefs = new Set<LabTestDef>();
  for (const line of lines) {
    const ll = line.toLowerCase();
    if (!ll.trim() || ll.includes("test result") || ll.includes("reference range")) continue;
    let best: { def: LabTestDef; aliasEnd: number; aliasLen: number } | null = null;
    for (const def of defs) {
      if (usedDefs.has(def)) continue;
      for (const key of def.keys) {
        /* مرز کلمه در ابتدا و انتها — تا «cr» داخل «CRP» یا «mch» داخل «MCHC» نیفتد */
        const m = new RegExp(`(^|[^a-z0-9])${escapeRe(key)}(?![a-z0-9])`, "i").exec(ll);
        if (m && m.index !== undefined) {
          const aliasEnd = m.index + m[1].length + key.length;
          if (!best || key.length > best.aliasLen) best = { def, aliasEnd, aliasLen: key.length };
        }
      }
    }
    if (best) {
      const num = firstNumberAfter(ll, best.aliasEnd, 26);
      if (num) {
        let value = parseFloat(num.num);
        if (Number.isFinite(value) && value >= 0 && value < 100000) {
          value = restoreValue(value, best.def, num.hadDecimal);
          const reportRange = lastRangeInLine(line);
          let rLow = best.def.low;
          let rHigh = best.def.high;
          let rangeSource: ParsedItem["rangeSource"] = "builtin";
          if (reportRange && saneRange(reportRange.low, reportRange.high, best.def)) {
            rLow = reportRange.low;
            rHigh = reportRange.high;
            rangeSource = "report";
          }
          const cls = classifyValue(best.def, value, rLow, rHigh);
          items.push({ def: best.def, value, rangeLow: rLow, rangeHigh: rHigh, rangeSource, ...cls });
          usedDefs.add(best.def);
        }
      }
    }
  }
  return items;
}

/**
 * استخراج آیتم‌های کیفی (منفی/ردی/مثبت) — با پشتیبانی از «حساس (S) /
 * مقاوم (R)» آنتی‌بیوگرام. هر تعریف فقط یک‌بار برمی‌گردد.
 */
export function extractQualItems(text: string, defs: QualTestDef[]): QualResult[] {
  const lines = text.split(/\r?\n/);
  const results: QualResult[] = [];
  const used = new Set<QualTestDef>();
  for (const line of lines) {
    const ll = line.toLowerCase();
    if (!ll.trim()) continue;
    for (const def of defs) {
      if (used.has(def)) continue;
      if (def.contextOnly && !def.contextOnly.test(ll)) continue;
      for (const key of def.keys) {
        const m = new RegExp(`(^|[^a-z0-9])${escapeRe(key)}`, "i").exec(ll);
        if (m && m.index !== undefined) {
          const afterStart = m.index + m[1].length + key.length;
          const after = ll.slice(afterStart, afterStart + 40);
          let status: LabStatus | null = null;
          let valueLabel = "";
          const positivePart = after.split(/\+\+?|positive|مثبت/i)[0] ?? "";
          if (QUAL_POSITIVE.test(after) && !QUAL_NORMAL.test(positivePart)) {
            status = "high";
            const plus = after.match(/\+\+?|\d\s*\+/);
            valueLabel = plus ? `مثبت (${plus[0].trim()})` : "مثبت";
          } else if (QUAL_TRACE.test(after)) {
            status = "unknown";
            valueLabel = "ردی (trace)";
          } else if (QUAL_NORMAL.test(after)) {
            status = "normal";
            valueLabel = "منفی";
          }
          if (status) {
            used.add(def);
            results.push({
              def,
              valueLabel,
              status,
              meaning:
                status === "high"
                  ? def.meaningPositive
                  : status === "unknown"
                    ? "ردی — در حد بسیار کم؛ در تکرار آزمایش بررسی می‌شود."
                    : (def.meaningNegative ?? "منفی است — مورد انتظار طبیعی."),
            });
            break;
          }
        }
      }
    }
  }
  return results;
}

/** تبدیل آیتم کمّی به یافتهٔ استاندارد خروجی */
export function itemToFinding(it: ParsedItem): LocalLabFinding {
  const m =
    it.status === "high"
      ? (it.def.meaningHigh ?? "بالاتر از محدودهٔ مرجع است؛ با نظر پزشک تفسیر شود.")
      : it.status === "low"
        ? (it.def.meaningLow ?? "کمی پایین‌تر از محدودهٔ معمول است؛ با نظر پزشک و سایر آیتم‌ها تفسیر شود.")
        : `${it.def.nameFa} در محدودهٔ طبیعی است.`;
  return {
    name: it.def.nameFa,
    value: fmtNum(it.value),
    unit: it.def.unit,
    range:
      it.rangeSource === "report"
        ? `${fmtRangeText(it.rangeLow, it.rangeHigh)} (روی برگه)`
        : fmtRangeText(it.rangeLow, it.rangeHigh),
    status: it.status,
    meaning: m,
  };
}

/** سطح فوریت مشترک همهٔ موتورها بر اساس تعداد/شدت موارد غیرطبیعی */
export function urgencyFrom(
  abnormalItems: { severity: "mild" | "moderate" | "severe" }[],
  hasCritical: boolean
): LocalLabParsed["urgency"] {
  const anySevere = abnormalItems.some((i) => i.severity === "severe");
  const modCount = abnormalItems.filter((i) => i.severity === "moderate").length;
  if (hasCritical) return "urgent";
  if (anySevere || modCount >= 3 || abnormalItems.length >= 4) return "soon";
  return "routine";
}

export function urgencyNoteFor(urgency: LocalLabParsed["urgency"]): string {
  if (urgency === "urgent")
    return "یکی از مقادیر در ناحیهٔ حساس است — ترجیحاً همین امروز به پزشک یا اورژانس مراجعه کنید.";
  if (urgency === "soon")
    return "چند مورد خارج از محدوده است — مراجعه به پزشک در چند روز آینده و تکرار آزمایش در صورت صلاحدید پزشک.";
  return "وضعیت فوریتی ندارد — پیگیری معمول با پزشک کافی است.";
}

/** توصیه‌های پایانی مشترک */
export function baseAdvice(): string[] {
  return [
    "نتیجه را در ویزیت به پزشک نشان بدهید؛ تفسیر نهایی با توجه به سن، داروها و علائم شما انجام می‌شود",
    "در صورت علائم شدید (درد قفسهٔ سینه، تنگی نفس شدید، کاهش هوشیاری) فوراً با اورژانس ۱۱۵ تماس بگیرید",
  ];
}

/** خروجی «خوانده نشد» مشترک — پیام راهنمای عملی به بیمار */
export function unreadableResult(labTypeLabel: string, found = 0): LocalLabParsed {
  return {
    documentType: labTypeLabel,
    readable: false,
    overall: "",
    findings: [],
    advice: [],
    urgency: "routine",
    urgencyNote: "",
    found,
    abnormal: 0,
  };
}
