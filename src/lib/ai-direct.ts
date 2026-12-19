import { db } from "@/lib/db";

/* ============================================================
   پل هوش مصنوعی دکتر۲۴۷ — چندسرویسه (رایگان‌محور)
   ----------------------------------------------------------------
   تحلیل آزمایش‌ها (و قابلیت‌های هوشمند سایت) با «زنجیرهٔ
   ارائه‌دهنده‌ها» انجام می‌شود؛ هر سرویسی که کلید داشته باشد
   به ترتیب امتحان می‌شود و اولین پاسخ موفق برنده است:

     ۱) z.ai (GLM-4.6V / GLM-4.6)      — کلید پولی؛ اختیاری
     ۲) OpenRouter  (مدل‌های :free)     — کلید رایگان؛ اختیاری
     ۳) Google Gemini (Flash، ردیف رایگان) — کلید رایگان؛ اختیاری
     ۴) Groq (Llama-4-Scout، ردیف رایگان)  — کلید رایگان؛ اختیاری
     ۵) موتور محلی سایت (بدون کلید)      — همیشه در دسترس

   همهٔ سرویس‌های ابری با قالب یکسان OpenAI (chat/completions)
   فراخوانی می‌شوند — بدون نیاز به هیچ SDK اضافه.

   کلیدها از پنل ادمین (جدول Setting دیتابیس) یا متغیرهای محیطی
   خوانده می‌شوند؛ مقدار پنل ادمین مقدم است.

   اگر هیچ کلیدی نباشد یا همه شکست بخورند، لایهٔ بعدی یعنی
   «موتور محلی» (src/lib/lab-parser.ts + src/lib/lab-ocr.ts)
   تحلیل را بی‌هزینه و بدون اینترنت انجام می‌دهد.
   ============================================================ */

export const AI_DIRECT_SETTING_KEYS = {
  apiKey: "aiDirectApiKey",
  apiBase: "aiDirectApiBase",
  visionModel: "aiDirectVisionModel",
  chatModel: "aiDirectChatModel",
} as const;

/** کلیدهای جدول Setting برای سرویس‌های رایگان (پنل ادمین) */
export const FREE_AI_SETTING_KEYS = {
  openrouterKey: "aiOpenrouterKey",
  openrouterVisionModels: "aiOpenrouterVisionModels",
  openrouterChatModels: "aiOpenrouterChatModels",
  geminiKey: "aiGeminiKey",
  geminiVisionModels: "aiGeminiVisionModels",
  geminiChatModels: "aiGeminiChatModels",
  groqKey: "aiGroqKey",
  groqVisionModels: "aiGroqVisionModels",
  groqChatModels: "aiGroqChatModels",
} as const;

/** آدرس پایهٔ رسمی API عمومی z.ai (سازگار با قالب OpenAI) */
export const DEFAULT_AI_DIRECT_BASE = "https://api.z.ai/api/paas/v4";
export const DEFAULT_VISION_MODEL = "glm-4.6v";
export const DEFAULT_CHAT_MODEL = "glm-4.6";

/** سرویس‌های رایگان — قالب هر سه با OpenAI سازگار است */
export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
export const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";
export const GROQ_BASE = "https://api.groq.com/openai/v1";

/* فهرست کاندید مدل‌ها: اولین نامی که سرویس بپذیرد برنده است.
   با متغیر محیطی (مثل OPENROUTER_VISION_MODELS=a,b,c) یا پنل
   ادمین قابل تغییر است؛ پس از تغییر فهرست سرویس‌ها همیشه کار
   می‌کند و به یک نام مدل واحد گره نمی‌خورد. */
export const DEFAULT_OPENROUTER_VISION_MODELS = [
  "meta/muse-ember-1.1:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-26b-a4b:free",
];
export const DEFAULT_OPENROUTER_CHAT_MODELS = [
  "meta/muse-ember-1.1:free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-super-vl:free",
];
export const DEFAULT_GEMINI_VISION_MODELS = [
  "gemini-3.8-flash",
  "gemini-2.5-flash",
  "gemini-4-hydrogen",
];
export const DEFAULT_GEMINI_CHAT_MODELS = DEFAULT_GEMINI_VISION_MODELS;
export const DEFAULT_GROQ_VISION_MODELS = [
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
];
export const DEFAULT_GROQ_CHAT_MODELS = [
  "llama-3.3-70b-versatile",
  "meta-llama/llama-4-scout-17b-16e-instruct",
];

export type AIProviderId = "zai" | "openrouter" | "gemini" | "groq";

export interface AIProviderConfig {
  id: AIProviderId;
  /** برچسب فارسی برای نمایش در پیام‌ها */
  label: string;
  apiKey: string;
  apiBase: string;
  visionModels: string[];
  chatModels: string[];
  /** هدرهای اضافه (مثلاً OpenRouter هدر معرفی‌نامه می‌خواهد) */
  extraHeaders?: Record<string, string>;
  /** true = کلید رایگان / ردیف رایگان */
  free: boolean;
}

async function readSetting(key: string): Promise<string> {
  try {
    const row = await db.setting.findUnique({ where: { key } });
    return row?.value?.trim() ?? "";
  } catch {
    return "";
  }
}

function splitModels(raw: string): string[] {
  return raw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

/** پیکربندی z.ai — مخصوص کارت قدیمی پنل ادمین و تست مستقیم */
export async function getAIDirectConfig() {
  const [dbKey, dbBase, dbVision, dbChat] = await Promise.all([
    readSetting(AI_DIRECT_SETTING_KEYS.apiKey),
    readSetting(AI_DIRECT_SETTING_KEYS.apiBase),
    readSetting(AI_DIRECT_SETTING_KEYS.visionModel),
    readSetting(AI_DIRECT_SETTING_KEYS.chatModel),
  ]);
  return {
    apiKey: dbKey || process.env.ZAI_API_KEY || "",
    apiBase: (dbBase || process.env.ZAI_API_BASE || DEFAULT_AI_DIRECT_BASE).replace(/\/+$/, ""),
    visionModel: dbVision || process.env.ZAI_VISION_MODEL || DEFAULT_VISION_MODEL,
    chatModel: dbChat || process.env.ZAI_CHAT_MODEL || DEFAULT_CHAT_MODEL,
  };
}

export async function isAIDirectConfigured(): Promise<boolean> {
  const cfg = await getAIDirectConfig();
  return Boolean(cfg.apiKey);
}

/**
 * زنجیرهٔ ارائه‌دهنده‌های پیکربندی‌شده — فقط سرویس‌هایی که
 * کلید دارند به ترتیب اولویت برمی‌گردند.
 */
export async function getAIProviders(): Promise<AIProviderConfig[]> {
  const [
    zaiKey, zaiBase, zaiVision, zaiChat,
    orKey, orVision, orChat,
    gemKey, gemVision, gemChat,
    groqKey, groqVision, groqChat,
  ] = await Promise.all([
    AI_DIRECT_SETTING_KEYS.apiKey,
    AI_DIRECT_SETTING_KEYS.apiBase,
    AI_DIRECT_SETTING_KEYS.visionModel,
    AI_DIRECT_SETTING_KEYS.chatModel,
    FREE_AI_SETTING_KEYS.openrouterKey,
    FREE_AI_SETTING_KEYS.openrouterVisionModels,
    FREE_AI_SETTING_KEYS.openrouterChatModels,
    FREE_AI_SETTING_KEYS.geminiKey,
    FREE_AI_SETTING_KEYS.geminiVisionModels,
    FREE_AI_SETTING_KEYS.geminiChatModels,
    FREE_AI_SETTING_KEYS.groqKey,
    FREE_AI_SETTING_KEYS.groqVisionModels,
    FREE_AI_SETTING_KEYS.groqChatModels,
  ].map(readSetting));

  const list: AIProviderConfig[] = [];

  /* ۱ — z.ai (کلید پولی؛ اگر صاحب سایت ثبتش کرده باشد) */
  const zKey = zaiKey || process.env.ZAI_API_KEY || "";
  if (zKey) {
    list.push({
      id: "zai",
      label: "z.ai (GLM)",
      apiKey: zKey,
      apiBase: (zaiBase || process.env.ZAI_API_BASE || DEFAULT_AI_DIRECT_BASE).replace(/\/+$/, ""),
      visionModels: splitModels(zaiVision || process.env.ZAI_VISION_MODEL || DEFAULT_VISION_MODEL),
      chatModels: splitModels(zaiChat || process.env.ZAI_CHAT_MODEL || DEFAULT_CHAT_MODEL),
      free: false,
    });
  }

  /* ۲ — OpenRouter با مدل‌های :free (کلید رایگان از openrouter.ai) */
  const oKey = orKey || process.env.OPENROUTER_API_KEY || "";
  if (oKey) {
    list.push({
      id: "openrouter",
      label: "OpenRouter (رایگان)",
      apiKey: oKey,
      apiBase: OPENROUTER_BASE,
      visionModels: splitModels(orVision || process.env.OPENROUTER_VISION_MODELS || "") || DEFAULT_OPENROUTER_VISION_MODELS,
      chatModels: splitModels(orChat || process.env.OPENROUTER_CHAT_MODELS || "") || DEFAULT_OPENROUTER_CHAT_MODELS,
      extraHeaders: { "HTTP-Referer": "https://dr247.ir", "X-Title": "Dr247" },
      free: true,
    });
  }

  /* ۳ — Google Gemini (کلید رایگان از aistudio.google.com) */
  const gKey = gemKey || process.env.GEMINI_API_KEY || "";
  if (gKey) {
    list.push({
      id: "gemini",
      label: "Google Gemini (رایگان)",
      apiKey: gKey,
      apiBase: GEMINI_BASE,
      visionModels: splitModels(gemVision || process.env.GEMINI_VISION_MODELS || "") || DEFAULT_GEMINI_VISION_MODELS,
      chatModels: splitModels(gemChat || process.env.GEMINI_CHAT_MODELS || "") || DEFAULT_GEMINI_CHAT_MODELS,
      free: true,
    });
  }

  /* ۴ — Groq (کلید رایگان از console.groq.com) */
  const qKey = groqKey || process.env.GROQ_API_KEY || "";
  if (qKey) {
    list.push({
      id: "groq",
      label: "Groq (رایگان)",
      apiKey: qKey,
      apiBase: GROQ_BASE,
      visionModels: splitModels(groqVision || process.env.GROQ_VISION_MODELS || "") || DEFAULT_GROQ_VISION_MODELS,
      chatModels: splitModels(groqChat || process.env.GROQ_CHAT_MODELS || "") || DEFAULT_GROQ_CHAT_MODELS,
      free: true,
    });
  }

  return list;
}

interface ProviderCallOptions {
  /** true → مدل بینایی؛ false → مدل متنی */
  vision?: boolean;
  temperature?: number;
  /** سقف زمان پاسخ (میلی‌ثانیه) */
  timeoutMs?: number;
  maxTokens?: number;
}

/**
 * فراخوانی هر ارائه‌دهنده با قالب یکسان OpenAI؛ نام‌های مدل به‌صورت
 * کاندید امتحان می‌شوند (مدل ناموجود/۴۰۴ → کاندید بعدی؛ کلید بد
 * (۴۰۱/۴۰۳) → پرتاب خطا چون کاندید دیگر کمکی نمی‌کند).
 */
export async function aiProviderCall(
  p: AIProviderConfig,
  messages: unknown[],
  opts: ProviderCallOptions = {}
): Promise<{ content: string; model: string }> {
  const wanted = opts.vision ? p.visionModels : p.chatModels;
  const fallback = opts.vision ? p.chatModels : p.visionModels;
  const candidates = (wanted.length ? wanted : fallback).slice(0, 4);
  if (!candidates.length) throw new Error(`هیچ نام مدلی برای ${p.label} تنظیم نشده است`);

  let lastErr = new Error("بدون کاندید قابل استفاده");
  for (const model of candidates) {
    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60_000);
    try {
      const res = await fetch(`${p.apiBase}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${p.apiKey}`,
          ...(p.extraHeaders ?? {}),
        },
        body: JSON.stringify({
          model,
          messages,
          ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
          /* پارامتر thinking مخصوص z.ai است؛ سرویس‌های دیگر با آن خطا می‌دهند */
          ...(p.id === "zai" ? { thinking: { type: "disabled" } } : {}),
          ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        let detail = "";
        try {
          detail = (await res.text()).slice(0, 300);
        } catch {
          /* ignore */
        }
        const err = new Error(`${p.label} HTTP ${res.status}${detail ? ` — ${detail}` : ""}`);
        if (res.status === 401 || res.status === 403) throw err; /* کلید خراب */
        lastErr = err;
        continue; /* 404/429/5xx → کاندید بعدی */
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = data.choices?.[0]?.message?.content ?? "";
      if (!content.trim()) {
        lastErr = new Error(`پاسخ خالی از ${p.label} (${model})`);
        continue;
      }
      return { content, model };
    } catch (err) {
      if (err instanceof Error && (err.name === "AbortError" || err.message.includes("abort"))) {
        lastErr = err;
        continue; /* تایم‌اوت این مدل — کاندید بعدی */
      }
      throw err; /* کلید خراب یا خطای جدی */
    } finally {
      clearTimeout(abortTimer);
    }
  }
  throw lastErr;
}

/* ---------- سازگاری با کد قدیمی: فراخوانی مستقیم z.ai ---------- */

export async function aiDirectCall(
  messages: unknown[],
  opts: ProviderCallOptions = {}
): Promise<string> {
  const cfg = await getAIDirectConfig();
  if (!cfg.apiKey) throw new Error("کلید API هوش مصنوعی z.ai ثبت نشده است");
  const providers = await getAIProviders();
  const zai = providers.find((p) => p.id === "zai");
  if (!zai) throw new Error("کلید z.ai در دسترس نیست");
  const { content } = await aiProviderCall(zai, messages, opts);
  return content;
}

export interface AIChainTestResult {
  ok: boolean;
  provider: string;
  message: string;
  hint?: string;
  details?: { provider: string; id: string; ok: boolean; message: string }[];
  localReady?: boolean;
}

/**
 * تست اتصال واقعی کل زنجیره — هر سرویسی که کلید داشته باشد یک
 * پینگ کوچک می‌گیرد. اگر هیچ کلیدی نباشد، پاسخ «موتور محلی» است
 * (که همیشه آماده است) — پس تست هرگز سایت را «خراب» نشان نمی‌دهد.
 */
export async function aiChainTest(): Promise<AIChainTestResult> {
  const providers = await getAIProviders();
  const details: NonNullable<AIChainTestResult["details"]> = [];

  for (const p of providers) {
    try {
      const { content, model } = await aiProviderCall(
        p,
        [{ role: "user", content: "فقط کلمه ok را بنویس." }],
        { temperature: 0, timeoutMs: 20_000, maxTokens: 16 }
      );
      details.push({ provider: p.label, id: p.id, ok: true, message: `مدل ${model} پاسخ داد: «${content.slice(0, 30)}»` });
      return {
        ok: true,
        provider: p.id,
        message: `اتصال به ${p.label} برقرار است — مدل فعال: ${model}. بدون این کلید هم تحلیل با موتور محلی رایگان کار می‌کند.`,
        details,
        localReady: true,
      };
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      details.push({ provider: p.label, id: p.id, ok: false, message: raw.slice(0, 240) });
    }
  }

  if (!providers.length) {
    return {
      ok: true,
      provider: "local",
      message:
        "هیچ کلید ابری ثبت نشده است — تحلیل آزمایش با «موتور محلی رایگان» انجام می‌شود (خوانش عکس روی خود سرور، بدون هیچ هزینه و بدون ارسال داده به سرویس بیرونی). اگر تحلیل هوشمند ابری هم می‌خواهید، یک کلید رایگان (OpenRouter یا Gemini یا Groq) در همین کارت ثبت کنید.",
      localReady: true,
    };
  }

  const first = details[0];
  return {
    ok: false,
    provider: providers[0].id,
    message: `هیچ سرویس ابری پاسخ نداد (${details.length} سرویس امتحان شد) — اما تحلیل آزمایش همچنان با موتور محلی رایگان کار می‌کند. جزئیات اولین خطا: ${first?.message ?? ""}`.slice(0, 400),
    hint: hintForError(first?.message ?? ""),
    details,
    localReady: true,
  };
}

function hintForError(raw: string): string | undefined {
  const m = raw.toLowerCase();
  if (m.includes("401") || m.includes("403") || m.includes("unauthorized") || m.includes("invalid") || m.includes("api key"))
    return "کلید API نامعتبر است — کلید را دوباره از پنل همان سرویس بردارید و همین‌جا ثبت کنید.";
  if (m.includes("429") || m.includes("rate") || m.includes("quota"))
    return "سقف مصرف رایگان سرویس پر شده است — سرویس رایگان دیگری را امتحان کنید یا بعداً تلاش کنید؛ تحلیل محلی همیشه کار می‌کند.";
  if (m.includes("404") || m.includes("model"))
    return "هیچ‌کدام از نام‌های مدل این سرویس در دسترس نبود — فهرست مدل‌ها را با مستندات سرویس به‌روز کنید.";
  if (m.includes("abort") || m.includes("timeout") || m.includes("fetch") || m.includes("network"))
    return "اتصال شبکه به سرویس برقرار نشد — اینترنت سرور را بررسی کنید؛ تحلیل محلی به اینترنت نیاز ندارد.";
  return undefined;
}

/* ---------- سازگاری با کد قدیمی: تست فقط پل z.ai ---------- */
export async function aiDirectTest(): Promise<{ ok: boolean; message: string; hint?: string }> {
  const chain = await aiChainTest();
  return { ok: chain.ok, message: chain.message, hint: chain.hint };
}
