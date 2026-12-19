"use client";

/* ============================================================
   مستندات دکتر۲۴۷ — صفحهٔ عمومی و یکتا (لینک فوتر)
   اسناد ادمین‌آپلودشده (گواهی پزشکان، مجوزها و…) در کادرهای زیبا
   کنار هم نمایش داده می‌شوند؛ کلیک روی هر کادر = مشاهدهٔ بزرگ‌تر
   (لایت‌باکس تصویر / نمایشگر PDF) + دکمه دانلود.
   نسخهٔ بازطراحی‌شده: سربرگ گرادیانی با هاله‌های تزئینی، نشان
   «تاییدشده» روی هر سند، هاور نرم و لایه‌ای و لایت‌باکس شیک‌تر.
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  CalendarDays,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  ScanSearch,
  ShieldCheck,
  X,
} from "lucide-react";
import { publicFetch } from "@/lib/api-client";

interface DocRow {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  size: number;
  isImage: boolean;
  createdAt: string;
}

export function DocumentsView() {
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  const [preview, setPreview] = useState<DocRow | null>(null);

  const load = useCallback(() => {
    publicFetch<{ documents: DocRow[] }>("/api/documents")
      .then((r) => setDocs(r.documents))
      .catch(() => setDocs([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sizeFa = (b: number) =>
    b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

  return (
    <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      {/* هاله‌های تزئینی پس‌زمینه */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 overflow-hidden" aria-hidden>
        <div className="absolute -top-24 right-[12%] h-56 w-56 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute -top-16 left-[15%] h-48 w-48 rounded-full bg-emerald-300/15 blur-3xl" />
      </div>

      {/* ==================== سربرگ گرادیانی ==================== */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative mb-8 overflow-hidden rounded-[2rem] border border-teal-500/20 bg-gradient-to-l from-teal-600 via-emerald-500/90 to-teal-500 px-6 py-8 text-center text-white shadow-xl shadow-teal-600/25 sm:px-10 sm:py-10"
      >
        {/* الگوی نقطه‌چین + درخشش عبوری */}
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
          aria-hidden
        />
        <span
          aria-hidden
          className="absolute -top-24 left-1/2 h-56 w-[130%] -translate-x-1/2 rounded-full bg-white/10 blur-2xl"
        />
        <motion.span
          aria-hidden
          className="absolute -bottom-16 right-8 h-36 w-36 rounded-full bg-emerald-300/25 blur-2xl"
          animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.9, 0.6] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        />

        <div className="relative">
          <motion.span
            animate={{ y: [0, -6, 0], rotate: [0, 3, 0] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            className="mx-auto mb-4 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-[1.6rem] bg-white/15 text-white shadow-inner ring-2 ring-white/40 backdrop-blur"
          >
            <ShieldCheck className="h-10 w-10" />
          </motion.span>
          <h1 className="text-[1.7rem] font-black leading-[1.6] tracking-tight sm:text-[2.2rem]">
            مستندات و مجوزهای <span className="text-white/90">دکتر۲۴۷</span>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[13px] font-semibold leading-7 text-white/85 sm:text-sm">
            گواهی‌نامه‌ها، مجوزها و اسناد رسمی سامانه این‌جا گردآوری شده‌اند — برای مشاهدهٔ بزرگ‌تر و دانلود، روی هر سند کلیک کنید.
          </p>
          <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-[11px] font-black ring-1 ring-white/30 backdrop-blur sm:text-xs">
            <BadgeCheck className="h-4 w-4" />
            همهٔ اسناد رسمی و تاییدشده‌اند
          </span>
        </div>
      </motion.div>

      {/* نوار آمار کوچک */}
      {docs !== null && docs.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
          className="mb-5 flex flex-wrap items-center justify-center gap-2.5"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-1.5 text-[11px] font-black text-foreground shadow-sm">
            <FolderOpen className="h-3.5 w-3.5 text-primary" />
            {docs.length.toLocaleString("fa-IR")} سند ثبت‌شده
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-1.5 text-[11px] font-black text-muted-foreground shadow-sm">
            <ScanSearch className="h-3.5 w-3.5 text-primary" />
            برای بزرگ‌نمایی، روی هر کارت بزنید
          </span>
        </motion.div>
      )}

      {/* ==================== شبکهٔ اسناد ==================== */}
      {docs === null ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : docs.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="relative mx-auto max-w-md overflow-hidden rounded-[2rem] border-2 border-dashed border-primary/30 bg-primary/[0.03] p-10 text-center"
        >
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-teal-500/15 to-emerald-500/10 text-primary ring-1 ring-primary/25">
            <FileText className="h-8 w-8" />
          </span>
          <p className="text-sm font-bold leading-7 text-muted-foreground">
            هنوز مستنداتی ثبت نشده است — به‌زودی گواهی‌ها و مجوزها همین‌جا نمایش داده می‌شود.
          </p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {docs.map((d, i) => (
            <motion.button
              key={d.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.05 + i * 0.055, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -5 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setPreview(d)}
              className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card text-center shadow-sm transition-[border-color,box-shadow] duration-500 ease-out hover:border-primary/40 hover:shadow-xl hover:shadow-teal-600/10 sm:rounded-3xl"
            >
              {/* پیش‌نمایش */}
              <div className="relative flex h-32 items-center justify-center overflow-hidden bg-muted/50 sm:h-40">
                {d.isImage ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={`/api/documents/${d.id}/file`}
                    alt={d.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500/20 to-orange-500/15 text-rose-600 shadow-md ring-1 ring-rose-500/25 transition-transform duration-500 group-hover:scale-110 sm:h-18 sm:w-18">
                    <FileText className="h-8 w-8" />
                  </span>
                )}
                {/* نشان تاییدشده */}
                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md ring-2 ring-white/70">
                  <BadgeCheck className="h-3.5 w-3.5" />
                </span>
                {/* لایهٔ هاور نرم */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary/[0.14] to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                />
                {/* دکمهٔ مشاهدهٔ بزرگ‌تر — با هاور از پایین می‌آید */}
                <span className="absolute bottom-2 left-1/2 flex -translate-x-1/2 translate-y-2 items-center gap-1 rounded-full bg-background/90 px-3 py-1 text-[9.5px] font-black text-foreground opacity-0 shadow-lg backdrop-blur transition-all duration-400 ease-out group-hover:translate-y-0 group-hover:opacity-100">
                  <ScanSearch className="h-3 w-3 text-primary" />
                  مشاهدهٔ بزرگ‌تر
                </span>
              </div>
              {/* عنوان */}
              <div className="flex flex-1 flex-col justify-between p-3">
                <h3 className="line-clamp-2 text-[12.5px] font-black leading-6 transition-colors duration-400 group-hover:text-primary sm:text-[13.5px]">
                  {d.title}
                </h3>
                <p className="mt-1 flex items-center justify-center gap-1 text-[9.5px] text-muted-foreground">
                  <CalendarDays className="h-3 w-3" />
                  {new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" }).format(new Date(d.createdAt))}
                  <span className="mx-1">•</span>
                  {sizeFa(d.size)}
                </p>
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {/* ==================== لایت‌باکس مشاهدهٔ بزرگ‌تر ==================== */}
      <AnimatePresence>
        {preview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            onClick={() => setPreview(null)}
            role="dialog"
            aria-label={`مشاهدهٔ ${preview.title}`}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 26 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              transition={{ type: "spring", damping: 26, stiffness: 300 }}
              className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[1.75rem] border bg-card shadow-2xl shadow-black/40"
              onClick={(e) => e.stopPropagation()}
            >
              {/* هدر گرادیانی لایت‌باکس */}
              <div className="relative flex items-center justify-between gap-3 bg-gradient-to-l from-teal-600 via-emerald-500/90 to-teal-500 px-5 py-3.5 text-white">
                <h3 className="flex min-w-0 items-center gap-2 text-sm font-black">
                  {preview.isImage ? <BadgeCheck className="h-4 w-4 shrink-0" /> : <FileText className="h-4 w-4 shrink-0" />}
                  <span className="truncate">{preview.title}</span>
                </h3>
                <div className="flex shrink-0 items-center gap-1.5">
                  <a
                    href={`/api/documents/${preview.id}/file?download=1`}
                    download
                    onClick={(e) => e.stopPropagation()}
                    className="group/dl flex h-9 items-center gap-1.5 overflow-hidden rounded-full bg-white/15 px-3.5 text-[11px] font-black ring-1 ring-white/40 transition-all duration-300 hover:bg-white hover:text-teal-700 hover:shadow-lg"
                  >
                    <Download className="h-3.5 w-3.5 transition-transform duration-300 group-hover/dl:-translate-y-0.5" />
                    دانلود
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreview(null)}
                    className="flex h-9 w-9 rotate-0 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/40 transition-all duration-300 hover:rotate-90 hover:bg-white hover:text-rose-600"
                    aria-label="بستن"
                  >
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>
              {/* بدنه */}
              <div className="flex-1 overflow-auto bg-muted/40 p-3 sm:p-5">
                {preview.isImage ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <motion.img
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1, duration: 0.35 }}
                    src={`/api/documents/${preview.id}/file`}
                    alt={preview.title}
                    className="mx-auto max-h-[70vh] w-auto max-w-full rounded-2xl object-contain shadow-xl ring-1 ring-black/5"
                  />
                ) : preview.mimeType === "application/pdf" ? (
                  <iframe
                    src={`/api/documents/${preview.id}/file`}
                    title={preview.title}
                    className="h-[70vh] w-full rounded-2xl border bg-white shadow-lg"
                  />
                ) : (
                  <div className="py-16 text-center">
                    <FileText className="mx-auto mb-3 h-12 w-12 text-muted-foreground/50" />
                    <p className="text-sm font-bold text-muted-foreground">پیش‌نمایش این نوع فایل در دسترس نیست — از دکمهٔ دانلود استفاده کنید.</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
