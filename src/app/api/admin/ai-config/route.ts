import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  AI_DIRECT_SETTING_KEYS,
  FREE_AI_SETTING_KEYS,
  DEFAULT_AI_DIRECT_BASE,
  DEFAULT_CHAT_MODEL,
  DEFAULT_VISION_MODEL,
  aiChainTest,
  getAIProviders,
  getAIDirectConfig,
} from "@/lib/ai-direct";
import { localOcrAvailable } from "@/lib/lab-ocr";

/* ============================================================
   پل هوش مصنوعی — مدیریت از پنل ادمین
   GET   /api/admin/ai-config          → وضعیت زنجیره + کلیدهای ماسک‌شده
   GET   /api/admin/ai-config?test=1   → تست اتصال واقعی کل زنجیره
   PUT   /api/admin/ai-config          → ذخیره کلیدها در جدول Setting
   سرویس‌ها: z.ai (پولی، اختیاری) + OpenRouter/Gemini/Groq (رایگان، اختیاری)
   بدون هیچ کلیدی هم «موتور محلی رایگان» تحلیل آزمایش را انجام می‌دهد.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

function maskKey(key: string): string {
  if (!key) return "";
  if (key.length <= 10) return "•".repeat(key.length);
  return `${key.slice(0, 6)}${"•".repeat(Math.min(18, key.length - 10))}${key.slice(-4)}`;
}

export async function GET(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    if (req.nextUrl.searchParams.get("test") === "1") {
      const result = await aiChainTest();
      return NextResponse.json(result, { headers: { "Cache-Control": "no-store, max-age=0" } });
    }
    const cfg = await getAIDirectConfig();
    const providers = await getAIProviders();
    const configured = (id: string) => providers.some((p) => p.id === id);
    return NextResponse.json(
      {
        providers: [
          {
            id: "zai",
            configured: configured("zai"),
            maskedKey: maskKey(cfg.apiKey),
            free: false,
            label: "z.ai (GLM)",
          },
          {
            id: "openrouter",
            configured: configured("openrouter"),
            maskedKey: maskKey(providers.find((p) => p.id === "openrouter")?.apiKey ?? ""),
            free: true,
            label: "OpenRouter",
          },
          {
            id: "gemini",
            configured: configured("gemini"),
            maskedKey: maskKey(providers.find((p) => p.id === "gemini")?.apiKey ?? ""),
            free: true,
            label: "Google Gemini",
          },
          {
            id: "groq",
            configured: configured("groq"),
            maskedKey: maskKey(providers.find((p) => p.id === "groq")?.apiKey ?? ""),
            free: true,
            label: "Groq",
          },
        ],
        localEngine: { available: localOcrAvailable() },
        /* فیلدهای قدیمی کارت z.ai — برای سازگاری رابط کاربری */
        configured: Boolean(cfg.apiKey),
        maskedKey: maskKey(cfg.apiKey),
        apiBase: cfg.apiBase,
        visionModel: cfg.visionModel,
        chatModel: cfg.chatModel,
        defaults: {
          apiBase: DEFAULT_AI_DIRECT_BASE,
          visionModel: DEFAULT_VISION_MODEL,
          chatModel: DEFAULT_CHAT_MODEL,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/ai-config error:", error);
    return NextResponse.json({ error: "خطا در خواندن پیکربندی هوش مصنوعی" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const entries: { key: string; value: string }[] = [];

    /* کلید z.ai — فقط اگر کاربر چیزی نوشته باشد عوض می‌شود */
    if (body.apiKey !== undefined) {
      const value = String(body.apiKey ?? "").trim();
      if (value) entries.push({ key: AI_DIRECT_SETTING_KEYS.apiKey, value });
    }
    if (body.apiBase !== undefined) {
      const value = String(body.apiBase ?? "").trim().replace(/\/+$/, "");
      entries.push({
        key: AI_DIRECT_SETTING_KEYS.apiBase,
        /* خالی = بازگشت به پیش‌فرض رسمی z.ai */
        value: value || DEFAULT_AI_DIRECT_BASE,
      });
    }
    const pushTrim = (settingKey: string, raw: unknown) => {
      if (raw === undefined) return;
      const value = String(raw ?? "").trim();
      if (value) entries.push({ key: settingKey, value });
    };
    pushTrim(AI_DIRECT_SETTING_KEYS.visionModel, body.visionModel);
    pushTrim(AI_DIRECT_SETTING_KEYS.chatModel, body.chatModel);
    /* کلیدهای سرویس‌های رایگان — خالی یعنی بدون تغییر */
    pushTrim(FREE_AI_SETTING_KEYS.openrouterKey, body.openrouterKey);
    pushTrim(FREE_AI_SETTING_KEYS.geminiKey, body.geminiKey);
    pushTrim(FREE_AI_SETTING_KEYS.groqKey, body.groqKey);

    for (const e of entries) {
      await db.setting.upsert({
        where: { key: e.key },
        update: { value: e.value },
        create: { key: e.key, value: e.value },
      });
    }
    return NextResponse.json({ ok: true, saved: entries.length });
  } catch (error) {
    console.error("PUT /api/admin/ai-config error:", error);
    return NextResponse.json({ error: "خطا در ذخیره پیکربندی هوش مصنوعی" }, { status: 500 });
  }
}
