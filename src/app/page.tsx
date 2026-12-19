import { Suspense } from "react";
import { Dr247App } from "@/components/dr247-app";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { db } from "@/lib/db";
import { Loader2 } from "lucide-react";

/* صفحه باید در هر درخواست تازه بررسی شود — وضعیت حالت تعمیر هرگز کش نمی‌شود */
export const dynamic = "force-dynamic";

/* همان لینک مخفی پنل مدیریت (dr247-app.tsx) — تنها مسیری که در حالت تعمیر
   باز می‌ماند تا ادمین بتواند تعمیر را خاموش کند */
const ADMIN_PANEL_SECRETS = ["hq7mk", "admin"];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const view = typeof sp.view === "string" ? sp.view : "";
  const isAdminPanel = ADMIN_PANEL_SECRETS.includes(view);

  /* حالت تعمیر: همهٔ صفحه‌ها بسته می‌شوند؛ فقط پنل مدیریت (لینک مخفی ادمین)
     باز می‌ماند. اگر خواندن از دیتابیس خطا داشت، سایت عادی باز شود —
     خرابی دیتابیس نباید سایت را کلاً از دسترس خارج کند. */
  if (!isAdminPanel) {
    try {
      const row = await db.setting.findUnique({ where: { key: "maintenanceMode" } });
      if (row?.value === "1") {
        return <MaintenanceScreen />;
      }
    } catch (error) {
      console.error("maintenance check error:", error);
    }
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <Loader2 className="h-9 w-9 animate-spin text-primary" />
        </div>
      }
    >
      <Dr247App />
    </Suspense>
  );
}
