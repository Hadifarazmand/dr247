import { NextRequest, NextResponse } from "next/server";
import { buildLabPrompt, extractJson, chatWithFallback, visionWithFallback } from "@/lib/ai";
import { retrieveRAG, buildRagContext } from "@/lib/rag/retriever";
import { LAB_TYPE_KEYWORDS, type LabType } from "@/lib/rag/corpus";
import { ocrImageToText } from "@/lib/lab-ocr";
import { analyzeLabText, LAB_ENGINES } from "@/lib/lab-engines";
import type { LocalLabParsed } from "@/lib/lab-engines/core";
import type { VisionMessage } from "z-ai-web-dev-sdk";

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB
/** سقف زمان انتظار از مدل ابری (تغییر ۵ کاربر: تحلیل زیر ۱۰ ثانیه).
    موتور محلی «هم‌زمان» شروع می‌شود؛ اگر ابر تا ۹ ثانیه جواب نداد،
    خروجی موتور محلی که تا این لحظه تقریباً آماده است بلافاصله نمایش داده می‌شود. */
const CLOUD_MAX_WAIT_MS = 9_000;

/** محدودساز زمان ابر — اگر سرویس ابری تا ms پاسخ نداد، خطا می‌دهد تا مسیر محلی فوری وارد شود */
async function withCloudDeadline<T>(p: Promise<T>, ms = CLOUD_MAX_WAIT_MS): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    t = setTimeout(() => rej(new Error("cloud deadline exceeded")), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    if (t) clearTimeout(t);
  }
}

const IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

const VALID_TYPES = Object.keys(LAB_TYPE_KEYWORDS);

interface LabFinding {
  name: string;
  value: string;
  unit: string;
  range: string;
  status: "normal" | "low" | "high" | "unknown";
  meaning: string;
}

export interface LabResult {
  documentType: string;
  readable: boolean;
  overall: string;
  findings: LabFinding[];
  advice: string[];
  urgency: "routine" | "soon" | "urgent";
  urgencyNote: string;
}

/**
 * آماده‌سازی تصویر برای مدل بینایی:
 * ۱) عکس‌های HEIC/HEIF (آیفون) به JPEG تبدیل می‌شوند چون مدل مستقیم نمی‌پذیرد
 * ۲) عکس‌های خیلی بزرگ (دوربین موبایل) برای سرعت و دقت بیشتر کوچک می‌شوند
 * در صورت هر خطا، همان فایل اصلی برگردانده می‌شود تا تحلیل هرگز بشکند.
 */
async function prepareImageForVision(bytes: Buffer, mime: string): Promise<{ data: Buffer; mime: string }> {
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(bytes, { failOn: "none" }).metadata();
    const needsResize = (meta.width ?? 0) > 2200 || (meta.height ?? 0) > 2200;
    const isHeic = mime === "image/heic" || mime === "image/heif";
    if (isHeic || needsResize || mime === "image/gif") {
      let pipeline = sharp(bytes, { failOn: "none" }).rotate(); /* اصلاح چرخش EXIF */
      if (needsResize) {
        pipeline = pipeline.resize(2200, 2200, { fit: "inside", withoutEnlargement: true });
      }
      const out = await pipeline.jpeg({ quality: 88 }).toBuffer();
      return { data: out, mime: "image/jpeg" };
    }
    return { data: bytes, mime };
  } catch (err) {
    console.error("prepareImageForVision failed (using original):", err instanceof Error ? err.message : err);
    return { data: bytes, mime };
  }
}

/** پاسخ نهایی تحلیل ابری — ساختار استاندارد با mode=ai */
function aiResponse(result: LabResult, engine: string) {
  return NextResponse.json({
    analysis: {
      documentType: result.documentType || "آزمایش",
      readable: true,
      overall: result.overall || "",
      findings: (result.findings ?? []).slice(0, 30).map((f) => ({
        name: String(f?.name ?? "—").slice(0, 80),
        value: String(f?.value ?? "—").slice(0, 40),
        unit: String(f?.unit ?? "").slice(0, 30),
        range: String(f?.range ?? "").slice(0, 60),
        status: ["normal", "low", "high", "unknown"].includes(f?.status) ? f.status : "unknown",
        meaning: String(f?.meaning ?? "").slice(0, 400),
      })),
      advice: (result.advice ?? []).slice(0, 6).map(String),
      urgency: ["routine", "soon", "urgent"].includes(result.urgency) ? result.urgency : "routine",
      urgencyNote: String(result.urgencyNote ?? "").slice(0, 300),
      mode: "ai",
      engine,
    },
  });
}

/** پاسخ نهایی موتور محلی — ساختار استاندارد با mode=local (رایگان، بدون کلید) */
function localResponse(parsed: LocalLabParsed, engine: string) {
  /* خوانش جزئی (کمتر از ۳ آیتم): تحلیل نشان داده می‌شود اما شفاف می‌گوییم
     که کامل نیست — تا کاربر بداند بهتر است عکس واضح‌تر بگیرد یا متن را تایپ کند */
  if (parsed.readable && parsed.found > 0 && parsed.found < 3) {
    parsed = {
      ...parsed,
      overall: `${parsed.overall}\n\n⚠️ خوانش جزئی بود: فقط ${parsed.found} آیتم شناسایی شد. برای تحلیل کامل‌تر، عکس نزدیک‌تر و واضح‌تر بگیر یا متن برگه را در کادر «متن دستی» تایپ کن.`,
      advice: [...parsed.advice.slice(0, 4), "برای تحلیل کامل‌تر می‌توانی متن برگه را در کادر «متن دستی» پایین صفحه تایپ کنی"],
    };
  }
  return NextResponse.json({
    analysis: {
      ...parsed,
      mode: "local",
      engine,
    },
  });
}

/**
 * پاسخ محترمانه وقتی هیچ مسیری نتوانست برگه را بخواند:
 * پیام شفاف + راهنمای عملی تا تجربه کاربر خراب نشود.
 */
function fallbackResponse(labTypeLabel: string, ocrFailed: boolean) {
  return NextResponse.json({
    analysis: {
      documentType: labTypeLabel,
      readable: false,
      overall: ocrFailed
        ? "الان نتوانستم برگه را بخوانم؛ احتمالاً تصویر کمی تار یا کم‌نور بوده است. نگران نباش — فایل شما سالم دریافت شد؛ یک عکس واضح‌تر و کامل‌تر بگیر و دوباره تلاش کن. راه دیگر: متن برگه را در کادر «متن دستی» پایین همین صفحه تایپ کن — تحلیل فوری و کامل انجام می‌شود."
        : "عکس خوانده شد اما عدد آزمایشی شناخته نشد؛ احتمالاً عکس بخشی از برگه است یا اعداد کوچک افتاده‌اند. یک عکس کامل‌تر و نزدیک‌تر از برگه بگیر و دوباره تلاش کن — یا متن برگه را در کادر «متن دستی» تایپ کن تا فوراً تحلیل شود.",
      findings: [],
      advice: [
        "از برگه با نور کافی و بدون سایه عکس بگیر؛ کل برگه داخل عکس باشد",
        "دوربین را موازی برگه نگه دار تا اعداد کج خوانده نشوند",
        "راه مطمئن‌تر: متن برگه را در کادر «متن دستی» پایین همین صفحه تایپ یا کپی کن — تحلیل فوری می‌شود",
        "اگر بعد از چند تلاش باز هم تحلیل نشد، برگه را در ویزیت به پزشک نشان بده",
      ],
      urgency: "routine" as const,
      urgencyNote: "تحلیل خودکار انجام نشده است؛ سطح فوریت را پزشک بر اساس علائم شما تعیین می‌کند.",
      mode: "fallback",
      engine: ocrFailed ? "local-ocr" : "local-parser",
    },
  });
}

/** مسیر محلی برای عکس: OCR محلی + موتور تخصصی همان نوع آزمایش */
async function localImageAnalysis(bytes: Buffer, activeType: LabType, labTypeLabel: string) {
  try {
    const text = await ocrImageToText(bytes);
    const parsed = analyzeLabText(activeType, text, labTypeLabel);
    if (parsed.readable) {
      return localResponse(parsed, LAB_ENGINES[activeType]?.engineName ?? "local");
    }
    return fallbackResponse(labTypeLabel, false);
  } catch (err) {
    console.error("local image analysis failed:", err instanceof Error ? err.message : err);
    return fallbackResponse(labTypeLabel, true);
  }
}

/** مسیر محلی برای متن (PDF متنی یا TXT): موتور تخصصی همان نوع آزمایش */
function localTextAnalysis(text: string, activeType: LabType, labTypeLabel: string) {
  const parsed = analyzeLabText(activeType, text, labTypeLabel);
  if (parsed.readable) {
    return localResponse(parsed, LAB_ENGINES[activeType]?.engineName ?? "local-text");
  }
  return fallbackResponse(labTypeLabel, false);
}

/**
 * POST /api/lab/analyze
 * خوانش آزمایش بیمار — زنجیرهٔ کامل:
 *   ۱) سرویس‌های ابری پیکربندی‌شده (z.ai یا کلیدهای رایگان OpenRouter/Gemini/Groq)
 *   ۲) SDK داخلی (محیط توسعه)
 *   ۳) موتور محلی رایگان: OCR روی خود سرور + ارزیابی با مراجع پزشکی — بدون هیچ کلید
 * form fields:
 *  - file: عکس/PDF/متن برگه
 *  - type: یکی از full|urine|anemia|sperm|prenatal|mammography|thyroid|ultrasound (اختیاری)
 */
export async function POST(req: NextRequest) {
  /* نوع تحلیل بیرون از try تا در حالت خطا هم در دسترس باشد */
  let activeType: LabType = "full";
  try {
    const form = await req.formData();
    /* force=local → حتی اگر کلید ابری موجود باشد فقط موتور محلی استفاده می‌شود
       (برای تست و عیب‌یابی پنل ادمین) */
    const forceLocal = String(form.get("force") ?? "") === "local";
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "فایلی ارسال نشده است" }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "فایل خالی است" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "حجم فایل بیشتر از ۸ مگابایت است" }, { status: 413 });
    }

    const labType = String(form.get("type") ?? "full") as LabType;
    activeType = VALID_TYPES.includes(labType) ? labType : "full";
    /* برچسب فارسی از خود موتور همان نوع می‌آید (مورد ۵: هر نوع موتور خودش) */
    const labTypeLabel = LAB_ENGINES[activeType]?.label ?? "آزمایش";

    /* ---------- RAG: بازیابی مستندات مرجع مرتبط ---------- */
    const hits = retrieveRAG(activeType, file.name, 4);
    const ragContext = buildRagContext(hits);
    const prompt = buildLabPrompt(activeType, ragContext);

    const mime = file.type || "application/octet-stream";
    const bytes = Buffer.from(await file.arrayBuffer());
    const b64 = bytes.toString("base64");

    if (IMAGE_MIME.has(mime)) {
      /* ===== عکس برگه ===== */
      /* تغییر ۵ کاربر: مسیر ابری و مسیر محلی «هم‌زمان» اجرا می‌شوند تا
         جمعِ زمان هرگز از ~۱۰ ثانیه عبور نکند:
         • ابر تا ۹ ثانیه فرصت دارد؛ اگر جواب خوانا داد → همان نمایش داده می‌شود
         • در غیر این صورت خروجی موتور محلی (OCR ≤ ۸.۵ ثانیه + تحلیل فوری) نمایش داده می‌شود
         • هر دو مسیر همیشه یک پاسخ کامل به بیمار می‌دهند — هیچ‌وقت صفحه خالی نیست */
      const prepared = await prepareImageForVision(bytes, mime);
      const imageB64 = prepared.data.toString("base64");
      const imageMessage: VisionMessage[] = [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: `data:${prepared.mime};base64,${imageB64}` } },
          ],
        },
      ];
      const cloudAttempt = forceLocal
        ? Promise.resolve<{ cloud: LabResult | null; engine: string }>({ cloud: null, engine: "" })
        : (async () => {
            try {
              const { content, provider, model } = await visionWithFallback(imageMessage);
              const cloud = extractJson<LabResult>(content);
              return { cloud, engine: `${provider} (${model})` };
            } catch (err) {
              console.error("cloud vision unavailable → local engine:", err instanceof Error ? err.message : err);
              return { cloud: null, engine: "" };
            }
          })();
      const localAttempt = localImageAnalysis(bytes, activeType, labTypeLabel)
        .then((res) => ({ kind: "local" as const, res }))
        .catch(() => ({ kind: "local" as const, res: fallbackResponse(labTypeLabel, true) }));

      const timeout = (ms: number) => new Promise<{ cloud: null; engine: "" }>((r) => setTimeout(() => r({ cloud: null, engine: "" }), ms));
      const { cloud, engine } = await Promise.race([cloudAttempt, timeout(CLOUD_MAX_WAIT_MS)]);
      if (cloud && cloud.readable !== false && (cloud.overall || (cloud.findings ?? []).length > 0)) {
        void localAttempt.catch(() => {}); /* نتیجهٔ محلی دیگر لازم نیست — تمیز رها می‌شود */
        return aiResponse(cloud, engine);
      }
      /* ابر در دسترس نبود، دیر کرد یا نتوانست بخواند → موتور تخصصی رایگان همان نوع */
      const local = await localAttempt;
      return local.res;
    }

    if (mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      /* ===== PDF =====
         اول متن سمت سرور استخراج می‌شود؛ اگر PDF اسکن‌شده باشد و متنی نباشد،
         خود فایل به مدل بینایی داده می‌شود؛ اگر ابر نبود، مسیر محلی. */
      let pdfText = "";
      try {
        const { PDFParse } = await import("pdf-parse");
        const parser = new PDFParse({ data: new Uint8Array(bytes) });
        const parsed = await parser.getText();
        await parser.destroy();
        pdfText = (parsed.text ?? "").replace(/\u0000/g, "").trim();
      } catch (pdfErr) {
        console.error("PDF text extraction failed:", pdfErr);
      }
      if (pdfText.length >= 40) {
        if (!forceLocal) {
          try {
            const { content, provider } = await withCloudDeadline(
              chatWithFallback([
                { role: "system", content: prompt },
                { role: "user", content: `متن استخراج‌شده از برگه آزمایش (PDF):\n\n${pdfText.slice(0, 12000)}` },
              ])
            );
            const cloud = extractJson<LabResult>(content);
            if (cloud && cloud.readable !== false) return aiResponse(cloud, provider);
            return localTextAnalysis(pdfText, activeType, labTypeLabel);
          } catch (err) {
            console.error("cloud chat unavailable → local engine (PDF text):", err instanceof Error ? err.message : err);
            return localTextAnalysis(pdfText, activeType, labTypeLabel);
          }
        }
        return localTextAnalysis(pdfText, activeType, labTypeLabel);
      }
      /* PDF اسکن‌شده بدون لایه متن → خوانش با مدل بینایی */
      const pdfMessage: VisionMessage[] = [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "file_url", file_url: { url: `data:application/pdf;base64,${b64}` } },
          ],
        },
      ];
      try {
        const { content, provider, model } = await visionWithFallback(pdfMessage);
        const cloud = extractJson<LabResult>(content);
        if (cloud && cloud.readable !== false) return aiResponse(cloud, `${provider} (${model})`);
        return fallbackResponse(labTypeLabel, false);
      } catch {
        return fallbackResponse(labTypeLabel, true);
      }
    }

    if (mime === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
      /* ===== متن خام ===== */
      const text = bytes.toString("utf-8").slice(0, 12000);
      if (!forceLocal) {
        try {
          const { content, provider } = await withCloudDeadline(
            chatWithFallback([
              { role: "system", content: prompt },
              { role: "user", content: `متن گزارش آزمایش:\n\n${text}` },
            ])
          );
          const cloud = extractJson<LabResult>(content);
          if (cloud && cloud.readable !== false) return aiResponse(cloud, provider);
          return localTextAnalysis(text, activeType, labTypeLabel);
        } catch (err) {
          console.error("cloud chat unavailable → local engine (text):", err instanceof Error ? err.message : err);
          return localTextAnalysis(text, activeType, labTypeLabel);
        }
      }
      return localTextAnalysis(text, activeType, labTypeLabel);
    }

    return NextResponse.json(
      { error: "فقط عکس (JPG/PNG/HEIC)، PDF یا فایل متنی پشتیبانی می‌شود" },
      { status: 415 }
    );
  } catch (error) {
    console.error("POST /api/lab/analyze error:", error);
    /* خطای غیرمنتظره → پاسخ محترمانه به‌جای خطای سرور */
    const labTypeLabel = LAB_ENGINES[activeType]?.label ?? "آزمایش";
    return fallbackResponse(labTypeLabel, true);
  }
}
