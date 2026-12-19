/* ============================================================
   مورد ۶ب — محدودکننده نرخ ساده در حافظه برای نقاط حساس
   جلوی حملات brute-force روی ورودها و ارسال انبوه فرم‌ها را می‌گیرد.
   (برای استقرار چندنمونه‌ای می‌توان به Redis منتقل کرد — رابط همان است)
   ============================================================ */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/* پاکسازی دوره‌ای برای نشت حافظه */
let sweeper: ReturnType<typeof setInterval> | null = null;
function ensureSweep(): void {
  if (sweeper) return;
  sweeper = setInterval(() => {
    const now = Date.now();
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }, 60_000);
  if (typeof sweeper.unref === "function") sweeper.unref();
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSec: number;
}

/**
 * ثبت یک درخواست و بررسی سقف.
 * @param key شناسه یکتای محدودکننده (مثلاً `login:0912...` یا `login:ip`)
 * @param limit سقف تعداد درخواست در بازه
 * @param windowMs طول بازه به میلی‌ثانیه
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  ensureSweep();
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  b.count += 1;
  if (b.count > limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfterSec: 0 };
}

/** استخراج IP تقریبی از هدرها (برای کلید محدودکننده) */
export function requestIp(req: Request): string {
  try {
    const h = req.headers;
    return (
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-real-ip") ||
      "local"
    );
  } catch {
    return "local";
  }
}
