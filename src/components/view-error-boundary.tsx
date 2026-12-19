"use client";

/* ============================================================
   مرز خطای هر صفحه (تغییر ۹ کاربر) — «روانکاوی باز نمی‌شود»
   ----------------------------------------------------------------
   اگر یک صفحه به هر دلیل (کش قدیمی، خطای شبکه لحظه‌ای، دادهٔ
   ناسازگار) هنگام رندر خطا بدهد، دیگر کل سایت سیاه نمی‌شود؛ فقط
   همان صفحه با یک کارت دوستانه «بارگذاری دوباره» جایگزین می‌شود و
   سربرگ/منو/بقیهٔ صفحات کاملاً سالم می‌مانند. خطاهای «لود نشدن فایل
   JS» (ChunkLoadError) بعد از آپدیت، یک‌بار خودکار رفرش سخت می‌شوند
   تا کاربر بدون کلیک به نسخهٔ تازه برسد.
   ============================================================ */

import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children: ReactNode;
  /** نام صفحه برای پیام فارسی دقیق‌تر */
  label?: string;
}

interface State {
  error: Error | null;
}

/** آیا خطا از جنس «فایل JS قدیمی/لود نشدنی» است؟ این‌ها با یک رفرش سخت حل می‌شوند */
function isChunkError(e: Error | null): boolean {
  if (!e) return false;
  const m = `${e.name} ${e.message}`.toLowerCase();
  return (
    m.includes("chunkloaderror") ||
    m.includes("loading chunk") ||
    m.includes("failed to fetch dynamically") ||
    m.includes("importing a module script failed")
  );
}

/** یک‌بار در هر نشست رفرش سخت خودکار — تا حلقهٔ رفرش بی‌نهایت نشود */
function shouldAutoReload(): boolean {
  try {
    const KEY = "dr247_view_reload";
    const last = Number(sessionStorage.getItem(KEY) ?? "0");
    if (Date.now() - last < 20_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

export class ViewErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`ViewErrorBoundary [${this.props.label ?? "view"}]:`, error, info.componentStack);
    if (isChunkError(error) && shouldAutoReload()) {
      setTimeout(() => window.location.reload(), 300);
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
          <AlertTriangle className="h-8 w-8" />
        </span>
        <p className="text-lg font-black">
          این بخش از سایت موقتاً نتوانست اجرا شود
        </p>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          {this.props.label ? `صفحهٔ «${this.props.label}» با مشکل مواجه شد.` : "این صفحه با مشکل مواجه شد."}{" "}
          معمولاً یک بارگذاری دوباره ساده مشکل را حل می‌کند.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mx-auto mt-5 flex items-center gap-2 rounded-full bg-gradient-to-l from-teal-600 to-emerald-500 px-6 py-3 text-sm font-black text-white shadow-lg shadow-teal-500/30 transition-transform hover:scale-105 active:scale-95"
        >
          <RefreshCw className="h-4 w-4" />
          بارگذاری دوباره
        </button>
      </div>
    );
  }
}
