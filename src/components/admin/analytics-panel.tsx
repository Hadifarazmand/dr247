"use client";

/* ============================================================
   الزام ۱۰ — پنل «آمار بازدید سایت» داخل پنل مدیریت
   کاملاً خودکفا و کلاینت‌ساید: داده‌ها را از /api/admin/analytics
   می‌گیرد (کوکی نشست ادمین به‌صورت خودکار همراه درخواست است) و
   با سبک همین پنل ادمین (کارت‌های rounded-3xl، اعداد فارسی،
   تاریخ جلالی، گرادیان سبز-فیروزه‌ای) نمایش می‌دهد:
   - سه کارت خلاصه (کل بازدیدها / بازدید امروز / صفحات بازدیدشده)
   - تفکیک دستگاه‌ها با نوار افقی درصدی
   - نمودار ستونی روزانه (ساخته‌شده با div — بدون کتابخانهٔ نمودار)
     با کلیک روی هر ستون، جزئیات همان روز (dayDetail) لود می‌شود
   - جدول پربازدیدترین صفحات
   ============================================================ */

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  CalendarDays,
  Clock,
  Eye,
  Globe,
  ListChecks,
  Loader2,
  Monitor,
  MonitorSmartphone,
  MousePointerClick,
  RefreshCw,
  Smartphone,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toFaDigits } from "@/lib/types";
import { JALALI_MONTHS, dateKeyToJalali, jalaliLabel } from "@/lib/jalali";
import type { AnalyticsRange, AnalyticsResponse } from "@/lib/analytics-types";

/* ---------- گزینه‌های انتخاب بازه (بر حسب روز) ---------- */
const RANGE_OPTIONS: { label: string; value: AnalyticsRange }[] = [
  { label: "امروز", value: 1 },
  { label: "۷ روز", value: 7 },
  { label: "۳۰ روز", value: 30 },
  { label: "۹۰ روز", value: 90 },
];

/* ---------- متادیتای دستگاه‌ها: برچسب فارسی + آیکون + رنگ نوار ---------- */
const DEVICE_META: Record<string, { fa: string; icon: LucideIcon; bar: string; chip: string }> = {
  android: { fa: "اندروید", icon: Smartphone, bar: "bg-emerald-500", chip: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  iphone: { fa: "آیفون", icon: Smartphone, bar: "bg-teal-500", chip: "bg-teal-500/15 text-teal-600 dark:text-teal-400" },
  ipad: { fa: "آیپد", icon: Smartphone, bar: "bg-violet-500", chip: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  windows: { fa: "ویندوز", icon: Monitor, bar: "bg-amber-500", chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  mac: { fa: "مک", icon: Monitor, bar: "bg-rose-500", chip: "bg-rose-500/15 text-rose-600 dark:text-rose-400" },
  linux: { fa: "لینوکس", icon: Monitor, bar: "bg-cyan-500", chip: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400" },
  other: { fa: "سایر", icon: Monitor, bar: "bg-slate-400 dark:bg-slate-500", chip: "bg-slate-500/15 text-slate-600 dark:text-slate-400" },
};

/* ---------- عنوان فارسی منابع ورود — کلیدهای ناشناخته همان‌طور که هستند ---------- */
const REFERRER_TITLES: Record<string, string> = {
  direct: "ورود مستقیم (تایپ آدرس/بوکمارک)",
  internal: "داخل سایت (جابه‌جایی بین صفحات)",
};

/* ---------- برچسب فارسی منبع ورود ---------- */
function referrerTitle(ref: string): string {
  if (REFERRER_TITLES[ref]) return REFERRER_TITLES[ref];
  return `ورود از ${ref}`;
}

/* ---------- عنوان فارسی صفحات — کلیدهای ناشناخته همان‌طور که هستند نشان داده می‌شوند ---------- */
const VIEW_TITLES: Record<string, string> = {
  home: "صفحهٔ اصلی",
  "online-visit": "ویزیت آنلاین",
  lab: "تحلیل آزمایش",
  "med-order": "خرید دارو",
  doctors: "پزشکان",
  "symptom-guide": "راهنمای علائم",
  triage: "پذیرش هوشمند",
  "specialty-doctors": "پزشکان تخصص",
  articles: "مقالات",
  about: "دربارهٔ ما",
  tips: "نکات آموزشی",
  counseling: "مشاوره روانشناسی",
  breathing: "تمرین تنفس",
  bmi: "محاسبه BMI",
  track: "پیگیری",
  pharmacy: "داروخانه",
  nursing: "پرستاری در منزل",
  "home-services": "خدمات در منزل",
  verify: "تایید اسناد",
  documents: "اسناد",
  "med-order-track": "پیگیری سفارش دارو",
  feedback: "بازخورد",
  partner: "همکاری",
  account: "حساب کاربری",
};

/* ---------- helperهای محاسبه و قالب‌بندی ---------- */

/** درصد با یک رقم اعشار — برای نوارها و برچسب‌ها */
function percent(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

/** جمع‌زدن روزهای میلادی در UTC (ظهر UTC) — مصون از منطقهٔ زمانی مرورگر و DST */
function addDaysUtc(key: string, add: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  dt.setUTCDate(dt.getUTCDate() + add);
  return dt.toISOString().slice(0, 10);
}

/** برچسب کوتاه جلالی مثل «۲۳ آذر» از کلید میلادی yyyy-mm-dd */
function jalaliShort(key: string): string {
  const [, jm, jd] = dateKeyToJalali(key);
  return `${toFaDigits(jd)} ${JALALI_MONTHS[jm - 1]}`;
}

/** عنوان فارسی صفحه — کلید ناشناخته بدون تغییر برگردانده می‌شود */
function viewTitle(view: string): string {
  return VIEW_TITLES[view] ?? view;
}

/** متادیتای دستگاه — کلید ناشناخته با برچسب خودِ کلید و رنگ خنثی نمایش داده می‌شود */
function deviceMeta(key: string): { fa: string; icon: LucideIcon; bar: string; chip: string } {
  return (
    DEVICE_META[key] ?? {
      fa: key,
      icon: Monitor,
      bar: "bg-slate-400 dark:bg-slate-500",
      chip: "bg-slate-500/15 text-slate-600 dark:text-slate-400",
    }
  );
}

export function AnalyticsPanel() {
  /* ---------- وضعیت‌های پنل ---------- */
  const [days, setDays] = useState<AnalyticsRange>(7);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0); // برای دکمهٔ «به‌روزرسانی» دستی

  /* ---------- دریافت داده از API ادمین ----------
     fetch ساده با same-origin: کوکی نشست ادمین خودکار ارسال می‌شود؛
     cache: no-store تضمین می‌کند آمار همیشه زنده باشد.
     با تغییر بازه یا روز انتخاب‌شده، دوباره فراخوانی می‌شود. */
  useEffect(() => {
    let alive = true;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ days: String(days) });
        if (selectedDate) params.set("date", selectedDate);
        const res = await fetch(`/api/admin/analytics?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || "خطا در دریافت آمار بازدید");
        }
        const j = (await res.json()) as AnalyticsResponse;
        if (!alive) return;
        setData(j);
      } catch (e) {
        if (!alive) return;
        setData(null);
        setError(e instanceof Error ? e.message : "خطا در دریافت آمار بازدید");
      } finally {
        if (alive) setLoading(false);
      }
    };
    void run();
    return () => {
      alive = false; // جلوگیری از به‌روزرسانی state بعد از unmount
    };
  }, [days, selectedDate, reloadTick]);

  /* ---------- سری کامل روزهای بازه (روزهای بدون بازدید = صفر) ----------
     پاسخ API فقط روزهای دارای رکورد را دارد؛ برای نمودار یکنواخت،
     کل بازه از range.until..range.from پر می‌شود */
  const chart = useMemo(() => {
    if (!data) return null;
    const counts = new Map<string, number>(data.byDay.map((d) => [d.day, d.count] as [string, number]));
    const list: { day: string; count: number }[] = [];
    for (let i = 0; i < data.range.days; i++) {
      const key = addDaysUtc(data.range.from, i);
      list.push({ day: key, count: counts.get(key) ?? 0 });
    }
    const max = Math.max(1, ...list.map((d) => d.count));
    return { list, max };
  }, [data]);

  /* مقادیر کمکی — قبل از JSX استخراج شده‌اند تا داخل callbackها هم امن باشند */
  const todayCount = data ? (data.byDay.find((d) => d.day === data.range.to)?.count ?? 0) : 0;
  const rangeTo = data ? data.range.to : "";
  const maxCount = chart ? chart.max : 1;
  const detail = data?.dayDetail ?? null;

  /* ---------- رفتارها ---------- */
  function changeRange(v: AnalyticsRange) {
    if (v === days) return;
    setSelectedDate(null); // تغییر بازه، روز انتخاب‌شده را هم پاک می‌کند
    setDays(v);
  }

  /* کلیک روی ستون نمودار — جزئیات همان روز لود/بسته می‌شود */
  function toggleDay(dayKey: string) {
    setSelectedDate((cur) => (cur === dayKey ? null : dayKey));
  }

  return (
    <section dir="rtl" aria-label="آمار بازدید سایت" className="ring-card rounded-3xl border bg-card p-5">
      {/* ---------- سرصفحه: عنوان + انتخاب بازه + به‌روزرسانی ---------- */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-black">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white">
              <BarChart3 className="h-5 w-5" />
            </span>
            آمار بازدید سایت
            {loading && data && <Loader2 className="h-4 w-4 animate-spin text-teal-500" />}
          </h3>
          <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
            بازدید صفحات عمومی سایت به تفکیک روز، دستگاه و صفحه
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {/* دکمهٔ به‌روزرسانی دستی */}
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            aria-label="به‌روزرسانی آمار"
            className="flex h-9 w-9 items-center justify-center rounded-xl border bg-card text-muted-foreground transition-colors hover:border-teal-400/60 hover:text-teal-600"
          >
            <RefreshCw className={cn("h-4 w-4", loading && data && "animate-spin")} />
          </button>
          {/* انتخاب بازه — دکمه‌های پشت‌سرهم */}
          <div className="flex items-center gap-1 rounded-2xl border bg-muted/40 p-1">
            {RANGE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => changeRange(o.value)}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-[11px] font-black transition-all",
                  days === o.value
                    ? "bg-primary text-primary-foreground shadow"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {data ? (
        <>
          {/* ---------- شش کارت خلاصه ---------- */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 sm:gap-3">
            {[
              { label: "کل بازدیدها", value: data.total, icon: Eye, tint: "bg-teal-500/15 text-teal-600 dark:text-teal-400" },
              { label: "بازدیدکنندهٔ یکتا", value: data.uniqueVisitors, icon: Users, tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
              { label: "بازدید امروز", value: todayCount, icon: TrendingUp, tint: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400" },
              { label: "میانگین روزانه", value: data.avgPerDay, icon: BarChart3, tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400", decimal: true },
              { label: "جدید / بازگشتی", value: data.newVisitors, sub: `/ ${data.returningVisitors} بازگشتی`, icon: UserPlus, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
              { label: "صفحات بازدیدشده", value: data.distinctViews, icon: MousePointerClick, tint: "bg-rose-500/15 text-rose-600 dark:text-rose-400" },
            ].map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                whileHover={{ y: -3 }}
                className="flex items-center gap-2.5 rounded-2xl border bg-muted/30 p-4 transition-colors hover:border-primary/40"
              >
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", s.tint)}>
                  <s.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-lg font-black sm:text-xl">
                    {(s.decimal ? s.value.toLocaleString("fa-IR", { maximumFractionDigits: 1 }) : (s.value as number).toLocaleString("fa-IR"))}
                  </p>
                  <p className="truncate text-[9.5px] font-semibold text-muted-foreground sm:text-[10px]">
                    {s.label}
                    {s.sub && <span className="mr-1 text-[9px] opacity-80">{s.sub}</span>}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* ---------- تفکیک دستگاه‌ها + پربازدیدترین صفحات ---------- */}
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {/* دستگاه‌ها */}
            <div className="rounded-2xl border bg-muted/30 p-4">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-black">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
                  <MonitorSmartphone className="h-4 w-4" />
                </span>
                بازدید بر اساس دستگاه
              </h4>
              {data.byDevice.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">در این بازه بازدیدی ثبت نشده است</p>
              ) : (
                <div className="space-y-2.5">
                  {data.byDevice.map((d) => {
                    const meta = deviceMeta(d.device);
                    const pct = percent(d.count, data.total);
                    return (
                      <div key={d.device} className="flex items-center gap-2.5">
                        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", meta.chip)}>
                          <meta.icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold">{meta.fa}</span>
                            <span className="shrink-0 text-muted-foreground">
                              <span className="font-black">{toFaDigits(d.count.toLocaleString("en-US"))}</span>
                              <span className="mr-1 text-[10px] font-bold">({pct.toLocaleString("fa-IR")}٪)</span>
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div className={cn("h-full rounded-full transition-all", meta.bar)} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* پربازدیدترین صفحات */}
            <div className="rounded-2xl border bg-muted/30 p-4">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-black">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <ListChecks className="h-4 w-4" />
                </span>
                پربازدیدترین صفحات
              </h4>
              {data.byView.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">در این بازه بازدیدی ثبت نشده است</p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pl-1">
                  {data.byView.map((v) => {
                    const pct = percent(v.count, data.total);
                    return (
                      <div key={v.view} className="rounded-xl border bg-card px-3 py-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-bold" title={v.view}>
                            {viewTitle(v.view)}
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            <span className="font-black">{toFaDigits(v.count.toLocaleString("en-US"))}</span>
                            <span className="mr-1 text-[10px] font-bold">({pct.toLocaleString("fa-IR")}٪)</span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-gradient-to-l from-teal-500 to-emerald-400" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ---------- بازدیدکننده‌های تفکیک‌شده (تغییر ۲ کاربر): هر گوشی/دستگاه یک سطر ----------
              کاربر می‌خواهد بداند «چند نفر» وارد سایت شده‌اند نه فقط «چند بار صفحه دیده شده»؛
              هر شناسهٔ ناشناس مرورگر = یک دستگاه جدا. تعداد بازدید، اولین/آخرین روز و
              صفحه‌های دیده‌شدهٔ همان دستگاه این‌جا فهرست می‌شود. */}
          <div className="mt-3 rounded-2xl border bg-muted/30 p-4">
            <h4 className="mb-1 flex flex-wrap items-center gap-2 text-sm font-black">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <UserCheck className="h-4 w-4" />
              </span>
              بازدیدکننده‌های تفکیک‌شده — هر دستگاه یک سطر
            </h4>
            <p className="mb-3 text-[10.5px] leading-5 text-muted-foreground">
              هر گوشی یا کامپیوتری که وارد سایت شده، با یک شناسهٔ ناشناس جدا فهرست شده است تا معلوم شود
              چند «نفر» آمده‌اند و هر دستگاه چند بار و چه صفحه‌هایی را دیده است.
            </p>
            {/* چند دستگاه از هر نوع — خلاصهٔ «چند نفر» */}
            {(data.visitorsByDevice?.length ?? 0) > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {data.visitorsByDevice!.map((d) => {
                  const meta = deviceMeta(d.device);
                  return (
                    <span key={d.device} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black", meta.chip)}>
                      <meta.icon className="h-3.5 w-3.5" />
                      {toFaDigits(d.count.toLocaleString("en-US"))} {meta.fa}
                    </span>
                  );
                })}
              </div>
            )}
            {(data.visitors?.length ?? 0) === 0 ? (
              <p className="py-5 text-center text-xs text-muted-foreground">در این بازه دستگاهی وارد سایت نشده است</p>
            ) : (
              <div className="max-h-96 space-y-2 overflow-y-auto pl-1">
                {data.visitors!.map((v, i) => {
                  const meta = deviceMeta(v.device);
                  return (
                    <div key={v.id} className="rounded-xl border bg-card px-3 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="flex items-center gap-2 font-bold">
                          <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", meta.chip)}>
                            <meta.icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-muted-foreground">دستگاه {toFaDigits(i + 1)}:</span>
                          <span style={{ direction: "ltr" }} className="rounded-md bg-muted px-1.5 py-0.5 font-black tracking-wider" title="شناسهٔ ناشناس دستگاه">
                            {v.id}
                          </span>
                          <span className="text-muted-foreground">({meta.fa})</span>
                        </span>
                        <span className="flex items-center gap-3">
                          <span className="font-black text-primary">{toFaDigits(v.visits.toLocaleString("en-US"))} بازدید</span>
                          <span className="text-[10px] text-muted-foreground">
                            اولین: {jalaliShort(v.firstDay)} — آخرین: {jalaliShort(v.lastDay)}
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {v.views.map((w) => (
                          <span key={w} className="rounded-full bg-muted px-2 py-0.5 text-[9.5px] font-bold text-muted-foreground">
                            {viewTitle(w)}
                          </span>
                        ))}
                        {v.views.length >= 6 && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[9.5px] font-bold text-muted-foreground">…</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ---------- منابع ورود + نمودار ساعتی ---------- */}
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {/* منابع ورود — از کجا کاربر آمده (گوگل، اینستاگرام، مستقیم و…) */}
            <div className="rounded-2xl border bg-muted/30 p-4">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-black">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                  <Globe className="h-4 w-4" />
                </span>
                منابع ورود به سایت
              </h4>
              {data.byReferrer.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">در این بازه منبعی ثبت نشده است</p>
              ) : (
                <div className="space-y-2.5">
                  {data.byReferrer.map((r) => {
                    const pct = percent(r.count, data.total);
                    return (
                      <div key={r.referrer} className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                          <Globe className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate font-bold">{referrerTitle(r.referrer)}</span>
                            <span className="shrink-0 text-muted-foreground">
                              <span className="font-black">{toFaDigits(r.count.toLocaleString("en-US"))}</span>
                              <span className="mr-1 text-[10px] font-bold">({pct.toLocaleString("fa-IR")}٪)</span>
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-gradient-to-l from-sky-500 to-cyan-400 transition-all" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* نمودار ساعتی — ساعات پربازدید کل بازه */}
            <div className="rounded-2xl border bg-muted/30 p-4">
              <h4 className="mb-1 flex items-center gap-2 text-sm font-black">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
                  <Clock className="h-4 w-4" />
                </span>
                ساعات پربازدید (کل بازه)
              </h4>
              <p className="mb-3 text-[10px] font-semibold text-muted-foreground">ساعت به وقت تهران — از ۰۰ بامداد تا ۲۳ شب</p>
              <div className="flex h-28 items-end gap-[3px]">
                {data.byHour.map((h) => {
                  const maxHour = Math.max(1, ...data.byHour.map((x) => x.count));
                  const bar = h.count === 0 ? 4 : Math.max(8, Math.round((h.count / maxHour) * 100));
                  return (
                    <div
                      key={h.hour}
                      className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                      title={`ساعت ${toFaDigits(h.hour)}:۰۰ — ${toFaDigits(h.count)} بازدید`}
                    >
                      <span className="text-[8px] font-black text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                        {toFaDigits(h.count)}
                      </span>
                      <div
                        className={cn(
                          "w-full rounded-t-sm transition-all",
                          h.count > 0 ? "bg-gradient-to-t from-violet-500/70 to-violet-400 hover:from-violet-600 hover:to-violet-500" : "bg-muted"
                        )}
                        style={{ height: `${bar}%` }}
                      />
                      <span className="text-[7.5px] leading-none text-muted-foreground">
                        {toFaDigits(String(h.hour).padStart(2, "0"))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ---------- نمودار ستونی روزانه (div-based، بدون کتابخانهٔ نمودار) ---------- */}
          <div className="mt-3 rounded-2xl border bg-muted/30 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-black">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <BarChart3 className="h-4 w-4" />
                </span>
                روند بازدید روزانه
              </h4>
              <p className="text-[10px] font-semibold text-muted-foreground">برای دیدن جزئیات هر روز، روی ستون آن بزنید</p>
            </div>
            {chart && chart.list.length > 0 ? (
              /* در بازه‌های طولانی نمودار افقی اسکرول می‌شود (dr247-hscroll) */
              <div className="dr247-hscroll overflow-x-auto pb-1">
                <div className="flex min-w-full items-end gap-1 sm:gap-1.5">
                  {chart.list.map((d, i) => {
                    /* ارتفاع ستون متناسب با تعداد بازدید (حداکثر ~۱۲۰ پیکسل) */
                    const h = d.count === 0 ? 3 : Math.max(6, Math.round((d.count / maxCount) * 120));
                    const isToday = d.day === rangeTo;
                    const isSelected = d.day === selectedDate;
                    /* در بازه‌های طولانی برچسب هر چند ستون یک‌بار نمایش داده می‌شود (ستون امروز همیشه) */
                    const showLabel = chart.list.length <= 35 || i % 3 === 0 || isToday;
                    return (
                      <button
                        key={d.day}
                        type="button"
                        title={`${jalaliLabel(d.day)} — ${toFaDigits(d.count)} بازدید`}
                        aria-label={`جزئیات روز ${jalaliLabel(d.day)}`}
                        onClick={() => toggleDay(d.day)}
                        className="group flex w-8 shrink-0 flex-col items-center justify-end gap-1 outline-none sm:w-9"
                      >
                        <span
                          className={cn(
                            "w-full rounded-t-md transition-all duration-200",
                            isToday
                              ? "bg-gradient-to-t from-teal-500 to-emerald-400 shadow-md shadow-teal-500/30"
                              : "bg-teal-500/25 group-hover:bg-teal-500/45",
                            isSelected && "ring-2 ring-violet-500"
                          )}
                          style={{ height: h }}
                        />
                        <span
                          className={cn(
                            "whitespace-nowrap text-center text-[8.5px] leading-[14px] sm:text-[9px]",
                            isToday ? "font-black text-teal-600 dark:text-teal-400" : "text-muted-foreground"
                          )}
                        >
                          {showLabel ? jalaliShort(d.day) : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-muted-foreground">داده‌ای برای نمایش وجود ندارد</p>
            )}
          </div>

          {/* ---------- جزئیات روز انتخاب‌شده (با کلیک روی ستون نمودار) ---------- */}
          {detail && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-3 rounded-2xl border-2 border-violet-400/40 bg-violet-500/5 p-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-black">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
                    <CalendarDays className="h-4 w-4" />
                  </span>
                  جزئیات روز {jalaliLabel(detail.date)}
                </h4>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-violet-500 px-3 py-1 text-[10px] font-black text-white">
                    {toFaDigits(detail.total.toLocaleString("en-US"))} بازدید
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/10 px-3 py-1 text-[10px] font-black text-emerald-600 dark:text-emerald-400">
                    <Users className="h-3 w-3" />
                    {toFaDigits(detail.uniqueVisitors.toLocaleString("en-US"))} بازدیدکنندهٔ یکتا
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    aria-label="بستن جزئیات روز"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:border-rose-300 hover:text-rose-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {/* صفحات همان روز */}
                <div>
                  <p className="mb-2 text-[10px] font-black text-muted-foreground">صفحات</p>
                  {detail.byView.length === 0 ? (
                    <p className="text-xs text-muted-foreground">بازدیدی ثبت نشده است</p>
                  ) : (
                    <div className="max-h-44 space-y-1.5 overflow-y-auto pl-1">
                      {detail.byView.map((v) => {
                        const pct = percent(v.count, detail.total);
                        return (
                          <div key={v.view} className="rounded-lg border bg-card px-2.5 py-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate font-bold">{viewTitle(v.view)}</span>
                              <span className="shrink-0 font-black text-muted-foreground">
                                {toFaDigits(v.count.toLocaleString("en-US"))}
                              </span>
                            </div>
                            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-violet-500/70" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                {/* دستگاه‌های همان روز */}
                <div>
                  <p className="mb-2 text-[10px] font-black text-muted-foreground">دستگاه‌ها</p>
                  {detail.byDevice.length === 0 ? (
                    <p className="text-xs text-muted-foreground">بازدیدی ثبت نشده است</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {detail.byDevice.map((d) => {
                        const meta = deviceMeta(d.device);
                        return (
                          <span key={d.device} className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1.5 text-[10px] font-bold">
                            <meta.icon className="h-3.5 w-3.5 text-primary" />
                            {meta.fa}
                            <span className="font-black text-primary">{toFaDigits(d.count)}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              {/* نمودار ساعتی همان روز */}
              <div className="mt-3">
                <p className="mb-1.5 text-[10px] font-black text-muted-foreground">توزیع ساعتی همان روز (به وقت تهران)</p>
                <div className="flex h-20 items-end gap-[2px]">
                  {detail.byHour.map((h) => {
                    const maxH = Math.max(1, ...detail.byHour.map((x) => x.count));
                    const bar = h.count === 0 ? 4 : Math.max(10, Math.round((h.count / maxH) * 100));
                    return (
                      <div
                        key={h.hour}
                        className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                        title={`ساعت ${toFaDigits(h.hour)}:۰۰ — ${toFaDigits(h.count)} بازدید`}
                      >
                        <div
                          className={cn(
                            "w-full rounded-t-sm transition-all",
                            h.count > 0 ? "bg-gradient-to-t from-violet-500/70 to-violet-400" : "bg-muted"
                          )}
                          style={{ height: `${bar}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1 flex justify-between text-[7.5px] text-muted-foreground">
                  <span>۰۰</span><span>۰۶</span><span>۱۲</span><span>۱۸</span><span>۲۳</span>
                </div>
              </div>
            </motion.div>
          )}
        </>
      ) : error ? (
        /* ---------- حالت خطا با تلاش دوباره ---------- */
        <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-rose-300/60 bg-rose-500/5 p-8 text-center">
          <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>
          <Button
            onClick={() => setReloadTick((t) => t + 1)}
            className="h-10 rounded-xl bg-rose-500 text-white hover:bg-rose-600"
          >
            <RefreshCw className="h-4 w-4" />
            تلاش دوباره
          </Button>
        </div>
      ) : (
        /* ---------- حالت بارگذاری اولیه ---------- */
        <div className="flex flex-col items-center justify-center gap-3 py-14 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-teal-500" />
          <p className="text-xs font-bold">در حال دریافت آمار بازدید…</p>
        </div>
      )}
    </section>
  );
}
