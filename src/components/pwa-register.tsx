"use client";

/* ============================================================
   PwaRegister — قابلیت اپ‌شدن سایت + مانیفست اختصاصی هر پنل
   (مورد ۱۱ و ۱۳ کاربر):
   ۱) ثبت Service Worker برای نصب‌شدن سایت به‌عنوان اپلیکیشن (PWA)
      و کارکردن بهتر در شبکه ضعیف (پوستهٔ سایت از کش می‌آید)
   ۲) وقتی کاربر داخل پنل ادمین/پزشک/حسابدار/روانشناس است، لینک مانیفست
      صفحه به مانیفست همان پنل عوض می‌شود؛ بنابراین «Add to Home Screen»
      روی همان لینک پنل، همان پنل را باز می‌کند — نه صفحهٔ اصلی سایت را.
   ۳) رنگ نوار مرورگر (theme-color) هم در هر پنل به رنگ همان پنل تغییر می‌کند.
   ============================================================ */

import { useEffect } from "react";

/* پنل → مانیفست اختصاصی + رنگ نوار مرورگر */
const PANEL_PWA: Record<string, { manifest: string; color: string }> = {
  admin: { manifest: "/panel-manifest/admin", color: "#7c3aed" },
  "doctor-auth": { manifest: "/panel-manifest/doctor", color: "#4f46e5" },
  "doctor-dashboard": { manifest: "/panel-manifest/doctor", color: "#4f46e5" },
  accountant: { manifest: "/panel-manifest/accountant", color: "#d97706" },
  "psych-dashboard": { manifest: "/panel-manifest/psych", color: "#c026d3" },
  "psych-room": { manifest: "/panel-manifest/psych", color: "#c026d3" },
};

/* رنگ‌های پیش‌فرض سایت — با خروج از پنل برمی‌گردند */
const DEFAULT_COLORS = [
  { media: "(prefers-color-scheme: light)", color: "#f5fbfa" },
  { media: "(prefers-color-scheme: dark)", color: "#0c1519" },
];

export function PwaRegister({ view }: { view: string }) {
  /* ثبت سرویس‌ورکر — فقط یک بار */
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* نصب SW اختیاری است — سایت بدون آن هم کامل کار می‌کند */
      });
    };
    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  /* مانیفست + رنگ نوار مرورگر متناسب با پنل فعلی */
  useEffect(() => {
    try {
      const conf = PANEL_PWA[view];
      /* --- لینک مانیفست --- */
      let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "manifest";
        document.head.appendChild(link);
      }
      link.href = conf ? conf.manifest : "/manifest.webmanifest";

      /* --- رنگ نوار مرورگر --- */
      const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
      metas.forEach((meta, i) => {
        if (conf) {
          /* داخل پنل — رنگ اختصاصی پنل برای همهٔ حالت‌ها */
          meta.removeAttribute("media");
          meta.content = conf.color;
        } else if (DEFAULT_COLORS[i]) {
          meta.media = DEFAULT_COLORS[i].media;
          meta.content = DEFAULT_COLORS[i].color;
        }
      });
      if (conf && metas.length === 0) {
        const m = document.createElement("meta");
        m.name = "theme-color";
        m.content = conf.color;
        document.head.appendChild(m);
      }
    } catch {
      /* بدون خطا */
    }
  }, [view]);

  return null;
}
