"use client";

/* ============================================================
   مورد ۵ — انتخابگر تاریخ و ساعت شمسی با دو مرحله انیمیشنی
   مرحله ۱: تقویم جلالی (ماه و سال) → انتخاب روز
   مرحله ۲: با انیمیشن به انتخاب ساعت و دقیقه می‌رود
   خروجی: رشته datetime-local میلادی («YYYY-MM-DDTHH:mm»)
   تا منطق سرور بدون تغییر بماند؛ نمایش همه‌جا شمسی است.
   ============================================================ */

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  JALALI_MONTHS,
  dateKey,
  dateKeyToJalali,
  jalaliMonthLength,
  jalaliToDateKey,
} from "@/lib/jalali";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
export const faNum = (n: number | string): string =>
  String(n).replace(/[0-9]/g, (c) => FA_DIGITS[Number(c)]);

const WEEK_HEADERS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

/** js getDay() → index in Persian week (شنبه = ۰) */
const persianWeekday = (d: Date) => (d.getDay() + 1) % 7;

/* ---------- تبدیل مقدار datetime-local ⇄ جلالی ---------- */

function parseLocalValue(value: string): { dateKey: string; hh: number; mm: number } | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return null;
  const [datePart, timePart] = value.split("T");
  const [hh, mm] = timePart.split(":").map(Number);
  return { dateKey: datePart, hh, mm };
}

function buildLocalValue(dateKeyStr: string, hh: number, mm: number): string {
  return `${dateKeyStr}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** برچسب فارسی زیبا: «شنبه ۲۹ دی ۱۴۰۴ • ۱۴:۳۰» */
export function faDateTimeLabel(value: string): string {
  const parsed = parseLocalValue(value);
  if (!parsed) return "";
  const [gy, gm, gd] = parsed.dateKey.split("-").map(Number);
  const [jy, jm, jd] = dateKeyToJalali(parsed.dateKey);
  const wd = persianWeekday(new Date(gy, gm - 1, gd));
  const WD = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  return `${WD[wd]} ${faNum(jd)} ${JALALI_MONTHS[jm - 1]} ${faNum(jy)} • ساعت ${faNum(
    String(parsed.hh).padStart(2, "0")
  )}:${faNum(String(parsed.mm).padStart(2, "0"))}`;
}

/* ---------- کامپوننت اصلی ---------- */

export function JalaliDateTimePicker({
  label,
  value,
  onChange,
  accent = "teal",
}: {
  label: string;
  value: string; // datetime-local «YYYY-MM-DDTHH:mm»
  onChange: (v: string) => void;
  accent?: "teal" | "rose";
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"date" | "time">("date");

  // روز انتخاب‌شده به کلید میلادی
  const parsedInitial = parseLocalValue(value);
  const [selKey, setSelKey] = useState<string>(parsedInitial?.dateKey ?? dateKey(new Date()));
  const [hh, setHh] = useState<number>(parsedInitial?.hh ?? 12);
  const [mm, setMm] = useState<number>(parsedInitial?.mm ?? 0);

  // ماه/سال جلالی نمای تقویم
  const initJ = dateKeyToJalali(selKey);
  const [viewJy, setViewJy] = useState<number>(initJ[0]);
  const [viewJm, setViewJm] = useState<number>(initJ[1]);

  useEffect(() => {
    if (!open) return;
    const p = parseLocalValue(value);
    const key = p?.dateKey ?? dateKey(new Date());
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelKey(key);
    setHh(p?.hh ?? 12);
    setMm(p?.mm ?? 0);
    const [jy, jm] = dateKeyToJalali(key);
    setViewJy(jy);
    setViewJm(jm);
    setStep("date");
  }, [open, value]);

  const accentCls =
    accent === "rose"
      ? {
          ring: "focus-visible:ring-rose-500",
          solid: "bg-gradient-to-l from-rose-600 to-orange-500 text-white shadow-lg shadow-rose-500/25",
          soft: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
          hover: "hover:bg-rose-500/10",
        }
      : {
          ring: "focus-visible:ring-teal-500",
          solid: "bg-gradient-to-l from-teal-600 to-emerald-500 text-white shadow-lg shadow-teal-500/25",
          soft: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
          hover: "hover:bg-teal-500/10",
        };

  /* سلول‌های تقویم ماه جاریِ نما */
  const cells = useMemo(() => {
    const monthLen = jalaliMonthLength(viewJy, viewJm);
    const gregKeyOfFirst = jalaliToDateKey(viewJy, viewJm, 1); // "YYYY-MM-DD" میلادی
    const [gy, gm, gd] = gregKeyOfFirst.split("-").map(Number);
    const firstWeekday = persianWeekday(new Date(gy, gm - 1, gd));
    const list: (string | null)[] = Array.from({ length: firstWeekday }, () => null);
    for (let d = 1; d <= monthLen; d += 1) list.push(jalaliToDateKey(viewJy, viewJm, d));
    return list;
  }, [viewJy, viewJm]);

  const todayKey = dateKey(new Date());

  const moveMonth = (delta: number) => {
    let m = viewJm + delta;
    let y = viewJy;
    if (m > 12) { m = 1; y += 1; }
    if (m < 1) { m = 12; y -= 1; }
    setViewJm(m);
    setViewJy(y);
  };

  const confirm = () => {
    onChange(buildLocalValue(selKey, hh, mm));
    setOpen(false);
  };

  const hourLabel = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium">{label}</label>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-11 w-full items-center gap-2.5 rounded-xl border bg-background px-3 text-right text-sm transition-all hover:border-primary/60 hover:shadow-sm",
          !value && "text-muted-foreground"
        )}
      >
        <CalendarDays className={cn("h-4.5 w-4.5 shrink-0", value ? accentCls.soft.split(" ")[0] : "text-muted-foreground")} />
        <span className="min-w-0 flex-1 truncate font-bold">
          {value ? faDateTimeLabel(value) : "انتخاب تاریخ و ساعت…"}
        </span>
        <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm rounded-3xl p-5 sm:max-w-md" dir="rtl">
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", accentCls.soft)}>
              {step === "date" ? <CalendarDays className="h-4.5 w-4.5" /> : <Clock className="h-4.5 w-4.5" />}
            </span>
            {step === "date" ? "انتخاب روز" : "انتخاب ساعت"}
          </DialogTitle>
          <DialogDescription className="text-xs leading-5">
            {step === "date"
              ? "روز را از تقویم شمسی انتخاب کنید تا سراغ ساعت برویم."
              : `برای «${faDateTimeLabel(buildLocalValue(selKey, hh, mm)).split(" • ")[0]}» ساعت دقیق را تعیین کنید.`}
          </DialogDescription>

          <div className="relative min-h-[21rem]">
            <AnimatePresence mode="wait" initial={false}>
              {step === "date" && (
                <motion.div
                  key="date"
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* سربرگ ماه/سال */}
                  <div className="mb-3 flex items-center justify-between rounded-2xl border bg-secondary/40 px-3 py-2.5">
                    <button type="button" onClick={() => moveMonth(1)} className="rounded-lg p-1.5 transition-colors hover:bg-secondary" aria-label="ماه بعد">
                      <ChevronRight className="h-4.5 w-4.5" />
                    </button>
                    <div className="flex items-center gap-2">
                      <select
                        value={viewJm}
                        onChange={(e) => setViewJm(Number(e.target.value))}
                        className="rounded-lg border bg-background px-2 py-1 text-sm font-black"
                      >
                        {JALALI_MONTHS.map((m, i) => (
                          <option key={m} value={i + 1}>{m}</option>
                        ))}
                      </select>
                      <select
                        value={viewJy}
                        onChange={(e) => setViewJy(Number(e.target.value))}
                        className="rounded-lg border bg-background px-2 py-1 text-sm font-black"
                      >
                        {Array.from({ length: 9 }, (_, i) => 1400 + i).map((y) => (
                          <option key={y} value={y}>{faNum(y)}</option>
                        ))}
                      </select>
                    </div>
                    <button type="button" onClick={() => moveMonth(-1)} className="rounded-lg p-1.5 transition-colors hover:bg-secondary" aria-label="ماه قبل">
                      <ChevronLeft className="h-4.5 w-4.5" />
                    </button>
                  </div>

                  {/* هفته‌ها */}
                  <div className="grid grid-cols-7 gap-1 pb-1.5 text-center text-[10px] font-black text-muted-foreground">
                    {WEEK_HEADERS.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </div>

                  {/* روزها */}
                  <motion.div
                    key={`${viewJy}-${viewJm}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22 }}
                    className="grid grid-cols-7 gap-1"
                  >
                    {cells.map((key, i) =>
                      key === null ? (
                        <span key={`e${i}`} />
                      ) : (
                        (() => {
                          const [ , , jd ] = dateKeyToJalali(key);
                          const isSelected = key === selKey;
                          const isToday = key === todayKey;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setSelKey(key);
                                // مورد ۵: با انیمیشن جذاب به مرحله انتخاب ساعت می‌رویم
                                setTimeout(() => setStep("time"), 160);
                              }}
                              className={cn(
                                "relative flex h-9 items-center justify-center rounded-xl text-[13px] font-bold transition-all duration-150",
                                isSelected
                                  ? `${accentCls.solid} scale-105`
                                  : cn("hover:scale-105", accentCls.hover),
                                isToday && !isSelected && "ring-1 ring-primary/60"
                              )}
                            >
                              {faNum(jd)}
                              {isToday && !isSelected && (
                                <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-primary" />
                              )}
                            </button>
                          );
                        })()
                      )
                    )}
                  </motion.div>
                </motion.div>
              )}

              {step === "time" && (
                <motion.div
                  key="time"
                  initial={{ opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* نمایش زنده انتخاب */}
                  <div className="mb-3 flex items-center justify-center rounded-2xl border bg-secondary/40 py-3">
                    <span className="font-mono text-2xl font-black tracking-widest" style={{ direction: "ltr" }}>
                      {hourLabel}
                    </span>
                  </div>

                  <p className="mb-1.5 text-[11px] font-black text-muted-foreground">ساعت</p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {Array.from({ length: 24 }, (_, h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHh(h)}
                        className={cn(
                          "flex h-8.5 items-center justify-center rounded-lg text-xs font-bold transition-all",
                          h === hh ? `${accentCls.solid} scale-105` : cn("border bg-background hover:scale-105", accentCls.hover)
                        )}
                      >
                        {faNum(String(h).padStart(2, "0"))}
                      </button>
                    ))}
                  </div>

                  <p className="mb-1.5 mt-3 text-[11px] font-black text-muted-foreground">دقیقه</p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMm(m)}
                        className={cn(
                          "flex h-8.5 items-center justify-center rounded-lg text-xs font-bold transition-all",
                          m === mm ? `${accentCls.solid} scale-105` : cn("border bg-background hover:scale-105", accentCls.hover)
                        )}
                      >
                        {faNum(String(m).padStart(2, "0"))}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep("date")} className="h-10 flex-1 rounded-xl">
                      <ChevronRight className="h-4 w-4" />
                      بازگشت به تقویم
                    </Button>
                    <Button type="button" onClick={confirm} className={cn("h-10 flex-[1.4] rounded-xl text-white", accentCls.solid)}>
                      تأیید و ثبت
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** دکمه کوچک حالت «لودینگ» برای سازگاری با اسپینرهای پنل */
export function PickerSpinner() {
  return <Loader2 className="h-4 w-4 animate-spin" />;
}
