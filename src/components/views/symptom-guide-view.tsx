"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  Info,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { useAppNav } from "@/components/app-nav";
import { cn } from "@/lib/utils";
import {
  SYMPTOM_CATEGORIES,
  SYMPTOM_DISEASES,
  type SymptomDisease,
} from "@/lib/symptom-guide";

export function SymptomGuideView() {
  const nav = useAppNav();
  const [activeCat, setActiveCat] = useState<string>("همه");
  const [selected, setSelected] = useState<SymptomDisease | null>(null);

  const filtered = useMemo(
    () =>
      activeCat === "همه"
        ? SYMPTOM_DISEASES
        : SYMPTOM_DISEASES.filter((d) => d.category === activeCat),
    [activeCat]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="راهنمای علائم"
        title={<>علائم مهم <span className="gradient-text">بیماری‌های شایع</span> را بشناس</>}
        subtitle="دایره‌المعارف علائم شایع؛ برای شناخت زودهنگام مشکل و آماده شدن برای یک شرح‌حال دقیق‌تر."
      />

      {/* ================= باکس شیشه‌ای معرفی ================= */}
      <FadeIn>
        <div className="glass relative mb-8 overflow-hidden rounded-[2rem] border border-primary/25 p-6 sm:p-8 shadow-[0_14px_50px_-18px_oklch(0.5_0.09_184/35%)]">
          <div className="blob w-72 h-72 bg-teal-400/25 -top-16 -left-10" aria-hidden />
          <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <motion.span
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-400 text-white shadow-xl shadow-teal-500/30"
              animate={{ y: [0, -7, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            >
              <ClipboardList className="h-8 w-8" />
            </motion.span>
            <div className="flex-1">
              <h2 className="text-lg font-black sm:text-xl">این بخش برای چیست؟</h2>
              <p className="mt-2 max-w-3xl text-sm leading-8 text-muted-foreground">
                در این راهنما، علائم مهم و رایجِ بیماری‌های شایع — از سرماخوردگی و دیابت تا تیروئید،
                بارداری و مشکلات پوستی — را یک‌جا جمع کرده‌ایم. شناخت علائم کمک می‌کند زودتر متوجه
                مشکل شوی و در ویزیت آنلاین، با انتخاب پزشک، شرح‌حال دقیق‌تری به او بدهی.
                <b className="text-foreground"> این صفحه فقط آموزشی است و تشخیص یا درمان نمی‌کند؛</b> برای
                تصمیم درباره درمان، همیشه با پزشک مشورت کن.
              </p>
            </div>
            <Button
              onClick={() => nav.navigate("online-visit")}
              className="btn-med shrink-0 rounded-full px-6"
            >
              <Stethoscope className="h-4 w-4" />
              علائم داری؟ پزشک آنلاین
            </Button>
          </div>
        </div>
      </FadeIn>

      {/* ================= فیلتر دسته‌بندی ================= */}
      <FadeIn delay={0.08}>
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <span className="ml-1 flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
            <SearchCheck className="h-4 w-4" />
            دسته‌بندی علائم:
          </span>
          {["همه", ...SYMPTOM_CATEGORIES].map((cat) => {
            const isActive = activeCat === cat;
            const count = cat === "همه" ? SYMPTOM_DISEASES.length : SYMPTOM_DISEASES.filter((d) => d.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setActiveCat(cat)}
                className={cn(
                  "group rounded-full border px-4 py-2 text-[13px] font-bold transition-all duration-300 hover:-translate-y-0.5",
                  isActive
                    ? "border-transparent bg-gradient-to-l from-teal-600 to-emerald-500 text-white shadow-lg shadow-teal-600/30"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
                )}
              >
                {cat}
                <span className={cn("mr-2 text-[10px] font-black", isActive ? "text-white/80" : "text-primary/60")}>
                  ({count.toLocaleString("fa-IR")})
                </span>
              </button>
            );
          })}
        </div>
      </FadeIn>

      {/* ================= گرید کارت‌های بیماری ================= */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={activeCat}
          layout
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {filtered.map((d, i) => (
            <motion.button
              key={d.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ delay: i * 0.05, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setSelected(d)}
              className="group relative overflow-hidden rounded-[1.75rem] border bg-card text-right shadow-sm transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-teal-900/20 hover:border-primary/45"
            >
              {/* تصویر گرافیکی */}
              <div className="relative aspect-[4/3] overflow-hidden">
                <img
                  src={d.image}
                  alt={`تصویر گرافیکی ${d.title}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]"
                />
                {/* گرادیان پایین تصویر برای خوانایی */}
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/20 to-transparent" />
                {/* نشان دسته */}
                <span className={cn("absolute right-3 top-3 rounded-full border bg-white/85 px-2.5 py-1 text-[10px] font-black backdrop-blur dark:bg-black/45", d.accent)}>
                  {d.category}
                </span>
              </div>

              {/* متن‌ها: نام انگلیسی کوچک بالا + تیتر بزرگ فارسی */}
              <div className="relative -mt-4 flex flex-col gap-1 p-5 pt-0">
                <span className="text-[11px] font-bold tracking-wide text-primary/85" style={{ direction: "ltr", textAlign: "right" }}>
                  {d.titleEn}
                </span>
                <h3 className="text-lg font-black leading-snug transition-colors duration-300 group-hover:text-primary">
                  {d.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-6 text-muted-foreground">
                  {d.summary}
                </p>
                <span className="mt-3 flex items-center gap-1 text-[11px] font-black text-primary opacity-0 transition-all duration-300 group-hover:opacity-100">
                  مشاهده علائم کامل
                  <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-1" />
                </span>
              </div>
            </motion.button>
          ))}
        </motion.div>
      </AnimatePresence>

      {/* ================= دیالوگ جزئیات ================= */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[1.75rem] p-0 sm:max-w-2xl">
          {selected && (
            <div>
              <div className="relative h-52 w-full overflow-hidden sm:h-60">
                <img
                  src={selected.image}
                  alt={`تصویر گرافیکی ${selected.title}`}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
              </div>
              <div className="p-6 sm:p-7">
                <DialogHeader className="items-start text-right">
                  <span className="text-[11px] font-bold tracking-wide text-primary/85" style={{ direction: "ltr", textAlign: "right" }}>
                    {selected.titleEn}
                  </span>
                  <DialogTitle className="text-xl font-black">{selected.title}</DialogTitle>
                  <DialogDescription className="text-sm leading-7 text-muted-foreground">
                    {selected.summary}
                  </DialogDescription>
                </DialogHeader>

                {/* علائم اصلی */}
                <div className="mt-5">
                  <h4 className="mb-3 flex items-center gap-2 text-sm font-black">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Info className="h-4 w-4" />
                    </span>
                    علائم مهم و رایج
                  </h4>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {selected.symptoms.map((s, i) => (
                      <motion.li
                        key={s}
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04 }}
                        className="flex items-start gap-2 rounded-xl border bg-secondary/40 px-3 py-2.5 text-[13px] font-semibold leading-6"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        {s}
                      </motion.li>
                    ))}
                  </ul>
                </div>

                {/* علامت‌های خطر */}
                <div className="mt-5 rounded-2xl border-2 border-amber-400/60 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
                  <h4 className="mb-2 flex items-center gap-2 text-sm font-black text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                    چه زمانی سریع‌تر به پزشک مراجعه کنی؟
                  </h4>
                  <ul className="space-y-1.5">
                    {selected.redFlags.map((r) => (
                      <li key={r} className="flex items-start gap-2 text-[13px] font-semibold leading-6 text-amber-800/90 dark:text-amber-200/90">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                  <Button
                    onClick={() => {
                      setSelected(null);
                      nav.navigate("online-visit");
                    }}
                    className="btn-med flex-1 rounded-xl"
                  >
                    <Sparkles className="h-4 w-4" />
                    این علائم را دارم؛ پزشک آنلاین
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setSelected(null)}
                    className="rounded-xl border-primary/30 px-6 hover:bg-primary/10"
                  >
                    بستن
                  </Button>
                </div>
                <p className="mt-4 text-center text-[11px] leading-6 text-muted-foreground">
                  محتوای این صفحه عمومی و آموزشی است و جایگزین معاینه و نظر پزشک نیست.
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

    {/* ================= سوالات متداول ================= */}
    <FaqSection view="symptom-guide" />
    </div>
  );
}
