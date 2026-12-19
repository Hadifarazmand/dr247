"use client";

/* ============================================================
   آخرین مرز خطا — حتی اگر خود چیدمان اصلی (layout) دچار خطا شود،
   کاربر این صفحهٔ فارسی را می‌بیند نه پیام انگلیسی مرگ سایت.
   چون layout از کار افتاده، این کامپوننت <html> و <body> خودش را دارد.
   ============================================================ */

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  /* خطای chunk/کش قدیمی بعد از آپدیت → رفرش خودکار یک‌بار (مثل error.tsx) */
  useEffect(() => {
    const m = `${error.name} ${error.message}`.toLowerCase();
    if (
      m.includes("chunk") ||
      m.includes("failed to fetch") ||
      m.includes("module script")
    ) {
      try {
        const key = "dr247_auto_reload";
        const last = Number(sessionStorage.getItem(key) ?? "0");
        if (Date.now() - last > 20_000) {
          sessionStorage.setItem(key, String(Date.now()));
          setTimeout(() => location.reload(), 800);
        }
      } catch {
        /* ignore */
      }
    }
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "18px",
          background: "#f5fbfa",
          color: "#0f172a",
          fontFamily: "Vazirmatn, Tahoma, sans-serif",
          textAlign: "center",
          padding: "24px",
        }}
      >
        <span
          style={{
            display: "flex",
            height: 64,
            width: 64,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
            background: "rgba(245,158,11,0.12)",
            color: "#d97706",
          }}
        >
          <AlertTriangle style={{ height: 30, width: 30 }} />
        </span>
        <h1 style={{ fontSize: 20, fontWeight: 900, margin: 0 }}>اتصال سایت برقرار نشد</h1>
        <p style={{ fontSize: 14, lineHeight: 2, color: "#475569", maxWidth: 420, margin: 0 }}>
          یک خطای لحظه‌ای مانع اجرای سایت شد. با دکمهٔ زیر دوباره بارگذاری کن؛
          اگر باز درست نشد، چند لحظه بعد تلاش کن یا از اینترنت دیگری استفاده کن.
        </p>
        <button
          onClick={reset}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            border: "none",
            borderRadius: 999,
            background: "#0d9488",
            color: "#fff",
            fontSize: 14,
            fontWeight: 800,
            padding: "10px 22px",
            cursor: "pointer",
          }}
        >
          <RefreshCw style={{ height: 16, width: 16 }} />
          بارگذاری مجدد دکتر ۲۴۷
        </button>
      </body>
    </html>
  );
}
