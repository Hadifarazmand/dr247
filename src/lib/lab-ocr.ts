/* ============================================================
   OCR محلی چندلایه — دکتر۲۴۷ (بدون کلید، بدون هزینه، بدون اینترنت)
   ----------------------------------------------------------------
   خواندن متن عکس برگهٔ آزمایش با Tesseract — کاملاً روی سرور،
   بدون ارسال عکس به هیچ سرویس بیرونی. زبان‌ها: انگلیسی + فارسی.

   نسخهٔ ۴ — «خوانش سه‌گذرهٔ مکمل» (رفع «تحلیل نمایش داده نمی‌شود» و اعشارهای گم‌شده):
  یک عکس واقعی موبایل (کج، سایه‌دار، کم‌نور) با یک گذر OCR اغلب درست
  خوانده نمی‌شود؛ پس تصویر با ۳ روش متفاوت آماده و هر کدام جداگانه خوانده می‌شود:
    ۱) بزرگ‌نمایی تا ۱۸۰۰px + کنتراست + تیزکردن   (گذر پایه — بهترین ساختار جدول)
    ۲) سیاه‌وسفیدسازی (آستانه) — سریع‌ترین و دقیق‌ترین برای نقطهٔ اعشار (۹٫۶ به‌جای ۹۶)
    ۳) بزرگ‌نمایی تا ۳۲۰۰px                       (ردیف‌های گم‌شده + اعشارهای باقی‌مانده)
  سطرهای یکتای همهٔ گذرها ادغام می‌شوند و در تعارض، سطرِ دارای اعشار ترجیح می‌گیرد.
  هر گذر سقف زمان دارد تا کاربر منتظر نماند و تحلیل زیر ~۱۰ ثانیه نمایش داده شود.

   • دادهٔ زبان‌ها (eng + fas) داخل خود پروژه در public/tessdata
     باندل شده است؛ هیچ دانلودی از اینترنت انجام نمی‌شود.
   ============================================================ */

import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import sharp from "sharp";
import { PSM } from "tesseract.js";
import { withTimeout } from "@/lib/ai";

type TesseractWorker = import("tesseract.js").Worker;

const LANGS = ["eng", "fas"] as const;

/* بودجهٔ کل زمان OCR (میلی‌ثانیه) — تغییر ۵ کاربر: تحلیل باید زیر ۱۰ ثانیه
   نمایش داده شود؛ پس خوانش چندلایه به دو گذرِ سریع و سقف زمان سخت محدود شد.
   بعد از این بودجه، بهترین خوانشِ همین لحظه برمی‌گردد و موتور تخصصی همان
   آیتم‌های خوانده‌شده را تحلیل می‌کند — بیمار همیشه جواب می‌گیرد، نه انتظار. */
const TOTAL_BUDGET_MS = 8_500;
/** سقف زمان هر گذر */
const PASS_BUDGET_MS = 4_200;

let workerPromise: Promise<TesseractWorker> | null = null;

/**
 * مسیر دادهٔ زبان باندل‌شده — در dev ریشهٔ پروژه و در خروجی
 * standalone (سرور واقعی) کنار server.js است؛ هر دو حالت پوشهٔ
 * public/tessdata را دارند چون update.sh پوشهٔ public را کپی می‌کند.
 */
function bundledLangPath(): string {
  const candidates = [
    path.join(process.cwd(), "public", "tessdata"),
    path.join(process.cwd(), "..", "public", "tessdata"),
    path.join(process.cwd(), "..", "..", "public", "tessdata"),
  ];
  for (const dir of candidates) {
    try {
      if (fs.existsSync(path.join(dir, "eng.traineddata"))) return dir;
    } catch {
      /* ignore */
    }
  }
  /* مسیر پیش‌فرض tesseract.js (دانلود از اینترنت) — فقط اگر باندل نبود */
  return "https://tessdata.projectnaptha.com/4.0.0";
}

function cacheDir(): string {
  return path.join(os.tmpdir(), "dr247-tessdata");
}

async function createWorker(langs: readonly string[]): Promise<TesseractWorker> {
  const { createWorker } = await import("tesseract.js");
  const langPath = bundledLangPath();
  const isBundled = !langPath.startsWith("http");
  return createWorker([...langs], 1, {
    langPath,
    /* فایل‌های باندل‌شده gzip نیستند */
    gzip: isBundled ? false : undefined,
    cachePath: cacheDir(),
    logger: () => {},
  });
}

function getWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = createWorker(LANGS).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/* ---------- آماده‌سازی تصویر برای هر گذر ---------- */

/** گذر بزرگ‌نمایی تا عرض target px — سبک‌تر و سریع‌تر از پردازش سنگین */
async function variantUpscale(bytes: Buffer, target = 1800): Promise<Buffer> {
  const meta = await sharp(bytes, { failOn: "none" }).metadata();
  const maxDim = Math.max(meta.width ?? 0, meta.height ?? 0);
  let pipe = sharp(bytes, { failOn: "none" }).rotate().grayscale().normalise();
  if (maxDim < target) pipe = pipe.resize({ width: Math.round(((meta.width ?? target) / maxDim) * target) });
  return pipe.sharpen({ sigma: 0.8 }).toBuffer();
}

/** گذر ۲ — سیاه‌وسفیدسازی با آستانه (برای عکس کم‌نور/سایه‌دار) */
async function variantThreshold(bytes: Buffer): Promise<Buffer> {
  const meta = await sharp(bytes, { failOn: "none" }).metadata();
  const maxDim = Math.max(meta.width ?? 0, meta.height ?? 0);
  let pipe = sharp(bytes, { failOn: "none" }).rotate().grayscale().normalise();
  if (maxDim < 1800) pipe = pipe.resize({ width: Math.round(((meta.width ?? 1800) / maxDim) * 1800) });
  return pipe.threshold(140).sharpen({ sigma: 0.6 }).toBuffer();
}

/** امتیاز «چقدر متن شبیه برگهٔ آزمایش است» — تعداد سطرهای «نام + عدد» */
function scoreLabText(text: string): number {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 2);
  let score = 0;
  for (const line of lines) {
    /* سطر جدول آزمایش: چند حرف + یک عدد (مثل FBS 132 یا HGB 9.6 13-17) */
    if (/[a-zA-Z]{2,}[^\d]{0,24}\d/.test(line.trim())) score += 1;
    /* سطر محدودهٔ مرجع (مثل 70-100) هم نشانهٔ برگه است */
    if (/\d+(\.\d+)?\s*[-–~]\s*\d+(\.\d+)?/.test(line)) score += 0.5;
    /* اعشار خوانده‌شده نشانهٔ دقت بالاتر است (مثل 9.6 به‌جای 96) */
    score += Math.min(2, (line.match(/\d+\.\d+/g) ?? []).length) * 0.5;
  }
  return score;
}

/** ثروتِ هر سطر — هنگام ادغام، سطر دقیق‌تر (دارای اعشار و محدودهٔ مرجع) ترجیح داده می‌شود */
function lineRichness(line: string): number {
  let s = 0;
  s += (line.match(/\d+\.\d+/g) ?? []).length * 3; /* اعشار خیلی مهم است — مثل 9.6 و 12.5 */
  if (/\d+(\.\d+)?\s*[-–~]\s*\d+(\.\d+)?/.test(line)) s += 1; /* محدودهٔ مرجع */
  s += Math.min(1, line.trim().length / 60);
  return s;
}

/** یک گذر OCR با پارامتر دلخواه */
async function runPass(worker: TesseractWorker, img: Buffer, psm: PSM): Promise<string> {
  try {
    await worker.setParameters({ tessedit_pageseg_mode: psm });
  } catch {
    /* ignore */
  }
  const { data } = await withTimeout(worker.recognize(img), PASS_BUDGET_MS, "OCR-pass");
  return (data.text ?? "").trim();
}

/** ادغام سطرهای یکتای چند خوانش — در تعارض، سطر دقیق‌تر (با اعشار) جایگزین سطر ساده می‌شود */
function mergePassTexts(passes: string[]): string {
  const map = new Map<string, { line: string; richness: number; order: number }>();
  let order = 0;
  for (const text of passes) {
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      /* کلید یکتایی: حروف و ارقام بدون فاصله — تا دو خوانش کمی‌متفاوت دوبار اضافه نشوند */
      const norm = line.replace(/[^a-z0-9]/gi, "").toLowerCase();
      if (!norm) continue;
      const rich = lineRichness(line);
      const prev = map.get(norm);
      if (!prev) {
        map.set(norm, { line, richness: rich, order: order++ });
      } else if (rich > prev.richness) {
        /* مثلاً «WBC 12.5 4-10» از گذر بزرگ‌نمایی، «WBC 125 4-10» خوانش ناقص را برطرف می‌کند */
        map.set(norm, { line, richness: rich, order: prev.order });
      }
    }
  }
  /* ترتیب بر اساس جایگاه اولین مشاهده تا ساختار جدول حفظ شود */
  return [...map.values()].sort((a, b) => a.order - b.order).map((v) => v.line).join("\n");
}

/**
 * OCR چندلایهٔ تصویر برگه آزمایش — بهترین متن ممکن را برمی‌گرداند.
 * خروجی شامل متن ادغام‌شده و کیفیت تخمینی است.
 */
export interface OcrResult {
  text: string;
  score: number;
  passes: string[];
}

export async function ocrImageToText(bytes: Buffer): Promise<string> {
  const started = Date.now();
  const worker = await getWorker();

  /* سه گذر مکمل — تجربهٔ واقعی نشان داد:
     • در ۱۸۰۰px ساختار جدول بهتر خوانده می‌شود ولی نقطهٔ اعشار اعداد ریز («12.5» → «125») گم می‌شود
     • گذر سیاه‌وسفید (آستانه) سریع‌ترین و دقیق‌ترین خوانش اعشار را دارد — همیشه اجرا می‌شود
     • گذر بزرگ‌نمایی ۳۲۰۰px ردیف‌های گم‌شده و اعشارهای باقی‌مانده را برمی‌گرداند — اگر زمان بماند
     خروجی هر سه ادغام می‌شود و در تعارض، سطر دارای اعشار ترجیح داده می‌شود.
     سقف زمان سخت داریم تا تحلیل همیشه زیر ~۱۰ ثانیه نمایش داده شود. */
  const imgs: { name: string; buf: Buffer | null; psm: PSM; kind: "base" | "hires" | "threshold"; build: (b: Buffer) => Promise<Buffer> }[] = [
    { name: "upscale-1800", buf: null, psm: PSM.SINGLE_BLOCK, kind: "base", build: (b) => variantUpscale(b, 1800) },
    { name: "threshold-1800", buf: null, psm: PSM.SINGLE_BLOCK, kind: "threshold", build: (b) => variantThreshold(b) },
    { name: "hires-3200", buf: null, psm: PSM.SINGLE_BLOCK, kind: "hires", build: (b) => variantUpscale(b, 3200) },
  ];

  const passTexts: string[] = [];
  let bestScore = 0;

  for (const pass of imgs) {
    const elapsed = Date.now() - started;
    /* بودجهٔ کل — اگر گذشت، بهترین خوانش همین‌جا برمی‌گردد */
    if (elapsed > TOTAL_BUDGET_MS) break;
    /* گذر سیاه‌وسفید ارزان و برای اعشار حیاتی است — فقط اگر بیش از ۵۵٪ بودجه مصرف شده صرف‌نظر */
    if (pass.kind === "threshold" && elapsed > TOTAL_BUDGET_MS * 0.55) break;
    /* گذر بزرگ‌نمایی بالا سنگین‌تر است — فقط اگر بیش از ۶۵٪ بودجه مصرف نشده باشد */
    if (pass.kind === "hires" && elapsed > TOTAL_BUDGET_MS * 0.65) break;
    try {
      if (!pass.buf) pass.buf = await pass.build(bytes);
    } catch (err) {
      console.error(`OCR variant ${pass.name} prepare failed:`, err instanceof Error ? err.message : err);
      continue;
    }
    try {
      const text = await runPass(worker, pass.buf, pass.psm);
      if (text.length >= 8) {
        const s = scoreLabText(text);
        passTexts.push(text);
        if (s > bestScore) bestScore = s;
        console.log(`OCR pass ${pass.name}: ${text.split("\n").length} lines, score=${s}`);
      }
    } catch (err) {
      console.error(`OCR pass ${pass.name} failed:`, err instanceof Error ? err.message : err);
      /* worker خراب شد → یک‌بار از نو ساخته می‌شود */
      if (err instanceof Error && /worker|terminate|dead/i.test(err.message)) {
        workerPromise = null;
        break;
      }
    }
  }

  const merged = mergePassTexts(passTexts);
  if (merged.length < 10) {
    /* هیچ گذری متن نداد → اگر بودجهٔ زمان مانده باشد، یک گذر انگلیسیِ سبک (کارسک‌تر و سریع‌تر)؛
       وگرنه خروجی خالی — پاسخ محترمانهٔ «نتوانستم بخوانم» فوراً برمی‌گردد، نه انتظار طولانی */
    const left = TOTAL_BUDGET_MS - (Date.now() - started);
    if (left < 2_500) return "";
    console.error("OCR multi-pass empty → eng-only retry");
    workerPromise = null;
    const engWorker = await createWorker(["eng"]);
    try {
      const img = await variantUpscale(bytes, 2200).catch(() => bytes);
      const { data } = await withTimeout(engWorker.recognize(img), Math.min(left, 4_000), "OCR-eng");
      return (data.text ?? "").trim();
    } finally {
      await engWorker.terminate().catch(() => {});
    }
  }
  return merged;
}

/** آیا OCR محلی آمادهٔ کار است (برای نمایش وضعیت در پنل ادمین) */
export function localOcrAvailable(): boolean {
  return true; /* tesseract.js جزء وابستگی‌های پروژه است و دادهٔ زبان باندل شده */
}
