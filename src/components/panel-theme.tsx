"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
   مورد ۱۱/۱۲ — تم مستقل هر پنل (پزشک / ادمین / حسابدار)
   - تم پیش‌فرض کل سایت برای همه «روشن» است؛ بیمار خودش دستی تم را تاریک می‌کند.
   - هر پنل تم مخصوص خودش را دارد و از بقیه مستقل است:
     کلید ذخیره‌سازی جدا: dr247-panel-theme-{doctor|admin|accountant}
   - مکانیزم: هنگام ورود به پنل، کلاس dark بر اساس تمِ همان پنل روی <html>
     اعمال می‌شود و هنگام خروج از پنل، تمِ قبلی سایت دقیقاً برمی‌گردد —
     بنابراین تم پنل‌ها هیچ‌وقت با تم بخش بیماران قاطی نمی‌شود.
   ============================================================ */

export type PanelKey = "doctor" | "admin" | "accountant" | "psychologist";

function storageKey(panel: PanelKey): string {
  return `dr247-panel-theme-${panel}`;
}

function readPanelTheme(panel: PanelKey): "light" | "dark" {
  try {
    return localStorage.getItem(storageKey(panel)) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyDarkClass(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
}

/** کنترلر تم پنل — داخل هر پنل مونت می‌شود؛ هنگام خروج تم سایت را برمی‌گرداند */
export function PanelThemeController({ panel }: { panel: PanelKey }) {
  useEffect(() => {
    /* تم قبلی سایت را نگه می‌داریم تا هنگام خروج دقیقاً برقرار شود */
    const root = document.documentElement;
    const siteThemeWasDark = root.classList.contains("dark");
    applyDarkClass(readPanelTheme(panel) === "dark");
    return () => applyDarkClass(siteThemeWasDark);
  }, [panel]);
  return null;
}

/** دکمه تغییر تم مخصوص پنل — با انیمیشن چرخش نرم */
export function PanelThemeToggle({ panel, className }: { panel: PanelKey; className?: string }) {
  const [dark, setDark] = useState<boolean | null>(null);

  /* بعد از هیدرریشن، وضعیت واقعی از کلاس <html> خوانده می‌شود */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !(dark ?? readPanelTheme(panel) === "dark");
    try {
      localStorage.setItem(storageKey(panel), next ? "dark" : "light");
    } catch {
      /* ignore */
    }
    applyDarkClass(next);
    setDark(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "روشن کردن تم پنل" : "تاریک کردن تم پنل"}
      title={dark ? "تم روشن" : "تم تاریک"}
      className={cn(
        "relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-card text-foreground/70 transition-all duration-300 hover:border-primary/50 hover:bg-primary/10 hover:text-primary hover:shadow-md hover:shadow-primary/20 active:scale-90",
        className
      )}
    >
      <span
        className={cn(
          "absolute transition-all duration-500",
          dark ? "translate-y-0 rotate-0 opacity-100" : "-translate-y-8 rotate-90 opacity-0"
        )}
      >
        <Moon className="h-4.5 w-4.5" />
      </span>
      <span
        className={cn(
          "absolute transition-all duration-500",
          dark ? "translate-y-8 -rotate-90 opacity-0" : "translate-y-0 rotate-0 opacity-100"
        )}
      >
        <Sun className="h-4.5 w-4.5" />
      </span>
    </button>
  );
}
