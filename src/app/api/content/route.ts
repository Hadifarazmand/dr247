/**
 * GET /api/content — محتوای عمومی سایت برای کلاینت (مورد ۱۱ب).
 *
 * قرارداد اطمینان: این مسیر «هرگز» ۵۰۰ نمی‌دهد و رندر صفحهٔ عمومی را نمی‌شکند.
 * حتی اگر دیتابیس در دسترس نباشد، نقشهٔ پیش‌فرضِ کد با کد ۲۰۰ برمی‌گردد —
 * Provider کلاینت هم در بدترین حالت نقشهٔ خالی می‌گیرد که یعنی همان پیش‌فرض‌ها.
 */
import { NextResponse } from "next/server";
import { getSiteContentMap } from "@/lib/site-content";
import { SITE_CONTENT_DEFAULTS } from "@/lib/site-content-defaults";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** نقشهٔ پیش‌فرض بدون دیتابیس — آخرین لایهٔ دفاعی fail-open */
function defaultsContent(): Record<string, string> {
  const content: Record<string, string> = {};
  for (const def of SITE_CONTENT_DEFAULTS) content[def.key] = def.value;
  return content;
}

export async function GET() {
  try {
    const content = await getSiteContentMap();
    return NextResponse.json(
      { content },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    /* fail-open — حتی خرابی غیرمنتظره هم پیش‌فرض‌ها را با ۲۰۰ برمی‌گرداند */
    console.error("GET /api/content error:", error);
    return NextResponse.json(
      { content: defaultsContent() },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
