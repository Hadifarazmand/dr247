"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, FileDown, FlaskConical, Loader2, ScanLine, UploadCloud } from "lucide-react";

/* ---------- پیش‌نمایش زنده تحلیل آزمایش ---------- */

interface Row {
  name: string;
  value: string;
  unit: string;
  status: "normal" | "low" | "high";
  statusText: string;
  cls: string;
}

const ROWS: Row[] = [
  { name: "هموگلوبین (Hb)", value: "۱۰٫۵", unit: "g/dL", status: "low", statusText: "کمتر از حد", cls: "border-rose-300/60 bg-rose-500/10 text-rose-600 dark:text-rose-300" },
  { name: "قند خون ناشتا", value: "۱۴۸", unit: "mg/dL", status: "high", statusText: "بیشتر از حد", cls: "border-amber-300/60 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  { name: "چربی خون", value: "۲۳۰", unit: "mg/dL", status: "high", statusText: "بیشتر از حد", cls: "border-amber-300/60 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  { name: "تیروئید (TSH)", value: "۳٫۱", unit: "mIU/L", status: "normal", statusText: "نرمال", cls: "border-emerald-300/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
];

const PHASE_UPLOAD = 0;
const PHASE_SCANNING = 1;
const PHASE_RESULT = 2;
const STEP_MS = 750;
const LOOP_PAUSE_MS = 6200;

export function LabAnalysisPreview() {
  const [phase, setPhase] = useState(PHASE_UPLOAD);
  const [rows, setRows] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  /* خط زمانی خودکار: آپلود → اسکن → نتایج یکی‌یکی → مکث → از نو */
  useEffect(() => {
    const push = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

    if (phase === PHASE_UPLOAD) {
      push(() => setPhase(PHASE_SCANNING), 1400);
    } else if (phase === PHASE_SCANNING) {
      push(() => {
        setPhase(PHASE_RESULT);
        setRows(0);
      }, 1800);
    } else {
      for (let i = 1; i <= ROWS.length; i++) push(() => setRows(i), i * STEP_MS);
      push(() => setPhase(PHASE_UPLOAD), ROWS.length * STEP_MS + LOOP_PAUSE_MS);
    }

    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [phase]);

  return (
    <div className="relative">
      {/* هاله نور پشت کارت */}
      <div className="absolute inset-0 -z-10 scale-95 rounded-[2.5rem] bg-gradient-to-tr from-violet-500/25 to-fuchsia-400/20 blur-2xl" aria-hidden />

      <div className="overflow-hidden rounded-[2rem] border-2 border-violet-500/20 shadow-2xl shadow-violet-900/15">
        {/* سربرگ */}
        <div className="glass flex items-center justify-between border-b border-violet-500/15 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-500/30">
              <FlaskConical className="h-4.5 w-4.5" />
              <span className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-violet-500" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-black">خوانش برگه آزمایش</p>
              <p className="text-[10px] font-semibold text-violet-600 dark:text-violet-300">
                عکس بده، تفسیر ساده بگیر
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1" aria-hidden>
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400/80 animate-pulse" />
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400/50 animate-pulse [animation-delay:0.3s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400/30 animate-pulse [animation-delay:0.6s]" />
          </span>
        </div>

        {/* بدنه */}
        <div className="relative h-[380px] overflow-y-auto bg-background/40 p-4 sm:h-[420px]" aria-live="polite">
          <AnimatePresence mode="wait">
            {phase === PHASE_UPLOAD && (
              <motion.div
                key="upload"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="flex h-full flex-col items-center justify-center"
              >
                <div className="flex w-full max-w-[260px] flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-violet-400/50 bg-violet-500/[0.05] p-6 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30">
                    <UploadCloud className="h-6 w-6" />
                  </span>
                  <p className="text-[13px] font-black">آزمایش-خون.png</p>
                  <p className="text-[10px] text-muted-foreground">۴۲۰ کیلوبایت — آماده تحلیل</p>
                </div>
                <p className="mt-4 text-[11px] font-semibold text-muted-foreground">
                  PDF، عکس یا متن — تا ۸ مگابایت
                </p>
              </motion.div>
            )}

            {phase === PHASE_SCANNING && (
              <motion.div
                key="scan"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex h-full flex-col items-center justify-center gap-4"
              >
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
                >
                  <ScanLine className="h-12 w-12 text-violet-500" />
                </motion.span>
                <p className="flex items-center gap-2 text-sm font-bold">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
                  در حال خواندن برگه و مقایسه با محدوده‌های مرجع…
                </p>
              </motion.div>
            )}

            {phase === PHASE_RESULT && (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between rounded-2xl border bg-card px-3.5 py-2.5">
                  <p className="flex items-center gap-2 text-[13px] font-black">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
                      <FlaskConical className="h-3.5 w-3.5" />
                    </span>
                    آزمایش خون (پروفایل کامل)
                  </p>
                  <span className="rounded-full border border-violet-300/60 bg-violet-500/10 px-2.5 py-1 text-[10px] font-bold text-violet-600 dark:text-violet-300">
                    ۸ آیتم خوانده شد
                  </span>
                </div>

                {ROWS.slice(0, rows).map((r, i) => (
                  <motion.div
                    key={r.name}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i === 0 ? 0 : 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-2.5 shadow-sm"
                  >
                    <span className="text-[12px] font-bold">{r.name}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-[12px] font-black" dir="ltr">
                        {r.value} <span className="text-[9px] font-semibold text-muted-foreground">{r.unit}</span>
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${r.cls}`}>
                        {r.statusText}
                      </span>
                    </span>
                  </motion.div>
                ))}

                {rows >= ROWS.length && (
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border-2 border-violet-500/30 bg-card p-3.5"
                  >
                    <p className="text-[11.5px] leading-6 text-foreground">
                      <b>جمع‌بندی:</b> هموگلوبین کمی پایین‌تر از حد طبیعی است و با کم‌خونیِ خفیف سازگار است؛
                      قند ناشتا و چربی خون بالاتر از حد مطلوب‌اند. برای ارزیابی دقیق‌تر، چند روز آینده به پزشک مراجعه کن.
                    </p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="rounded-full border border-amber-300/60 bg-amber-500/10 px-3 py-1 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                        فوریت: چند روز آینده ویزیت کن
                      </span>
                      <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        <CircleCheck className="h-3.5 w-3.5" />
                        تفسیر برای بیمار ساده شد
                      </span>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* نوار پایین تزئینی */}
        <div className="glass flex items-center justify-between border-t border-violet-500/15 px-4 py-2.5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
            <FileDown className="h-3.5 w-3.5 text-violet-500" />
            پایگاه دانش پزشکی، خودکار در تحلیل اعمال می‌شود
          </p>
          <span className="text-[10px] font-bold text-violet-500">۸ نوع تفسیر تخصصی</span>
        </div>
      </div>
    </div>
  );
}
