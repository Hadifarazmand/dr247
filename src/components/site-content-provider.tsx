"use client";

/**
 * فراهم‌کنندهٔ محتوای سایت (مورد ۱۱ب) — کلاینت.
 *
 * یک‌بار در اولین رندرِ سمت کلاینت /api/content را می‌خواند و نقشهٔ override ها
 * را در Context می‌گذارد. رندر اولیه هیچ‌وقت مسدود نمی‌شود: بچه‌ها بلافاصله با
 * نقشهٔ خالی رندر می‌شوند که یعنی «پیش‌فرض‌های کد»، و بعد از رسیدن پاسخ متن‌ها
 * به‌صورت نرم جایگزین می‌شوند (هیچ وابستگی به سرعت این fetch برای نمایش نیست).
 *
 * fail-open کامل: خطای شبکه/سرور → نقشهٔ خالی → همان پیش‌فرض‌های کد نمایش داده می‌شوند.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SITE_CONTENT_DEFAULTS } from "@/lib/site-content-defaults";

const SiteContentContext = createContext<Record<string, string>>({});

/* نقشهٔ تعریف‌ها برای تشخیص kind کلیدها در سمت کلاینت (رجیستری بدون وابستگی سرور است) */
const DEF_BY_KEY = new Map(SITE_CONTENT_DEFAULTS.map((def) => [def.key, def]));

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [map, setMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    fetch("/api/content", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (!alive) return;
        const content = (data as { content?: unknown } | null)?.content;
        if (content && typeof content === "object" && !Array.isArray(content)) {
          const clean: Record<string, string> = {};
          for (const [k, v] of Object.entries(content as Record<string, unknown>)) {
            if (typeof v === "string") clean[k] = v;
          }
          setMap(clean);
        }
        /* پاسخ نامعتبر → همان نقشهٔ خالی (پیش‌فرض‌های کد) می‌ماند */
      })
      .catch(() => {
        /* fail-open — خطای شبکه/سرور نادیده گرفته می‌شود؛ نقشهٔ خالی = پیش‌فرض‌های کد */
      });
    return () => {
      alive = false;
    };
  }, []);

  return <SiteContentContext.Provider value={map}>{children}</SiteContentContext.Provider>;
}

/**
 * هوک خواندن متنِ محتوا: مقدار override را برمی‌گرداند اگر در نقشه هست،
 * وگرنه fallback کدِ خودِ کامپوننت (پارامتر دوم).
 * کلیدهای toggle فقط در حالت «روشن» مقدار می‌دهند؛ «خاموش» → رشتهٔ خالی (مخفی).
 * کامپوننت‌ها باید رشتهٔ خالی را محترمانه مدیریت کنند (مثلاً شرط رندر).
 */
export function useSiteContent(): (key: string, fallback?: string) => string {
  const map = useContext(SiteContentContext);
  return useCallback(
    (key: string, fallback?: string) => {
      if (!(key in map)) return fallback ?? "";
      const value = map[key];
      if (DEF_BY_KEY.get(key)?.kind === "toggle") {
        return value === "on" ? "on" : "";
      }
      /* متن override شده — حتی رشتهٔ خالی عمدیِ ادمین (مثل homeNote) معتبر است */
      return value;
    },
    [map]
  );
}

/**
 * هوک پرچم نمایش بخش‌ها/عناصر: اگر رکوردی برای کلید باشد مقدارش تعیین‌کننده است
 * (فقط "on" یعنی true)؛ اگر رکوردی نباشد پیش‌فرض کامپوننت (defaultOn) اعمال می‌شود.
 */
export function useSiteContentFlag(key: string, defaultOn = true): boolean {
  const map = useContext(SiteContentContext);
  return useMemo(() => {
    if (key in map) return map[key] === "on";
    return defaultOn;
  }, [map, key, defaultOn]);
}
