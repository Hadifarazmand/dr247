"use client";

/* ============================================================
   دروازهٔ خدمات سایت — دکتر۲۴۷ (خواست صاحب سایت)
   ----------------------------------------------------------------
   ادمین در پنل مدیریت هر خدمت را فعال/غیرفعال می‌کند:
   • خدمتِ خاموش در منو، کارت‌های دسترسی سریع و همه‌جای سایت با
     نشان «به‌زودی» دیده می‌شود تا کاربر بفهمد خدمت در حال بررسی
     و فعال‌سازی است.
   • ورود مستقیم با لینک عمیق (?view=…) هم به صفحهٔ زیبای
     «به‌زودی» می‌رسد — هیچ مسیر بای‌پاسی وجود ندارد.
   • در خطای شبکه همهٔ خدمات فعال فرض می‌شوند تا سایت نشکند.
   ============================================================ */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Clock3, Hammer, ShieldCheck } from "lucide-react";
import { publicFetch } from "@/lib/api-client";
import { SERVICE_CATALOG, serviceKeyOfView } from "@/lib/service-catalog";
import { useAppNav } from "@/components/app-nav";

export interface ServicesState {
  /** نقشهٔ کلید خدمت → فعال؟ */
  map: Record<string, boolean>;
  /** خدمتِ ویو فعال است؟ (ویوهای غیرخدمتی همیشه true) */
  isEnabled: (view: string) => boolean;
  /** تعریف خدمت از فهرست رسمی */
  serviceOf: (view: string) => { key: string; label: string } | undefined;
  loading: boolean;
  refresh: () => void;
}

const ServicesContext = createContext<ServicesState>({
  map: {},
  isEnabled: () => true,
  serviceOf: () => undefined,
  loading: true,
  refresh: () => {},
});

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const [map, setMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    publicFetch<{ services: Record<string, boolean> }>("/api/services")
      .then((r) => {
        if (alive) setMap(r.services ?? {});
      })
      .catch(() => {
        if (alive) setMap({});
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  const value = useMemo<ServicesState>(() => {
    const isEnabled = (view: string) => {
      const key = serviceKeyOfView(view);
      if (!key) return true; /* ویوهای غیرخدمتی همیشه آزادند */
      const v = map[key];
      return v === undefined ? true : Boolean(v); /* بی‌رکورد = فعال */
    };
    const serviceOf = (view: string) => {
      const key = serviceKeyOfView(view);
      if (!key) return undefined;
      const def = SERVICE_CATALOG.find((s) => s.key === key);
      return def ? { key: def.key, label: def.label } : undefined;
    };
    return { map, isEnabled, serviceOf, loading, refresh };
  }, [map, loading, refresh]);

  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices(): ServicesState {
  return useContext(ServicesContext);
}

/* ============================================================
   صفحهٔ «به‌زودی» — وقتی خدمتی توسط ادمین غیرفعال شده باشد،
   کاربر با لینک مستقیم یا منو به این صفحهٔ زیبا می‌رسد.
   ============================================================ */
export function ComingSoonView({ label }: { label: string }) {
  const nav = useAppNav();
  return (
    <div className="relative mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-10 text-center sm:px-6">
      {/* هاله‌های تزئینی پس‌زمینه */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <div className="absolute right-[10%] top-10 h-48 w-48 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="absolute bottom-10 left-[12%] h-44 w-44 rounded-full bg-teal-400/15 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full overflow-hidden rounded-[2rem] border border-amber-500/25 bg-card p-8 shadow-xl shadow-amber-500/10 sm:p-12"
      >
        {/* الگوی نقطه‌چین */}
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
            backgroundSize: "16px 16px",
          }}
          aria-hidden
        />

        <div className="relative">
          {/* آیکون ساعت شناور با حلقهٔ پالس */}
          <div className="relative mx-auto mb-6 h-24 w-24">
            <motion.span
              className="absolute inset-0 rounded-full bg-amber-400/25"
              animate={{ scale: [1, 1.35, 1], opacity: [0.55, 0, 0.55] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              aria-hidden
            />
            <motion.span
              animate={{ y: [0, -5, 0], rotate: [0, 4, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              className="relative flex h-24 w-24 items-center justify-center rounded-[1.8rem] bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/40 ring-4 ring-amber-400/25"
            >
              <Clock3 className="h-11 w-11" />
            </motion.span>
          </div>

          {/* عنوان «به‌زودی» */}
          <motion.h1
            animate={{ scale: [1, 1.02, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="mb-2 bg-gradient-to-l from-amber-500 via-orange-500 to-amber-500 bg-clip-text text-4xl font-black leading-[1.4] text-transparent sm:text-5xl"
          >
            به‌زودی
          </motion.h1>
          <p className="text-base font-black">{label}</p>
          <p className="mx-auto mt-4 max-w-md text-sm font-semibold leading-8 text-muted-foreground">
            این خدمت در حال بررسی و فعال‌سازی است و به‌زودی در دسترس شما قرار می‌گیرد — از صبر و همراهی شما سپاسگزاریم.
          </p>

          {/* نشان‌های وضعیت */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3.5 py-1.5 text-[11px] font-black text-teal-600 dark:text-teal-300">
              <Hammer className="h-3.5 w-3.5" />
              در حال آماده‌سازی
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1.5 text-[11px] font-black text-sky-600 dark:text-sky-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              با تایید مدیر سامانه فعال می‌شود
            </span>
          </div>

          {/* بازگشت به خانه */}
          <button
            type="button"
            onClick={() => nav.navigate("home")}
            className="group mx-auto mt-8 inline-flex items-center gap-2 rounded-full border-2 border-primary/50 bg-card px-6 py-2.5 text-sm font-black text-primary shadow-sm transition-all duration-300 hover:border-primary hover:bg-primary hover:text-white hover:shadow-lg hover:shadow-primary/30"
          >
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            بازگشت به صفحهٔ اصلی
          </button>
        </div>
      </motion.div>
    </div>
  );
}
