"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Calculator, Droplets, Info, TrendingDown, TrendingUp } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { toFaDigits } from "@/lib/types";
import { cn } from "@/lib/utils";

/** مورد ۱۳: فقط رقم — برای ورودی کیبوردی قد/وزن بدون بهم‌ریختگی */
function digitsOnly(raw: string, maxLen = 3): string {
  return raw.replace(/[^\d]/g, "").slice(0, maxLen);
}

function bmiCategory(bmi: number) {
  if (bmi < 18.5) return { label: "کمبود وزن", color: "#0ea5e9", tip: "وزن شما کمتر از محدوده سالم است؛ با یک پزشک یا کارشناس تغذیه برای رسیدن به وزن مناسب مشورت کنید." };
  if (bmi < 25) return { label: "وزن نرمال", color: "#10b981", tip: "آفرین! وزن شما در محدوده سالم است؛ همین سبک زندگی را حفظ کنید." };
  if (bmi < 30) return { label: "اضافه وزن", color: "#f59e0b", tip: "کمی به محدوده سالم نزدیک‌تر شوید؛ ۳۰ دقیقه پیاده‌روی روزانه نقطه شروع عالی است." };
  if (bmi < 35) return { label: "چاقی درجه ۱", color: "#f97316", tip: "کاهش ۵ تا ۱۰ درصدی وزن، فشار خون و قند خون را به‌شکل محسوس بهتر می‌کند." };
  return { label: "چاقی درجه ۲ به بالا", color: "#ef4444", tip: "پیشنهاد می‌کنیم با پزشک برای برنامه کاهش وزن ایمن مشورت کنید." };
}

export function BmiView() {
  /* مورد ۱۳: مقدار در حال تایپ جدا نگه داشته می‌شود تا تایپ آزاد بهم‌نریزد؛
     محدودیت محدوده فقط هنگام ترک فیلد اعمال می‌شود */
  const [height, setHeight] = useState("170");
  const [weight, setWeight] = useState("68");

  const heightNum = Math.min(210, Math.max(120, Number(height) || 0));
  const weightNum = Math.min(180, Math.max(30, Number(weight) || 0));

  const bmi = useMemo(() => {
    const h = heightNum / 100;
    return h > 0 ? weightNum / (h * h) : 0;
  }, [heightNum, weightNum]);

  const cat = bmiCategory(bmi);
  const idealMin = Math.round(18.5 * (heightNum / 100) ** 2);
  const idealMax = Math.round(24.9 * (heightNum / 100) ** 2);
  const water = Math.round(weightNum * 33); /* ~33ml per kg */

  /* gauge geometry: semicircle 180°, BMI 14→38 */
  const clamped = Math.min(38, Math.max(14, bmi));
  const pct = (clamped - 14) / (38 - 14);
  const angle = -90 + pct * 180;
  const R = 88;
  const cx = 110;
  const cy = 105;
  const needleLen = 70;
  const nx = cx + needleLen * Math.cos((angle * Math.PI) / 180);
  const ny = cy + needleLen * Math.sin((angle * Math.PI) / 180);
  const arc = (from: number, to: number) => {
    const a1 = (-90 + ((from - 14) / 24) * 180) * (Math.PI / 180);
    const a2 = (-90 + ((to - 14) / 24) * 180) * (Math.PI / 180);
    const x1 = cx + R * Math.cos(a1);
    const y1 = cy + R * Math.sin(a1);
    const x2 = cx + R * Math.cos(a2);
    const y2 = cy + R * Math.sin(a2);
    return `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`;
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="خدمات دکتر ۲۴۷"
        title={<>محاسبه <span className="gradient-text">شاخص توده بدنی</span> (BMI)</>}
        subtitle="قد و وزن‌تان را تنظیم کنید تا BMI، محدوده وزن سالم و آب موردنیاز روزانه‌تان را ببینید."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* inputs */}
        <FadeIn className="rounded-3xl border bg-card p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Calculator className="h-6 w-6" />
            </span>
            <h3 className="font-bold">مشخصات شما</h3>
          </div>

          <div className="space-y-7">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <Label>قد</Label>
                <span className="rounded-lg bg-secondary px-2.5 py-1 text-sm font-black text-secondary-foreground">
                  {toFaDigits(heightNum)} سانتی‌متر
                </span>
              </div>
              <Slider
                value={[heightNum]}
                min={120}
                max={210}
                step={1}
                onValueChange={(v) => setHeight(String(v[0]))}
                aria-label="قد"
              />
              {/* مورد ۱۳: ورودی متنی بدون شمارنده — فقط تایپ با کیبورد */}
              <Input
                type="text"
                inputMode="numeric"
                value={height}
                onChange={(e) => setHeight(digitsOnly(e.target.value))}
                onBlur={() => {
                  const n = Number(height);
                  if (!n || n < 120) setHeight("120");
                  else if (n > 210) setHeight("210");
                }}
                placeholder="مثلاً 170"
                className="mt-3 h-10 w-28 rounded-xl text-center"
                style={{ direction: "ltr" }}
                aria-label="قد به سانتی‌متر"
              />
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <Label>وزن</Label>
                <span className="rounded-lg bg-secondary px-2.5 py-1 text-sm font-black text-secondary-foreground">
                  {toFaDigits(weightNum)} کیلوگرم
                </span>
              </div>
              <Slider
                value={[weightNum]}
                min={30}
                max={180}
                step={1}
                onValueChange={(v) => setWeight(String(v[0]))}
                aria-label="وزن"
              />
              <Input
                type="text"
                inputMode="numeric"
                value={weight}
                onChange={(e) => setWeight(digitsOnly(e.target.value))}
                onBlur={() => {
                  const n = Number(weight);
                  if (!n || n < 30) setWeight("30");
                  else if (n > 180) setWeight("180");
                }}
                placeholder="مثلاً 68"
                className="mt-3 h-10 w-28 rounded-xl text-center"
                style={{ direction: "ltr" }}
                aria-label="وزن به کیلوگرم"
              />
            </div>

            <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/5 p-4 text-sm leading-7 text-muted-foreground flex gap-2.5">
              <Info className="h-4 w-4 shrink-0 text-primary mt-1" />
              BMI معیار غربالگری است، نه تشخیص. برای ورزشکاران، زنان باردار و کودکان تفسیر آن متفاوت است؛ در صورت نیاز با پزشک مشورت کنید.
            </div>
          </div>
        </FadeIn>

        {/* result */}
        <FadeIn delay={0.1} className="rounded-3xl border bg-card p-6 sm:p-8">
          {/* gauge */}
          <div className="mx-auto w-fit">
            <svg width="220" height="130" viewBox="0 0 220 130" role="img" aria-label={`نمودار BMI برابر ${bmi.toFixed(1)}`}>
              <path d={arc(14, 18.5)} stroke="#0ea5e9" strokeWidth="16" fill="none" strokeLinecap="round" opacity={0.85} />
              <path d={arc(18.7, 24.8)} stroke="#10b981" strokeWidth="16" fill="none" opacity={0.85} />
              <path d={arc(25.2, 29.8)} stroke="#f59e0b" strokeWidth="16" fill="none" opacity={0.85} />
              <path d={arc(30.2, 38)} stroke="#ef4444" strokeWidth="16" fill="none" strokeLinecap="round" opacity={0.85} />
              <motion.g
                animate={{ rotate: angle }}
                transition={{ type: "spring", stiffness: 60, damping: 12 }}
                style={{ originX: `${cx}px`, originY: `${cy}px` }}
              >
                <line x1={cx} y1={cy} x2={cx + 52} y2={cy} stroke="currentColor" strokeWidth="4" strokeLinecap="round" className="text-foreground" transform={`rotate(90 ${cx} ${cy})`} />
              </motion.g>
              <circle cx={cx} cy={cy} r="7" className="fill-foreground" />
            </svg>
            <div className="-mt-6 text-center">
              <p className="text-4xl font-black" style={{ color: cat.color }}>
                {bmi.toFixed(1).replace(/[0-9]/g, (d) => toFaDigits(d)).replace(".", "٫")}
              </p>
              <p className="mt-1 text-sm font-bold" style={{ color: cat.color }}>
                {cat.label}
              </p>
            </div>
          </div>

          <p className="mt-5 rounded-2xl bg-secondary p-4 text-center text-sm leading-7 text-secondary-foreground">
            {cat.tip}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border p-4 text-center card-hover">
              <TrendingDown className="mx-auto mb-1.5 h-5 w-5 text-emerald-500" />
              <p className="text-xs font-semibold text-muted-foreground">محدوده وزن سالم شما</p>
              <p className="mt-1 font-black">
                {toFaDigits(idealMin)} تا {toFaDigits(idealMax)} <span className="text-xs font-medium">کیلوگرم</span>
              </p>
            </div>
            <div className="rounded-2xl border p-4 text-center card-hover">
              <Droplets className="mx-auto mb-1.5 h-5 w-5 text-cyan-500" />
              <p className="text-xs font-semibold text-muted-foreground">آب موردنیاز روزانه</p>
              <p className="mt-1 font-black">
                ≈ {toFaDigits((water / 1000).toFixed(1).replace(".", "٫"))} <span className="text-xs font-medium">لیتر</span>
              </p>
            </div>
          </div>

          <div
            className={cn(
              "mt-5 rounded-2xl p-4 text-center text-sm font-bold leading-7",
              bmi < 18.5 && "bg-sky-500/10 text-sky-600 dark:text-sky-400",
              bmi >= 18.5 && bmi < 25 && "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
              bmi >= 25 && bmi < 30 && "bg-amber-500/10 text-amber-600 dark:text-amber-400",
              bmi >= 30 && "bg-rose-500/10 text-rose-600 dark:text-rose-400"
            )}
          >
            <TrendingUp className="mb-0.5 inline h-4 w-4" />{" "}
            BMI = وزن (کیلوگرم) ÷ قد² (متر)
          </div>
        </FadeIn>
      </div>

      <FaqSection view="bmi" />
    </div>
  );
}
