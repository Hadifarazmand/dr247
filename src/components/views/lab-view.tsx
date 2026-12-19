"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FlaskConical,
  Keyboard,
  Loader2,
  MinusCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { postForm } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { toFaDigits } from "@/lib/types";

/* ================= انواع تحلیل آزمایش ================= */
interface LabTypeInfo {
  id: string;
  title: string;
  titleEn: string;
  image: string;
  desc: string;
  accept: string;
  tint: string;
}

const LAB_TYPES: LabTypeInfo[] = [
  {
    id: "full",
    title: "تفسیر کامل آزمایش",
    titleEn: "Full Lab Panel (Image / PDF)",
    image: "/images/lab-full.webp",
    desc: "هر برگه آزمایش خون یا شیمی خون — قند، چربی، کبد، کلیه و سلول‌های خونی — را کامل می‌خوانیم و همه آیتم‌ها را با محدوده مرجع توضیح می‌دهیم.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-teal-500 to-emerald-400",
  },
  {
    id: "urine",
    title: "تفسیر آزمایش ادرار",
    titleEn: "Urinalysis",
    image: "/images/lab-urine.webp",
    desc: "آزمایش کامل ادرار و کشت ادرار؛ پروتئین، نیتریت، لکوسیت استراز، کتون و معنی عبارت S و R در آنتی‌بیوگرام، همه به زبان ساده.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-amber-500 to-yellow-400",
  },
  {
    id: "anemia",
    title: "تفسیر آزمایش کم‌خونی",
    titleEn: "Anemia Profile",
    image: "/images/lab-anemia.webp",
    desc: "CBC، آهن، فریتین، TIBC، B12 و فولات؛ الگوی MCV را می‌خوانیم و می‌گوییم کم‌خونی از جنس فقر آهن است یا کمبود ویتامین.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-rose-500 to-red-400",
  },
  {
    id: "sperm",
    title: "تفسیر آزمایش اسپرم",
    titleEn: "Sperm Analysis (Spermogram)",
    image: "/images/lab-sperm.webp",
    desc: "اسپرموگرام بر اساس مرجع WHO؛ حجم، غلظت، تحرک کل و پیش‌رونده، مورفولوژی و حیات، هرکدام با مقایسه به حداقل مرجع.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-sky-500 to-blue-400",
  },
  {
    id: "prenatal",
    title: "تفسیر غربالگری جنین",
    titleEn: "Prenatal Screening",
    image: "/images/lab-prenatal.webp",
    desc: "غربالگری سه‌ماهه اول (NT، PAPP-A، hCG آزاد) و تست چهارتایی سه‌ماهه دوم؛ معنی «خطر ۱ از چند» و MoM را ساده توضیح می‌دهیم.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-pink-500 to-rose-400",
  },
  {
    id: "mammography",
    title: "تفسیر ماموگرافی",
    titleEn: "Mammography (BI-RADS)",
    image: "/images/lab-mammo.webp",
    desc: "گزارش ماموگرافی پستان؛ درجه BI-RADS از ۰ تا ۶، تراکم پستان و کلسیفیکاسیون‌ها، بدون نترساندن و با مسیر مراجعه درست.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-fuchsia-500 to-pink-400",
  },
  {
    id: "thyroid",
    title: "تفسیر آزمایش تیروئید",
    titleEn: "Thyroid Panel",
    image: "/images/lab-thyroid.webp",
    desc: "TSH، T3، T4، FT4 و آنتی‌بادی‌های Anti-TPO؛ الگوی کم‌کاری یا پرکاری آشکار و تحت‌بالینی را با توضیح ساده تشخیص می‌دهیم.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-cyan-500 to-teal-400",
  },
  {
    id: "ultrasound",
    title: "تفسیر سونوگرافی",
    titleEn: "Ultrasound Report",
    image: "/images/lab-ultrasound.webp",
    desc: "گزارش سونوگرافی؛ واژه‌های تخصصی مثل آنیکویک، هیپواکویک و داپلر را به زبان روزمره برگردانده و یافته‌ها را مرتب توضیح می‌دهیم.",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,.txt,.heic,.heif",
    tint: "from-violet-500 to-indigo-400",
  },
];

/* ================= نمایش نتیجه ================= */
interface LabFinding {
  name: string;
  value: string;
  unit: string;
  range: string;
  status: "normal" | "low" | "high" | "unknown";
  meaning: string;
}

interface LabAnalysis {
  documentType: string;
  readable: boolean;
  overall: string;
  findings: LabFinding[];
  advice: string[];
  urgency: "routine" | "soon" | "urgent";
  urgencyNote: string;
  /* وضعیت تحلیل: ai = سرویس ابری، local = موتور محلی رایگان، fallback = هیچ مسیری نخواند */
  mode?: "ai" | "local" | "fallback";
  /* کدام موتور تحلیل انجام داد (برای نمایش شفاف به بیمار) */
  engine?: string;
}

const MAX_MB = 8;

/* نمونهٔ متن برگه آزمایش — برای تست سریع مسیر «متن دستی» که همیشه و بدون عکس کار می‌کند */
const SAMPLE_LAB_TEXT = `SALAAM LABORATORY - Blood Test Report
Patient: Ali Ahmadi   Age/Sex: 42/M
Test                 Result   Unit       Reference Range
WBC                  11.5     10^3/uL    4.0 - 10.0
RBC                  5.1      10^6/uL    4.5 - 5.9
HGB                  9.6      g/dL       13.0 - 17.0
HCT                  35.0     %          40.0 - 50.0
PLT                  380      10^3/uL    150 - 450
FBS                  132      mg/dL      70 - 100
BUN                  22       mg/dL      15 - 45
Cr                   1.1      mg/dL      0.6 - 1.3
TG                   245      mg/dL      0 - 150
Chol                 215      mg/dL      0 - 200
ALT                  58       U/L        5 - 40
TSH                  3.2      mIU/L      0.4 - 4.5`;

const URGENCY_META: Record<LabAnalysis["urgency"], { label: string; cls: string }> = {
  routine: { label: "مراجعه عادی", cls: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30" },
  soon: { label: "چند روز آینده ویزیت کن", cls: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30" },
  urgent: { label: "تا ۲۴ ساعت آینده حتماً ویزیت کن", cls: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30" },
};

const STATUS_META: Record<LabFinding["status"], { icon: React.ElementType; cls: string; label: string }> = {
  high: { icon: TrendingUp, cls: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30", label: "بالا" },
  low: { icon: TrendingDown, cls: "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/30", label: "پایین" },
  normal: { icon: CheckCircle2, cls: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30", label: "نرمال" },
  unknown: { icon: MinusCircle, cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/10 dark:text-slate-300 dark:border-slate-500/30", label: "نامشخص" },
};

/* ================================================================ */

export function LabView() {
  /* نوع انتخاب‌شده؛ null یعنی در هاب ۸گانه هستیم */
  const [active, setActive] = useState<LabTypeInfo | null>(null);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 lg:py-12">
      <AnimatePresence mode="wait">
        {active ? (
          <motion.div
            key={"detail-" + active.id}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <LabTypeDetail typeInfo={active} onBack={() => setActive(null)} />
          </motion.div>
        ) : (
          <motion.div
            key="hub"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3 }}
          >
            <LabHub onPick={setActive} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= سوالات متداول ================= */}
      <FaqSection view="lab" />
    </div>
  );
}

/* ================= هاب: ۸ باکس منحصربه‌فرد ================= */
function LabHub({ onPick }: { onPick: (t: LabTypeInfo) => void }) {
  return (
    <div>
      <SectionTitle
        badge="تحلیل آزمایش با AI"
        title={<>نوع <span className="gradient-text">تفسیر</span> آزمایشت را انتخاب کن</>}
        subtitle="هشت تفسیر تخصصی با هوش مصنوعی و پایگاه دانش آزمایشگاهی دکتر ۲۴۷؛ دقیق‌تر و ساده‌تر از یک خوانش عمومی."
      />

      {/* معرفی RAG — باکس شیشه‌ای */}
      <FadeIn>
        <div className="glass mb-8 flex flex-col items-start gap-4 rounded-[2rem] border border-primary/25 p-5 sm:flex-row sm:items-center sm:p-6">
          <motion.span
            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30"
            animate={{ rotate: [0, -6, 6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <ShieldCheck className="h-6.5 w-6.5" />
          </motion.span>
          <p className="text-sm leading-7 text-muted-foreground">
            <b className="text-foreground">تفسیر دقیق‌تر با پایگاه دانش پزشکی:</b> قبل از هر تحلیل، موتور هوشمند دکتر ۲۴۷
            مستندات مرجع مرتبط (محدوده‌های استاندارد و الگوهای تفسیری همان نوع آزمایش) را از پایگاه دانش
            استخراج و به همراه برگه شما به مدل می‌دهد؛ یعنی جواب‌ها به‌جای حدس عمومی، مبتنی بر مرجع تخصصی است.
          </p>
        </div>
      </FadeIn>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {LAB_TYPES.map((t, i) => (
          <FadeIn key={t.id} delay={i * 0.05}>
            <button
              onClick={() => onPick(t)}
              className="group relative flex h-full w-full flex-col overflow-hidden rounded-[1.75rem] border bg-card text-right shadow-sm transition-all duration-500 hover:-translate-y-2 hover:border-primary/45 hover:shadow-2xl hover:shadow-teal-900/20"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <img
                  src={t.image}
                  alt={`تصویر گرافیکی ${t.title}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.07]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/15 to-transparent" />
                <span className={cn(
                  "absolute -bottom-0.5 right-3 flex h-10 w-10 translate-y-2 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100",
                  t.tint
                )}>
                  <FlaskConical className="h-5 w-5" />
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4 pt-2">
                <span className="text-[10px] font-bold text-violet-600/85 dark:text-violet-400/85" style={{ direction: "ltr", textAlign: "right" }}>
                  {t.titleEn}
                </span>
                <h3 className="text-[15px] font-black leading-snug transition-colors group-hover:text-primary">{t.title}</h3>
                <p className="mt-1 line-clamp-3 flex-1 text-[11px] leading-5 text-muted-foreground">{t.desc}</p>
                <span className="mt-2 flex items-center gap-1 text-[10px] font-black text-primary opacity-0 transition-all duration-300 group-hover:opacity-100">
                  شروع تفسیر
                  <ArrowRight className="h-3 w-3 rotate-180 transition-transform duration-300 group-hover:-translate-x-1" />
                </span>
              </div>
            </button>
          </FadeIn>
        ))}
      </div>

      <FadeIn delay={0.15}>
        <div className="mt-8 flex items-start gap-3 rounded-2xl border-2 border-amber-400/60 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
          <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-500" />
          <div className="text-sm leading-7">
            <p className="font-black text-amber-700 dark:text-amber-300">توجه بسیار مهم</p>
            <p className="mt-1 font-semibold text-amber-800/90 dark:text-amber-200/90">
              این تحلیل «صرفاً یک حدس احتمالی» است و به هیچ وجه قطعی نیست؛ جایگزین ویزیت پزشک و
              نظر متخصص آزمایشگاه نمی‌شود. برای تصمیم درمانی حتماً به پزشک مراجعه کنید.
            </p>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}

/* ================= صفحه جزئیات هر نوع ================= */
function LabTypeDetail({ typeInfo, onBack }: { typeInfo: LabTypeInfo; onBack: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  /* مورد ۵ کاربر: نمایش گام‌به‌گام کار تحلیل — خوانش چندلایه هم شفاف اعلام می‌شود */
  const ANALYSIS_STAGES = [
    `خواندن برگه ${typeInfo.title} روی سرور دکتر ۲۴۷…`,
    "خوانش چندلایهٔ تصویر (۴ حالت روشنایی/بزرگ‌نمایی)…",
    "استخراج مقادیر و محدوده‌های مرجع…",
    `تفسیر با موتور تخصصی همان آزمایش (${typeInfo.title})…`,
    "چیدن جمع‌بندی و توصیه‌ها…",
  ];
  const [stageIdx, setStageIdx] = useState(0);
  useEffect(() => {
    if (!analyzing) {
      setStageIdx(0);
      return;
    }
    const t = setInterval(() => setStageIdx((i) => Math.min(i + 1, ANALYSIS_STAGES.length - 1)), 2400);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analyzing]);
  const [result, setResult] = useState<LabAnalysis | null>(null);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  /* ورودی دستی متن برگه — راه مطمئن که همیشه تحلیل می‌دهد، حتی اگر عکس خوانده نشود */
  const [manualOpen, setManualOpen] = useState(false);
  const [manualText, setManualText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (f: File | null) => {
    if (!f) return;
    setError("");
    setResult(null);
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`حجم فایل بیشتر از ${toFaDigits(MAX_MB)} مگابایت است`);
      return;
    }
    setFile(f);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
  };

  const analyze = async () => {
    if (!file || analyzing) return;
    setAnalyzing(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("type", typeInfo.id);
      const res = await postForm<{ analysis: LabAnalysis }>("/api/lab/analyze", form);
      setResult(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تحلیل آزمایش");
    } finally {
      setAnalyzing(false);
    }
  };

  /* تحلیل از مسیر متن دستی — فایل متنی می‌سازد و به همان API می‌فرستد؛
     این مسیر بدون عکس و بدون OCR همیشه جواب می‌دهد */
  const analyzeManual = async () => {
    if (!manualText.trim() || analyzing) return;
    setAnalyzing(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", new File([manualText], "report.txt", { type: "text/plain" }));
      form.set("type", typeInfo.id);
      const res = await postForm<{ analysis: LabAnalysis }>("/api/lab/analyze", form);
      setResult(res.analysis);
      setManualText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تحلیل متن");
    } finally {
      setAnalyzing(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const abnormal = useMemo(
    () => result?.findings.filter((f) => f.status === "high" || f.status === "low") ?? [],
    [result]
  );

  return (
    <div className="mx-auto max-w-4xl">
      {/* مسیر برگشت */}
      <button
        onClick={() => {
          reset();
          onBack();
        }}
        className="mb-5 flex items-center gap-1.5 text-sm font-bold text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowRight className="h-4 w-4 rotate-180" />
        همه انواع تفسیر
      </button>

      {/* معرفی نوع + عکس گرافیکی در همان صفحه */}
      <FadeIn>
        <div className="overflow-hidden rounded-[2rem] border bg-card shadow-xl shadow-teal-900/10">
          <div className="grid md:grid-cols-5">
            {/* توضیح کلی در باکس مربوطه */}
            <div className="flex flex-col justify-center p-6 sm:p-8 md:col-span-3">
              <span className="mb-2 text-[11px] font-bold text-primary/85" style={{ direction: "ltr", textAlign: "right" }}>
                {typeInfo.titleEn}
              </span>
              <h2 className="text-xl font-black sm:text-2xl">{typeInfo.title}</h2>
              <p className="mt-3 text-sm leading-8 text-muted-foreground">{typeInfo.desc}</p>
              <p className="mt-3 rounded-xl bg-secondary/60 px-3.5 py-2.5 text-xs font-bold leading-6 text-secondary-foreground">
                فایل‌های قابل پذیرش: عکس (JPG/PNG/WebP)، PDF یا متن — حداکثر {toFaDigits(MAX_MB)} مگابایت
              </p>
              <p className="mt-2 rounded-xl border border-dashed border-primary/30 bg-primary/[0.04] px-3.5 py-2.5 text-xs font-semibold leading-6 text-muted-foreground">
                ↓ در کادر آپلود پایین، فایل را رها کن یا دکمه «انتخاب فایل آزمایش» را بزن.
              </p>
            </div>
            {/* عکس گرافیکی در همان صفحه */}
            <div className="relative min-h-48 md:col-span-2">
              <img
                src={typeInfo.image}
                alt={`تصویر گرافیکی ${typeInfo.title}`}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-card/60 md:bg-gradient-to-r" />
            </div>
          </div>
        </div>
      </FadeIn>

      {/* ===== ناحیه آپلود + نتیجه ===== */}
      <AnimatePresence mode="wait">
        {!result ? (
          <motion.div key="upload" exit={{ opacity: 0, y: -12 }} className="mt-6">
            {/* ورودی مخفی فایل — داخل کادر آپلود */}
            <input
              ref={inputRef}
              type="file"
              accept={typeInfo.accept}
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
              aria-label={`انتخاب فایل ${typeInfo.title}`}
            />
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOver(false);
                pick(e.dataTransfer.files?.[0] ?? null);
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-8 text-center transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:p-12",
                dragOver
                  ? "border-violet-500 bg-violet-500/10 scale-[1.01]"
                  : "border-violet-400/40 bg-violet-500/[0.04] hover:border-violet-500 hover:bg-violet-500/10"
              )}
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-xl shadow-violet-500/30 transition-transform duration-300 hover:scale-110">
                <UploadCloud className="h-8 w-8" />
              </span>
              <p className="text-lg font-black">{file ? "آماده تحلیلی؛ دکمه پایین را بزن" : "برگه آزمایش را اینجا رها کن"}</p>
              <p className="max-w-md text-xs leading-6 text-muted-foreground">
                هرچه عکس واضح‌تر و کامل‌تر باشد، تحلیل دقیق‌تر است. اسناد مرجع {typeInfo.title} به‌صورت خودکار در تحلیل اعمال می‌شود.
              </p>
              {/* دکمه انتخاب فایل — داخل همان کادر آپلود */}
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
                className="btn-accent mt-1 rounded-full px-7"
              >
                <UploadCloud className="h-5 w-5" />
                {file ? "انتخاب فایل دیگر" : "انتخاب فایل آزمایش"}
              </Button>

              {file && (
                <div className="mt-2 w-full max-w-md rounded-2xl border bg-card p-4">
                  <div className="flex items-center gap-3">
                    {preview ? (
                      <img src={preview} alt="پیش‌نمایش آزمایش" className="h-14 w-14 rounded-xl object-cover" />
                    ) : (
                      <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500">
                        <FlaskConical className="h-6 w-6" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 text-right">
                      <p className="truncate text-sm font-bold">{file.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {toFaDigits(Math.max(1, Math.round(file.size / 1024)))} کیلوبایت
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        reset();
                      }}
                      className="text-muted-foreground"
                    >
                      تغییر
                    </Button>
                  </div>
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!analyzing) analyze();
                    }}
                    disabled={analyzing}
                    className="mt-3 h-11 w-full rounded-xl bg-gradient-to-l from-violet-600 to-fuchsia-500 text-white hover:opacity-95"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        {ANALYSIS_STAGES[stageIdx]}
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-5 w-5" />
                        تحلیل کن!
                      </>
                    )}
                  </Button>
                  {/* مورد ۵ کاربر: نوار گام‌های تحلیل — کاربر می‌بیند سایت مشغول کدام کار است */}
                  {analyzing && (
                    <div className="mt-2.5 w-full rounded-2xl border border-violet-400/30 bg-violet-500/[0.06] p-3.5">
                      <div className="flex items-center gap-1.5">
                        {ANALYSIS_STAGES.map((s, i) => (
                          <span
                            key={s}
                            className={cn(
                              "h-1.5 flex-1 rounded-full transition-all duration-500",
                              i < stageIdx ? "bg-violet-500" : i === stageIdx ? "bg-gradient-to-l from-violet-600 to-fuchsia-500 animate-pulse" : "bg-violet-500/20"
                            )}
                            aria-hidden
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-center text-[11px] font-semibold leading-5 text-muted-foreground">
                        تحلیل روی خود سرور دکتر ۲۴۷ انجام می‌شود — عکس‌های واضح معمولاً تا ۳۰ ثانیه، عکس‌های موبایلی تا ۹۰ ثانیه؛ صفحه را نبند و کمی صبر کن.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-rose-500">
                  <AlertTriangle className="h-4 w-4" />
                  {error}
                </p>
              )}

              {/* ===== ورودی دستی متن برگه — راه مطمئن دوم که همیشه تحلیل می‌دهد ===== */}
              <div className="mt-5 w-full max-w-xl rounded-3xl border border-emerald-400/40 bg-emerald-500/[0.05] p-4 text-right">
                <button
                  type="button"
                  onClick={() => setManualOpen((o) => !o)}
                  className="flex w-full items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-2 text-sm font-black text-emerald-700 dark:text-emerald-300">
                    <Keyboard className="h-4 w-4" />
                    متن برگه را تایپ کن (راه مطمئن — بدون عکس)
                  </span>
                  <ChevronDown
                    className={cn("h-4 w-4 text-emerald-600 transition-transform duration-300", manualOpen && "rotate-180")}
                  />
                </button>
                {!manualOpen && (
                  <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
                    اگر عکس خوانده نشد یا برگه دم دست است، فقط نام آزمایش‌ها و عددشان را تایپ یا کپی کن — تحلیل فوری و کامل انجام می‌شود.
                  </p>
                )}
                <AnimatePresence>
                  {manualOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <textarea
                        value={manualText}
                        onChange={(e) => setManualText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            analyzeManual();
                          }
                        }}
                        dir="ltr"
                        spellCheck={false}
                        rows={7}
                        placeholder={"WBC  11.5   4.0-10.0\nHGB  9.6    13.0-17.0\nFBS  132    70-100\n..."}
                        className="mt-3 w-full rounded-2xl border border-emerald-300/60 bg-white p-3.5 text-[13px] leading-6 text-slate-800 shadow-inner outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:bg-black/30 dark:text-slate-100 dark:placeholder:text-slate-500"
                      />
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <Button
                          onClick={analyzeManual}
                          disabled={analyzing || !manualText.trim()}
                          className="h-10 rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 text-white hover:opacity-95"
                        >
                          {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                          تحلیل متن
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => setManualText(SAMPLE_LAB_TEXT)}
                          className="h-10 rounded-xl border-emerald-400/50 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                        >
                          پرکردن با نمونهٔ آزمایشی
                        </Button>
                        <span className="text-[10px] text-muted-foreground">Ctrl + Enter برای تحلیل سریع</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5">
            {/* header */}
            <div className="ring-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-black">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
                    <FlaskConical className="h-5 w-5" />
                  </span>
                  {result.documentType}
                </h2>
                <span className={cn("rounded-full border px-3 py-1 text-xs font-bold", URGENCY_META[result.urgency].cls)}>
                  {URGENCY_META[result.urgency].label}
                </span>
              </div>
              {result.mode === "local" && (
                <div className="mt-3 rounded-2xl border border-emerald-400/50 bg-emerald-500/10 px-4 py-3">
                  <p className="flex items-center gap-2 text-xs font-bold leading-6 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    این تحلیل با «موتور محلی رایگان» انجام شد — عکس روی خود سرور خوانده و با مراجع پزشکی ارزیابی شده است؛ بدون هیچ هزینه و بدون ارسال برگه به سرویس بیرونی.
                  </p>
                  <p className="mt-1.5 text-[11px] leading-5 text-emerald-700/80 dark:text-emerald-200/80">
                    این تحلیل قاعده‌محور است و جایگزین نظر پزشک نمی‌شود؛ اگر تحلیل هوشمند ابری با مدل‌های جدیدتر هم بخواهید، مدیر سایت می‌تواند یک کلید رایگان از پنل مدیریت ثبت کند.
                  </p>
                </div>
              )}
              {result.mode === "fallback" && (
                <div className="mt-3 rounded-2xl border border-amber-300/60 bg-amber-500/10 px-4 py-3">
                  <p className="flex items-center gap-2 text-xs font-bold leading-6 text-amber-700 dark:border-amber-500/40 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    این‌بار نتوانستیم برگه را بخوانیم؛ احتمالاً تصویر نامشخص بوده است. می‌توانی با عکس واضح‌تر دوباره تلاش کنی — یا سریع‌ترین راه: متن برگه را تایپ کن.
                  </p>
                  <Button
                    onClick={() => {
                      reset();
                      setManualOpen(true);
                    }}
                    className="mt-2.5 h-9 rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 px-4 text-white hover:opacity-95"
                  >
                    <Keyboard className="h-4 w-4" />
                    تایپ متن برگه (تحلیل فوری)
                  </Button>
                  <p className="mt-1.5 text-[11px] leading-5 text-amber-700/80 dark:text-amber-200/80">
                    فایل را نزد خودت نگه دار و در ویزیت به پزشک نشان بده.
                  </p>
                </div>
              )}
              <p className="mt-4 whitespace-pre-line rounded-2xl bg-secondary p-4 text-sm leading-8 text-secondary-foreground">
                {result.overall}
              </p>
              {result.urgencyNote && (
                <p className="mt-3 text-xs font-semibold text-muted-foreground">{result.urgencyNote}</p>
              )}
            </div>

            {/* findings */}
            {result.findings.length > 0 && (
              <div className="rounded-3xl border bg-card p-6">
                <h3 className="mb-4 font-bold">
                  خوانش آیتم‌ها ({toFaDigits(result.findings.length)} مورد)
                  {abnormal.length > 0 && (
                    <span className="mr-2 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-black text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                      {toFaDigits(abnormal.length)} مورد خارج از محدوده
                    </span>
                  )}
                </h3>
                {/* ← اصلاح موبایل: همهٔ آیتم‌ها داخل «یک کادر» با اسکرول افقی
                    (خواستهٔ کاربر — به‌جای لیست بلند عمودی که کاربر را خسته می‌کند).
                    در دسکتاپ (sm به بالا) شبکهٔ دو ستونه با اسکرول عمودی می‌ماند. */}
                <p className="mb-2 flex items-center justify-end gap-1 text-[11px] font-bold text-muted-foreground sm:hidden">
                  <span dir="ltr">←</span> برای دیدن همهٔ آیتم‌ها، کادر را به چپ بکش
                </p>
                <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pl-1 sm:max-h-[26rem] sm:grid sm:grid-cols-2 sm:gap-2.5 sm:overflow-x-hidden sm:overflow-y-auto sm:pb-0">
                  {result.findings.map((f, i) => {
                    const meta = STATUS_META[f.status] ?? STATUS_META.unknown;
                    const Icon = meta.icon;
                    return (
                      <div key={i} className={cn("w-[16.5rem] shrink-0 snap-start rounded-2xl border p-3.5 sm:w-auto", meta.cls)}>
                        <div className="flex flex-wrap items-center gap-2">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="text-sm font-black">{f.name}</span>
                          <span className="text-sm font-bold">{f.value} {f.unit}</span>
                          {f.range && (
                            <span className="text-[10px] opacity-75">(محدوده: {f.range})</span>
                          )}
                          <span className="mr-auto rounded-full bg-white/60 px-2 py-0.5 text-[10px] font-bold dark:bg-black/20">{meta.label}</span>
                        </div>
                        {f.meaning && (
                          <p className="mt-1.5 pr-6 text-xs leading-6 opacity-90">{f.meaning}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* advice */}
            {result.advice.length > 0 && (
              <div className="rounded-3xl border bg-card p-6">
                <h3 className="mb-3 font-bold">توصیه‌ها</h3>
                <ul className="space-y-2">
                  {result.advice.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm leading-7 text-muted-foreground">
                      <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* disclaimer again */}
            <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-center dark:border-rose-500/40 dark:bg-rose-500/10">
              <p className="text-sm font-black leading-7 text-rose-700 dark:text-rose-300">
                ⚠️ به‌خاطر بسپار: این خوانش فقط «احتمالی» است و ممکن است اشتباه باشد.
                برای تصمیم قطعی حتماً به پزشک یا آزمایشگاه مراجعه کن.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={reset} className="rounded-full border-violet-400/50 hover:bg-violet-500/10">
                <RefreshCw className="h-4 w-4" />
                تحلیل فایل دیگر در همین نوع
              </Button>
              <Button variant="outline" onClick={onBack} className="rounded-full border-primary/30 hover:bg-primary/10">
                انتخاب نوع تفسیر دیگر
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
