import { NextRequest, NextResponse } from "next/server";
import { aiServiceMode, isCustomLLM } from "@/lib/ai";
import { aiChainTest, getAIProviders } from "@/lib/ai-direct";
import { localOcrAvailable } from "@/lib/lab-ocr";
import { weasyprintStatus } from "@/lib/pdf-engine";

/* مورد ۹: داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/ai-status
 * وضعیت سرویس هوش مصنوعی برای نمایش نشان «حالت هوشمند / حالت محلی» در رابط کاربری.
 *
 * GET /api/ai-status?probe=1  → آزمایش واقعیِ زنجیرهٔ کامل:
 *   ۱) سرویس‌های پیکربندی‌شده (z.ai یا رایگان‌ها: OpenRouter/Gemini/Groq)
 *   ۲) سرویس سفارشی env (LLM_*)
 *   ۳) موتور محلی رایگان (همیشه آماده)
 * خروجی: provider اصلی، وضعیت هر لایه، hint فارسی برای علت خطا.
 */
export async function GET(req: NextRequest) {
  const probe = req.nextUrl.searchParams.get("probe");

  if (probe === "1") {
    const started = Date.now();
    const chain = await aiChainTest();
    const providers = await getAIProviders();

    if (chain.ok && chain.provider !== "local") {
      return NextResponse.json(
        {
          provider: chain.provider,
          probe: "ok",
          ms: Date.now() - started,
          details: chain.details,
          note: `سرویس هوش مصنوعی ابری فعال است (${chain.provider}). بدون آن هم تحلیل با موتور محلی رایگان کار می‌کند.`,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    if (chain.ok && chain.provider === "local" && providers.length === 0) {
      return NextResponse.json(
        {
          provider: "local",
          probe: "ok",
          ms: Date.now() - started,
          localEngine: true,
          note: "هیچ کلید ابری ثبت نشده — تحلیل آزمایش با موتور محلی رایگان انجام می‌شود (بدون نیاز به کلید و بدون ارسال داده به سرویس بیرونی).",
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    /* سرویس‌های ابری شکست خوردند → موتور محلی */
    return NextResponse.json(
      {
        provider: "local",
        probe: "fallback-ok",
        ms: Date.now() - started,
        details: chain.details,
        primaryHint: chain.hint,
        note: "سرویس‌های ابری پاسخ ندادند؛ تحلیل آزمایش با موتور محلی رایگان ادامه می‌دهد و تجربه بیمار بدون وقفه است.",
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const providers = await getAIProviders();
  return NextResponse.json(
    {
      mode: aiServiceMode(),
      provider: providers.length ? providers[0].id : isCustomLLM() ? "custom" : "local",
      providers: providers.map((p) => p.id),
      /* موتور محلی همیشه در دسترس است — سایت هیچ‌وقت بی‌تحلیل نمی‌ماند */
      localEngine: localOcrAvailable(),
      /* مورد ۱۰: وضعیت موتور PDF (WeasyPrint) برای عیب‌یابی سریع صدور معرفی‌نامه/فاکتور */
      pdfEngine: weasyprintStatus(),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
