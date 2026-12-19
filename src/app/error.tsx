"use client";

/* ============================================================
   مرز خطای سمت کاربر — به‌جای صفحهٔ سیاه «Application error»،
   یک پیام فارسی دوستانه با بازیابی خودکار.

   ریشه‌های «این بخش از سایت موقتاً نتوانست اجرا شود» که کاربر روی
   لپ‌تاپ می‌دید — هر دو همین‌جا به‌صورت خودکار حل می‌شوند:
   ۱) بعد از هر آپدیت سایت، فایل‌های JS قدیمی حذف می‌شوند؛ اگر مرورگر
      هنوز نسخهٔ قبل را کش کرده باشد، لود chunk شکست می‌خورد.
      → خطاهای ChunkLoadError/شبکه‌ای یک‌بار خودکار «رفرش سخت» می‌شوند
        (با فلگ نشست تا حلقهٔ رفرش بی‌پایان درنیاید).
   ۲) وقتی سرور موقتاً ری‌استارت می‌شود، تب باز مانده با خطا مواجه می‌شود.
      → این صفحه هر ۲ ثانیه یک پینگ کوچک می‌زند؛ به‌محض درست‌شدن سرور،
        خودکار و بدون کلیک به سایت برمی‌گردد.
   ============================================================ */

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw, RotateCcw, WifiOff } from "lucide-react";

/* شناسایی خطای «لود نشدن فایل JS» یا «قطع شبکه» — این دو کلاس قابل بازیابی خودکارند */
function isRecoverable(error: Error): boolean {
  const m = `${error.name} ${error.message}`.toLowerCase();
  return (
    m.includes("chunkloaderror") ||
    m.includes("loading chunk") ||
    m.includes("failed to fetch dynamically") ||
    m.includes("importing a module script failed") ||
    m.includes("failed to fetch") ||
    m.includes("networkerror") ||
    m.includes("load failed") ||
    m.includes("network request failed")
  );
}

/** رفرش سخت یک‌بار در هر نشست — فلگ بعد از ۲۰ ثانیه منقضی می‌شود تا اگر
    بعداً دوباره خطای مشابه آمد، دوباره اجازهٔ رفرش خودکار داشته باشیم */
function shouldAutoReload(): boolean {
  try {
    const key = "dr247_auto_reload";
    const last = Number(sessionStorage.getItem(key) ?? "0");
    const now = Date.now();
    if (now - last < 20_000) return false; /* همین چند لحظه پیش رفرش کردیم — دوباره نکن */
    sessionStorage.setItem(key, String(now));
    return true;
  } catch {
    return false; /* بدون sessionStorage هم چیزی را خراب نمی‌کنیم */
  }
}

export default function ErrorBoundaryScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [autoRecovering, setAutoRecovering] = useState(false);
  const [serverBack, setServerBack] = useState(false);

  const recoverable = isRecoverable(error);

  useEffect(() => {
    /* خطا برای رفع اشکال در کنسول ثبت می‌شود */
    console.error("[Dr247] client error boundary:", error);

    /* ---------- بازیابی خودکار ۱: خطای chunk/کش قدیمی → رفرش سخت یک‌بار ---------- */
    if (recoverable && shouldAutoReload()) {
      setAutoRecovering(true);
      /* یک فرصت کوتاه برای پینگ: اگر سرور زنده است، رفرش نسخهٔ تازه را می‌گیرد */
      const t = setTimeout(() => {
        try {
          location.reload();
        } catch {
          location.href = "/";
        }
      }, 800);
      return () => clearTimeout(t);
    }

    /* ---------- بازیابی خودکار ۲: سرور ری‌استارت شده — منتظر برگشتنش می‌مانیم ----------
       هر ۲ ثانیه پینگ کوچک؛ به‌محض جواب، بدون کلیک کاربر به سایت برمی‌گردیم */
    if (!recoverable) return;
    let alive = true;
    const ping = async () => {
      try {
        const res = await fetch("/api/stats?ping=1", { cache: "no-store" });
        if (res.ok && alive) setServerBack(true);
      } catch {
        /* سرور هنوز پایین است — پینگ بعدی */
      }
    };
    const interval = setInterval(ping, 2_000);
    void ping();
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [error, recoverable]);

  /* سرور برگشت → با تأخیر کوتاه مرز خطا را ریست می‌کنیم تا React دوباره سوار شود */
  useEffect(() => {
    if (!serverBack) return;
    const t = setTimeout(() => {
      try {
        reset();
      } catch {
        location.href = "/";
      }
    }, 600);
    return () => clearTimeout(t);
  }, [serverBack, reset]);

  /* ---------- حالت ۱: بازیابی خودکار جریان دارد ---------- */
  if (autoRecovering || serverBack) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-6 text-center" dir="rtl">
        <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-lg shadow-teal-500/30">
          <Loader2 className="h-8 w-8 animate-spin" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-lg font-black text-foreground">
            {serverBack ? "اتصال برقرار شد — در حال بازگشت به سایت…" : "در حال بارگذاری نسخهٔ تازهٔ سایت…"}
          </h1>
          <p className="max-w-md text-sm leading-7 text-muted-foreground">
            چند لحظه صبر کن؛ این کار خودکار انجام می‌شود و هیچ داده‌ای از دست نمی‌رود.
          </p>
        </div>
      </div>
    );
  }

  /* ---------- حالت ۲: نمایش پیام دوستانه با دکمه‌ها ---------- */
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center" dir="rtl">
      <span className="flex h-16 w-16 items-center justify-center rounded-3xl border border-amber-300 bg-amber-500/10 text-amber-600 dark:text-amber-300">
        {recoverable ? <WifiOff className="h-8 w-8" /> : <AlertTriangle className="h-8 w-8" />}
      </span>
      <div className="space-y-2">
        <h1 className="text-xl font-black text-foreground">مشکل کوچکی پیش آمد</h1>
        <p className="max-w-md text-sm leading-7 text-muted-foreground">
          {recoverable
            ? "ارتباط با سایت لحظه‌ای قطع شد — معمولاً ری‌استارت موقت سرور یا اینترنت است. داده‌های شما سالم است؛ همین که اتصال برگردد خودکار به سایت برمی‌گردی (هر چند ثانیه خودمان چک می‌کنیم)."
            : "این بخش از سایت موقتاً نتوانست اجرا شود — معمولاً ناتوانی لحظه‌ای اینترنت یا کشِ قدیمی مرورگر است. نگران نباش؛ داده‌های شما سالم است."}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => {
            try {
              reset();
            } catch {
              location.href = "/";
            }
          }}
          className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-white shadow transition hover:opacity-90"
        >
          <RotateCcw className="h-4 w-4" />
          تلاش دوباره
        </button>
        <button
          onClick={() => {
            /* بارگذاری سخت صفحه — کش خراب را هم دور می‌زند */
            try { location.reload(); } catch { location.href = "/"; }
          }}
          className="flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-5 py-2.5 text-sm font-bold text-primary transition hover:bg-primary/10"
        >
          <RefreshCw className="h-4 w-4" />
          بارگذاری مجدد سایت
        </button>
        <button
          onClick={() => { location.href = "/"; }}
          className="rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:underline"
        >
          رفتن به صفحهٔ اصلی
        </button>
      </div>
      {recoverable && (
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-600 dark:text-teal-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          در پس‌زمینه در حال چک‌کردن اتصال هستیم…
        </p>
      )}
    </div>
  );
}
