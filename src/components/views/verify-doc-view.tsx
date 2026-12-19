"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  FileSearch,
  Loader2,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/shared";
import { useAppNav } from "@/components/app-nav";
import { toFaDigits } from "@/lib/types";

/* ============================================================
   صفحه اعتبارسنجی اسناد — مقصد بارکد (QR) روی سربرگ اسناد رسمی
   فقط اطلاعات حداقلی و غیرمحرمانه نمایش داده می‌شود؛
   هیچ اطلاعات پزشکی یا هویتی بیمار در این صفحه نیست.
   ============================================================ */

interface VerifyResult {
  valid: boolean;
  kind?: string;
  docNumber?: string;
  title?: string;
  statusLabel?: string;
  typeLabel?: string;
  priorityLabel?: string;
  doctorName?: string;
  doctorSpecialty?: string;
  issuedAtFa?: string;
  message?: string;
}

const NO_NUMBER_RESULT: VerifyResult = {
  valid: false,
  message: "شماره سند در لینک مشخص نیست",
};

export function VerifyDocView({ kind, number }: { kind: string; number: string }) {
  const nav = useAppNav();
  const [asyncResult, setAsyncResult] = useState<VerifyResult | null>(null);

  useEffect(() => {
    if (!number) return; /* نتیجه sync در همان رندر ساخته می‌شود */
    let cancelled = false;
    publicVerify(kind, number)
      .then((r) => {
        if (!cancelled) setAsyncResult(r);
      })
      .catch(() => {
        if (!cancelled) setAsyncResult({ valid: false, message: "خطا در استعلام سند" });
      });
    return () => {
      cancelled = true;
    };
  }, [kind, number]);

  const result = number ? asyncResult : NO_NUMBER_RESULT;
  const state = number && !asyncResult ? "loading" : "done";

  const isReferral = kind !== "invoice";

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10 lg:py-14">
      <SectionTitle
        badge="استعلام اصالت سند"
        title={<><span className="gradient-text">اعتبارسنجی</span> اسناد رسمی دکتر ۲۴۷</>}
        subtitle="این صفحه مقصد بارکد روی اسناد رسمی سامانه است؛ اصالت سند را بدون نمایش اطلاعات پزشکی بیمار تأیید می‌کند."
      />

      {state === "loading" ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-9 w-9 animate-spin text-primary" />
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className={
            result?.valid
              ? "rounded-3xl border-2 border-emerald-300 bg-emerald-50/70 p-6 dark:border-emerald-500/40 dark:bg-emerald-500/10"
              : "rounded-3xl border-2 border-rose-300 bg-rose-50/70 p-6 dark:border-rose-500/40 dark:bg-rose-500/10"
          }
        >
          <div className="flex items-start gap-3.5">
            <span
              className={
                "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg " +
                (result?.valid ? "bg-gradient-to-br from-emerald-500 to-teal-500" : "bg-gradient-to-br from-rose-500 to-red-500")
              }
            >
              {result?.valid ? <ShieldCheck className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7" />}
            </span>
            <div className="min-w-0 flex-1">
              {result?.valid ? (
                <>
                  <p className="flex flex-wrap items-center gap-2 text-lg font-black text-emerald-700 dark:text-emerald-300">
                    سند معتبر است
                    <BadgeCheck className="h-5 w-5" />
                  </p>
                  <div className="mt-3 space-y-1.5 text-sm leading-7 text-foreground">
                    <p><b>نوع سند:</b> {result.title}</p>
                    <p><b>شماره سند:</b> <span style={{ direction: "ltr" }}>{result.docNumber}</span></p>
                    {isReferral && result.typeLabel && <p><b>نوع ارجاع:</b> {result.typeLabel}</p>}
                    {isReferral && result.priorityLabel && <p><b>اولویت:</b> {result.priorityLabel}</p>}
                    {isReferral && result.doctorName && (
                      <p><b>پزشک صادرکننده:</b> {result.doctorName}{result.doctorSpecialty ? ` — ${result.doctorSpecialty}` : ""}</p>
                    )}
                    {result.issuedAtFa && <p><b>تاریخ صدور:</b> {result.issuedAtFa}</p>}
                    <p><b>وضعیت:</b> {result.statusLabel}</p>
                  </div>
                  <p className="mt-3 rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold leading-6 text-emerald-700 dark:text-emerald-300">
                    جزئیات درمانی سند فقط برای بیمار و پزشکِ دارای مجوز قابل مشاهده است و در این استعلام عمومی نمایش داده نمی‌شود.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg font-black text-rose-700 dark:text-rose-300">سند معتبر تشخیص داده نشد</p>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">
                    {result?.message ?? "سندی با این شماره در سامانه ثبت نشده است."}
                    {" "}اگر این بارکد از یک سند واقعی گرفته شده، با پشتیبانی سامانه تماس بگیرید.
                  </p>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={() => nav.navigate("home")} variant="outline" className="rounded-full border-primary/30 px-6 hover:bg-primary/10 hover:text-primary">
          <ScanSearch className="h-4.5 w-4.5" />
          صفحه اصلی دکتر ۲۴۷
        </Button>
        <Button onClick={() => nav.navigate("track")} variant="outline" className="rounded-full border-primary/30 px-6 hover:bg-primary/10 hover:text-primary">
          <FileSearch className="h-4.5 w-4.5" />
          پیگیری پرونده خودم
        </Button>
      </div>

      <p className="mt-6 text-center text-xs leading-6 text-muted-foreground">
        شماره سند دریافتی از بارکد: {number ? toFaDigits(number) : "—"} — سامانه دکتر ۲۴۷
      </p>
    </div>
  );
}

async function publicVerify(kind: string, number: string): Promise<VerifyResult> {
  const res = await fetch(`/api/verify?kind=${encodeURIComponent(kind)}&n=${encodeURIComponent(number)}`);
  const data = (await res.json().catch(() => ({}))) as VerifyResult;
  return data;
}
