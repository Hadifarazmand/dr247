"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Loader2,
  MapPin,
  Minus,
  PackageCheck,
  Phone,
  Pill,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  User,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { OrderProgress } from "@/components/order-progress";
import { useAppNav } from "@/components/app-nav";
import { publicFetch, postForm } from "@/lib/api-client";
import { DRUG_TYPES, INSURANCE_OPTIONS, type MedItem, type MedRequestClient } from "@/lib/med-order";
import { isValidMobile, sanitizePhoneInput } from "@/lib/phone";
import { cn, copyText } from "@/lib/utils";
import { toFaDigits } from "@/lib/types";

/* ============================================================
   فلو جدید «سفارش دارو» — سفارش دارو بدون مراجعه حضوری و بدون ویزیت
   ۷ گام: موبایل ← اطلاعات شما ← گیرنده ← نسخه/دارو ← بیمه ← آدرس ← ثبت
   همه مراحل با انیمیشن نرم جابه‌جا می‌شوند و برای موبایل بهینه‌اند.
   ============================================================ */

const STEPS = [
  { key: "phone", label: "موبایل", icon: Smartphone },
  { key: "profile", label: "اطلاعات شما", icon: User },
  { key: "recipient", label: "گیرنده سفارش", icon: Users },
  { key: "prescription", label: "نسخه یا دارو", icon: FileText },
  { key: "insurance", label: "بیمه", icon: ShieldCheck },
  { key: "address", label: "محل تحویل", icon: MapPin },
  { key: "payment", label: "روش پرداخت", icon: Wallet },
];

/** فقط رقم لاتین — برای کد ملی، کد رهگیری نسخه و سن */
function onlyDigits(raw: string, max: number): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(raw)
    .replace(/[۰-۹]/g, (d) => String(fa.indexOf(d)))
    .replace(/\D/g, "")
    .slice(0, max);
}

function fileLabel(size: number): string {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} مگابایت`;
  return `${Math.max(1, Math.round(size / 1024))} کیلوبایت`;
}

/* ---------- عنوان مرحله با آیکون و توضیح ---------- */
function StepHeader({
  icon: Icon,
  title,
  desc,
}: {
  icon: typeof Phone;
  title: string;
  desc: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-lg shadow-emerald-500/25"
      >
        <Icon className="h-6 w-6" />
      </motion.span>
      <div className="min-w-0 pt-0.5">
        <h2 className="text-lg font-black leading-7">{title}</h2>
        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{desc}</p>
      </div>
    </div>
  );
}

/* ============================================================
   جعبه پرداخت کارت به کارت «سفارش مستقل دارو» — بعد از ثبت سفارش
   کارت اختصاصی داروخانه + نام صاحب حساب (تنظیمات ادمین، رمزنگاری‌شده)
   + آپلود اجباری عکس رسید و شماره رسید واریز — فیش برای تایید ادمین می‌رود
   ============================================================ */
function DirectOrderCardPay({ code, uploaded }: { code: string; uploaded: boolean }) {
  const [cardNumber, setCardNumber] = useState("");
  const [holderName, setHolderName] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [tracking, setTracking] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(uploaded);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    publicFetch<{ cardNumber?: string; holderName?: string }>("/api/payments/config?type=pharmacy")
      .then((d) => {
        setCardNumber(d.cardNumber ?? "");
        setHolderName(d.holderName ?? "");
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const trackingLatin = onlyDigits(tracking, 24);
  const canSubmit = Boolean(file) && trackingLatin.length >= 4 && !busy;

  const pickFile = (f: File | null) => {
    setErr("");
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
      setErr("فقط عکس رسید (JPG / PNG / WebP) پذیرفته می‌شود");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setErr(`حجم عکس حداکثر ${toFaDigits(8)} مگابایت است`);
      return;
    }
    setFile(f);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.set("code", code);
      form.set("receipt", file as File);
      form.set("tracking", trackingLatin);
      await postForm<{ ok: boolean }>("/api/med-order/receipt", form);
      setSent(true);
      setFile(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطا در ثبت رسید. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mt-4 flex items-start gap-3 rounded-2xl border-2 border-emerald-400/60 bg-emerald-500/[0.07] p-4"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
          <CheckCircle2 className="h-5.5 w-5.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">
            فیش واریز سفارش شما ثبت شد
          </p>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            رسید شما برای بررسی و تایید به مدیریت داروخانه ارسال شد؛ به‌زودی نتیجه از طریق زنگوله اعلان و بخش پیگیری به شما اعلام می‌شود.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.45 }}
      className="mt-5 rounded-2xl border border-amber-300/60 bg-amber-500/[0.05] p-4 sm:p-5"
    >
      <p className="mb-3 flex items-center gap-2 text-sm font-black text-amber-700 dark:text-amber-300">
        <CreditCard className="h-4.5 w-4.5" />
        پرداخت کارت به کارت — کارت اختصاصی داروخانه
      </p>

      {/* کارت بانکی داروخانه */}
      <div className="rounded-2xl border border-amber-400/50 bg-card p-3.5">
        {loaded && cardNumber ? (
          <>
            <p dir="ltr" className="select-all text-center text-lg font-black tracking-[0.14em] text-amber-700 dark:text-amber-200">
              {cardNumber}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-muted-foreground">
                نام صاحب حساب: <span className="font-black text-foreground">{holderName || "به‌زودی اعلام می‌شود"}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  void copyText(cardNumber.replace(/-/g, "")).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  });
                }}
                className="flex h-8 items-center gap-1.5 rounded-xl border border-amber-300/60 bg-card px-3 text-[11px] font-black text-amber-700 transition-colors hover:bg-amber-500 hover:text-white dark:text-amber-200"
                aria-label="کپی شماره کارت"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "کپی شد" : "کپی شماره کارت"}
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
              مبلغ دقیق داروها را کارشناس داروخانه پس از بررسی سفارش با شما تماس می‌گیرد و اعلام می‌کند.
            </p>
          </>
        ) : (
          <p className="text-[11px] font-bold leading-6 text-muted-foreground">
            {loaded ? "شماره کارت اختصاصی داروخانه هنوز توسط مدیریت ثبت نشده است؛ پس از تماس کارشناس داروخانه، مبلغ را طبق راهنمایی واریز کنید." : "…"}
          </p>
        )}
      </div>

      {/* آپلود عکس رسید — اجباری */}
      <p className="mb-1.5 mt-4 text-xs font-black">
        عکس رسید انتقال وجه <span className="text-rose-500">*</span>
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
      />
      {file ? (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-primary/40 bg-primary/[0.04] p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FileText className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">{file.name}</p>
            <p className="text-[10px] text-muted-foreground">{fileLabel(file.size)}</p>
          </div>
          <button
            type="button"
            onClick={() => setFile(null)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
            aria-label="حذف عکس رسید"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-amber-400/60 bg-card px-4 py-4 transition-all hover:border-amber-500 hover:bg-amber-500/[0.06]"
        >
          <Upload className="h-5 w-5 text-amber-600" />
          <span className="text-xs font-black text-amber-700 dark:text-amber-300">انتخاب عکس رسید انتقال وجه</span>
          <span className="text-[10px] text-muted-foreground">JPG / PNG / WebP — حداکثر ۸ مگابایت</span>
        </button>
      )}

      {/* شماره رسید فیش واریزی — اجباری و فقط عدد */}
      <p className="mb-1.5 mt-4 text-xs font-black">
        شماره رسید فیش واریزی <span className="text-rose-500">*</span>
      </p>
      <Input
        value={tracking}
        onChange={(e) => setTracking(e.target.value)}
        inputMode="numeric"
        placeholder="شماره رسید روی فیش واریزی — فقط رقم"
        dir="ltr"
        style={{ textAlign: "center", letterSpacing: "0.12em" }}
        className="h-12 rounded-xl font-mono text-base font-black"
      />

      {err && (
        <p className="mt-3 rounded-xl border border-rose-300/60 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-300">
          {err}
        </p>
      )}

      <Button
        type="button"
        onClick={() => void submit()}
        disabled={!canSubmit}
        className="btn-med mt-4 h-12 w-full rounded-xl text-sm font-black"
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
        {busy ? "در حال ارسال رسید…" : "ثبت فیش واریز سفارش"}
      </Button>
      <p className="mt-2 text-center text-[10.5px] leading-5 text-muted-foreground">
        تا تایید مدیریت داروخانه، سفارش در مرحله بررسی می‌ماند؛ وضعیت را در بخش پیگیری زنده می‌بینید.
      </p>
    </motion.div>
  );
}

/* ---------- کارت انتخابی بزرگ (خودم/شخص دیگر، بله/خیر) ---------- */
function ChoiceCard({
  selected,
  onClick,
  icon: Icon,
  title,
  desc,
  tone = "primary",
}: {
  selected: boolean;
  onClick: () => void;
  icon: typeof User;
  title: string;
  desc: string;
  tone?: "primary" | "amber";
}) {
  const toneActive =
    tone === "amber"
      ? "border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-300 shadow-lg shadow-amber-500/15"
      : "border-primary bg-primary/10 text-primary shadow-lg shadow-primary/15";
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={cn(
        "group relative flex flex-1 flex-col items-center gap-2 rounded-2xl border-2 bg-card p-4 text-center transition-all duration-300 sm:p-5",
        selected ? toneActive : "border-border hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
      )}
    >
      <motion.span
        animate={selected ? { scale: [1, 1.15, 1] } : {}}
        transition={{ duration: 0.45 }}
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-2xl transition-colors duration-300",
          selected
            ? tone === "amber"
              ? "bg-amber-500 text-white"
              : "bg-primary text-primary-foreground"
            : "bg-secondary text-muted-foreground group-hover:text-foreground"
        )}
      >
        <Icon className="h-5.5 w-5.5" />
      </motion.span>
      <span className="text-sm font-black">{title}</span>
      <span className="text-[11px] leading-5 text-muted-foreground">{desc}</span>
      {selected && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute -top-2.5 left-3 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md"
        >
          <Check className="h-3.5 w-3.5" />
        </motion.span>
      )}
    </motion.button>
  );
}

/* ---------- ردیف خلاصه اطلاعات ---------- */
function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-dashed border-border/70 py-2 last:border-0">
      <span className="shrink-0 text-[11px] font-bold text-muted-foreground">{label}</span>
      <span className="text-left text-xs font-black">{value}</span>
    </div>
  );
}

/* ---------- سازنده لیست دارو (وقتی نسخه ندارند) ---------- */
function DrugBuilder({
  items,
  onAdd,
  onRemove,
}: {
  items: MedItem[];
  onAdd: (item: MedItem) => void;
  onRemove: (index: number) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<string>(DRUG_TYPES[0]);
  const [qty, setQty] = useState(1);
  const nameRef = useRef<HTMLInputElement>(null);

  const add = () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) return;
    onAdd({ name: cleanName, type, qty });
    /* بعد از هر ثبت، فرم اولیه خالی می‌شود تا داروی بعدی سریع ثبت شود */
    setName("");
    setType(DRUG_TYPES[0]);
    setQty(1);
    nameRef.current?.focus();
  };

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-muted-foreground">نام دارو</label>
            <Input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              placeholder="مثلاً: استامینوفن"
              className="h-12 rounded-xl"
            />
          </div>
          <div className="sm:w-44">
            <label className="mb-1.5 block text-xs font-bold text-muted-foreground">نوع دارو</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="h-12 w-full rounded-xl border bg-background px-3 text-sm font-bold transition-colors hover:border-primary/50"
            >
              {DRUG_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-muted-foreground">تعداد سفارش</label>
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border bg-card text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 disabled:opacity-40"
                disabled={qty <= 1}
                aria-label="کاهش تعداد"
              >
                <Minus className="h-4.5 w-4.5" />
              </motion.button>
              <span
                className="flex h-11 w-14 items-center justify-center rounded-xl border bg-primary/5 text-base font-black"
                aria-live="polite"
              >
                {toFaDigits(qty)}
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border bg-card text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 disabled:opacity-40"
                disabled={qty >= 99}
                aria-label="افزایش تعداد"
              >
                <Plus className="h-4.5 w-4.5" />
              </motion.button>
            </div>
          </div>

          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
            <Button
              type="button"
              onClick={add}
              disabled={name.trim().length < 2}
              className="btn-accent relative h-12 rounded-2xl px-5 text-sm font-black disabled:opacity-50"
            >
              <Plus className="h-4.5 w-4.5" />
              افزودن به لیست سفارش
            </Button>
          </motion.div>
        </div>
      </div>

      {/* لیست داروهای ثبت‌شده */}
      <AnimatePresence initial={false}>
        {items.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-4">
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-black text-primary">
                <ShoppingBag className="h-4 w-4" />
                لیست سفارش شما ({toFaDigits(items.length)} قلم)
              </p>
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {items.map((it, i) => (
                    <motion.li
                      key={`${it.name}-${i}`}
                      initial={{ opacity: 0, x: -14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 14, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.25 }}
                      className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2.5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Pill className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-xs font-black">{it.name}</span>
                      <span className="shrink-0 rounded-md bg-secondary px-2 py-0.5 text-[10px] font-black text-muted-foreground">
                        {it.type}
                      </span>
                      <span className="shrink-0 text-[11px] font-black text-primary">× {toFaDigits(it.qty)}</span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        onClick={() => onRemove(i)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-500/10"
                        aria-label={`حذف ${it.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </motion.button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================================================ */

export function MedOrderView() {
  const nav = useAppNav();

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);

  /* گام ۱ — موبایل */
  const [phone, setPhone] = useState("");
  /* گام ۲ — اطلاعات سفارش‌دهنده */
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"" | "مرد" | "زن">("");
  const [age, setAge] = useState("");
  /* گام ۳ — گیرنده سفارش */
  const [recipientType, setRecipientType] = useState<"" | "self" | "other">("");
  const [rName, setRName] = useState("");
  const [rNationalId, setRNationalId] = useState("");
  const [rPhone, setRPhone] = useState("");
  const [rGender, setRGender] = useState<"" | "مرد" | "زن">("");
  const [rInsurance, setRInsurance] = useState("");
  /* گام ۴ — نسخه یا لیست دارو */
  const [rxAnswer, setRxAnswer] = useState<"" | "yes" | "no">("");
  const [rxType, setRxType] = useState<"" | "electronic" | "paper">("");
  const [rxCode, setRxCode] = useState("");
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [items, setItems] = useState<MedItem[]>([]);
  /* گام ۵ — بیمه */
  const [insurance, setInsurance] = useState("");
  const [insuranceOther, setInsuranceOther] = useState("");
  const [notes, setNotes] = useState("");
  /* گام ۶ — محل تحویل */
  const [address, setAddress] = useState("");
  /* گام ۷ — روش پرداخت — cash (کارتخوان در محل) یا card (کارت به کارت + فیش اختصاصی داروخانه) */
  const [payMethod, setPayMethod] = useState<"cash" | "card">("cash");

  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<MedRequestClient | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  /* پیش‌پرکردن با حساب بیمار — اگر وارد حساب شده باشد */
  useEffect(() => {
    publicFetch<{ patient: { fullName: string; phone: string } }>("/api/patient/me")
      .then((r) => {
        setPhone((p) => p || r.patient.phone);
        setFullName((f) => f || r.patient.fullName);
      })
      .catch(() => {});
  }, []);

  /* تغییر ۵: تعرفهٔ سرویس سفارش دارو — از تنظیمات ادمین خوانده می‌شود */
  const [medFee, setMedFee] = useState<number | null>(null);
  useEffect(() => {
    publicFetch<{ fee: number }>("/api/med-order/fee")
      .then((r) => setMedFee(Number(r.fee) || 0))
      .catch(() => setMedFee(null));
  }, []);

  const goTo = useCallback(
    (next: number) => {
      setDir(next > step ? 1 : -1);
      setStep(next);
      setErrorMsg("");
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    },
    [step]
  );

  /* ---------- اعتبارسنجی هر گام ---------- */
  const stepValid = useMemo((): boolean => {
    switch (step) {
      case 0:
        return isValidMobile(phone);
      case 1:
        return fullName.trim().length >= 3 && (gender === "مرد" || gender === "زن") && Number(age) >= 1 && Number(age) <= 120;
      case 2:
        if (recipientType === "self") return true;
        if (recipientType === "other")
          return (
            rName.trim().length >= 3 &&
            /^\d{10}$/.test(rNationalId) &&
            isValidMobile(rPhone) &&
            (rGender === "مرد" || rGender === "زن") &&
            rInsurance !== ""
          );
        return false;
      case 3:
        if (rxAnswer === "yes") {
          if (rxType === "electronic") return /^\d{5}$/.test(rxCode);
          if (rxType === "paper") return !!rxFile;
          return false;
        }
        return rxAnswer === "no" && items.length > 0;
      case 4:
        return insurance !== "" && (insurance !== "سایر" || insuranceOther.trim().length >= 2);
      case 5:
        return address.trim().length >= 10;
      case 6:
        return payMethod === "cash" || payMethod === "card";
      default:
        return false;
    }
  }, [step, phone, fullName, gender, age, recipientType, rName, rNationalId, rPhone, rGender, rInsurance, rxAnswer, rxType, rxCode, rxFile, items, insurance, insuranceOther, address, payMethod]);

  const insuranceValue = insurance === "سایر" ? insuranceOther.trim() : insurance;

  /* ---------- ثبت نهایی ---------- */
  const submit = async () => {
    if (submitting || !stepValid) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const form = new FormData();
      form.set("phone", phone);
      form.set("fullName", fullName.trim());
      form.set("gender", gender);
      form.set("age", age);
      form.set("recipientType", recipientType === "other" ? "other" : "self");
      if (recipientType === "other") {
        form.set("recipientName", rName.trim());
        form.set("recipientNationalId", rNationalId);
        form.set("recipientPhone", rPhone);
        form.set("recipientGender", rGender);
        form.set("recipientInsurance", rInsurance);
      }
      form.set("hasPrescription", String(rxAnswer === "yes"));
      if (rxAnswer === "yes") {
        form.set("prescriptionType", rxType);
        if (rxType === "electronic") form.set("prescriptionCode", rxCode);
        if (rxType === "paper" && rxFile) form.set("prescriptionFile", rxFile);
      } else {
        form.set("items", JSON.stringify(items));
      }
      form.set("insuranceName", insuranceValue);
      form.set("notes", notes.trim());
      form.set("address", address.trim());
      /* روش پرداخت — بیمار انتخاب می‌کند؛ کارت به کارت به حساب اختصاصی داروخانه واریز می‌شود */
      form.set("paymentMethod", payMethod);

      const res = await postForm<{ order: MedRequestClient }>("/api/med-order", form);
      setDone(res.order);
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در ثبت درخواست");
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- صفحه موفقیت ---------- */
  if (done) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-10 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[2rem] border bg-card p-6 text-center shadow-2xl sm:p-10"
        >
          {/* پس‌زمینه جشن */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-emerald-500/[0.07] via-transparent to-teal-500/[0.05]" aria-hidden />
          <motion.span
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.15 }}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.6rem] bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-xl shadow-emerald-500/30"
          >
            <PackageCheck className="h-10 w-10" />
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mt-5 text-2xl font-black leading-9"
          >
            درخواست سفارش دارو ثبت شد
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.33 }}
            className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground"
          >
            سفارش شما رسید و در انتظار بررسی داروخانه است. روند آماده‌سازی و ارسال، مرحله‌به‌مرحله
            همین‌جا و در بخش «پیگیری پرونده» نمایش داده می‌شود.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="mx-auto mt-5 w-fit rounded-2xl border border-emerald-400/40 bg-emerald-500/[0.08] px-6 py-3"
          >
            <p className="text-[10px] font-bold text-muted-foreground">کد رهگیری مرسوله</p>
            <p className="mt-0.5 text-2xl font-black tracking-wide text-emerald-600 dark:text-emerald-300" style={{ direction: "ltr" }}>
              {done.code}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="mt-7 text-right"
          >
            <OrderProgress status={done.status} />
          </motion.div>

          {/* پرداخت کارت به کارت سفارش مستقل — کارت اختصاصی داروخانه + آپلود فیش + شماره رسید */}
          {done.paymentMethod === "card" && done.paymentStatus !== "paid" && (
            <DirectOrderCardPay code={done.code} uploaded={done.receiptStatus === "uploaded"} />
          )}
          {done.paymentMethod === "card" && done.paymentStatus === "paid" && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-500/[0.08] p-3 text-xs font-black text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4.5 w-4.5" />
              پرداخت این سفارش تایید شده است.
            </p>
          )}

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="mt-7 flex flex-col gap-2.5 sm:flex-row"
          >
            <Button
              onClick={() => nav.navigate("track", { code: done.code })}
              className="btn-accent relative h-12 flex-1 rounded-2xl text-sm font-black"
            >
              <Truck className="h-4.5 w-4.5" />
              پیگیری پرونده
            </Button>
            <Button
              variant="outline"
              onClick={() => nav.navigate("home")}
              className="h-12 flex-1 rounded-2xl border-primary/30 text-sm font-black hover:bg-primary/10"
            >
              بازگشت به صفحه اصلی
            </Button>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  /* ---------- ویزارد ---------- */
  const stepError =
    errorMsg ||
    (step === 0 && phone.length > 0 && !isValidMobile(phone)
      ? "شماره موبایل باید دقیقاً ۱۱ رقم و با ۰۹ شروع شود"
      : step === 1 && age.length > 0 && !(Number(age) >= 1 && Number(age) <= 120)
        ? "سن باید عددی بین ۱ تا ۱۲۰ باشد"
        : step === 2 && recipientType === "other" && rNationalId.length > 0 && !/^\d{10}$/.test(rNationalId)
          ? "کد ملی باید دقیقاً ۱۰ رقم باشد"
          : step === 2 && recipientType === "other" && rPhone.length > 0 && !isValidMobile(rPhone)
            ? "شماره همراه گیرنده باید دقیقاً ۱۱ رقم و با ۰۹ شروع شود"
            : step === 3 && rxAnswer === "yes" && rxType === "electronic" && rxCode.length > 0 && !/^\d{5}$/.test(rxCode)
              ? "کد رهگیری نسخه الکترونیک دقیقاً ۵ رقم است (مثل کدی که پزشک نوشته)"
              : "");

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-8 sm:px-6 sm:pt-10">
      <div ref={topRef} />

      {/* سرصفحه فلو */}
      <div className="mb-6 text-center">
        <motion.h1
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-center gap-2 text-2xl font-black"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-lg shadow-emerald-500/25">
            <Truck className="h-6 w-6" />
          </span>
          سفارش دارو
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="mt-2 text-sm text-muted-foreground">
          ارسال داروی شما بدون مراجعه حضوری — تحویل در منزل
        </motion.p>
      </div>

      {/* نوار مراحل — مورد ۱۳: با عنوان گام در موبایل */}
      <div className="mb-7">
        <div className="flex items-center">
          {STEPS.map((s, i) => {
            const reached = i < step;
            const current = i === step;
            const Icon = s.icon;
            return (
              <div key={s.key} className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")}>
                <div className="flex flex-col items-center gap-1.5">
                  <motion.span
                    animate={current ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                    transition={current ? { duration: 2, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-2xl border-2 transition-all duration-500",
                      current
                        ? "border-transparent bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-lg shadow-emerald-500/30"
                        : reached
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : "border-border bg-card text-muted-foreground/50"
                    )}
                  >
                    {reached ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                  </motion.span>
                  <span className={cn("hidden text-[9px] font-black sm:block", current ? "text-foreground" : reached ? "text-emerald-600 dark:text-emerald-300" : "text-muted-foreground/60")}>
                    {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="mx-1 h-0.5 flex-1 overflow-hidden rounded-full bg-border sm:mx-2">
                    <motion.div
                      initial={false}
                      animate={{ width: reached ? "100%" : "0%" }}
                      transition={{ duration: 0.5, ease: "easeOut" }}
                      className="h-full bg-gradient-to-l from-emerald-500 to-teal-400"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* مورد ۱۳: عنوان گام جاری در موبایل — چون برچسب‌ها فقط در دسکتاپ دیده می‌شوند */}
        <motion.p
          key={step}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 text-center text-[11px] font-black text-primary sm:hidden"
        >
          گام {(step + 1).toLocaleString("fa-IR")} از {STEPS.length.toLocaleString("fa-IR")} — {STEPS[step].label}
        </motion.p>
      </div>

      {/* محتوای مرحله */}
      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step}
          custom={dir}
          initial={{ opacity: 0, x: dir > 0 ? 44 : -44 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir > 0 ? -44 : 44 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* ===== گام ۱: موبایل ===== */}
          {step === 0 && (
            <div className="rounded-[1.75rem] border bg-card p-5 shadow-sm sm:p-7">
              <StepHeader icon={Smartphone} title="شماره موبایل خود را وارد کنید" desc="برای هماهنگی سفارش و اطلاع‌رسانی مراحل ارسال با شما تماس گرفته می‌شود." />
              <div className="relative">
                <Phone className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary/50" />
                <Input
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                  placeholder="09xxxxxxxxx"
                  inputMode="tel"
                  maxLength={11}
                  style={{ direction: "ltr", textAlign: "left", paddingLeft: "3rem" }}
                  className="h-14 rounded-2xl border-2 text-lg font-black tracking-widest transition-all focus:border-primary focus-visible:ring-primary/30"
                />
                {isValidMobile(phone) && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500">
                    <CheckCircle2 className="h-5 w-5" />
                  </motion.span>
                )}
              </div>
              {phone.length === 11 && !isValidMobile(phone) && (
                <p className="mt-2 text-xs font-bold text-rose-500">شماره باید با ۰۹ شروع شود و دقیقاً ۱۱ رقم باشد</p>
              )}
            </div>
          )}

          {/* ===== گام ۲: اطلاعات شما ===== */}
          {step === 1 && (
            <div className="rounded-[1.75rem] border bg-card p-5 shadow-sm sm:p-7">
              <StepHeader icon={User} title="اطلاعات خود را وارد کنید" desc="نام و نام خانوادگی، جنسیت و سن سفارش‌دهنده." />
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">نام و نام خانوادگی</label>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثلاً: زهرا محمدی"
                    className="h-12 rounded-xl"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">جنسیت</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(["زن", "مرد"] as const).map((g) => (
                      <motion.button
                        key={g}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setGender(g)}
                        className={cn(
                          "h-12 rounded-xl border-2 text-sm font-black transition-all duration-300",
                          gender === g
                            ? "border-primary bg-primary/10 text-primary shadow-md shadow-primary/10"
                            : "border-border hover:border-primary/40"
                        )}
                      >
                        {g}
                      </motion.button>
                    ))}
                  </div>
                </div>
                <div className="max-w-44">
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">سن</label>
                  <Input
                    value={age}
                    onChange={(e) => setAge(onlyDigits(e.target.value, 3))}
                    placeholder="مثلاً: ۳۲"
                    inputMode="numeric"
                    className="h-12 rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ===== گام ۳: گیرنده سفارش ===== */}
          {step === 2 && (
            <div className="rounded-[1.75rem] border bg-card p-5 shadow-sm sm:p-7">
              <StepHeader icon={Users} title="گیرنده سفارش کیست؟" desc="داروها به‌صورت پیش‌فرض برای خودتان ارسال می‌شود؛ یا مشخصات شخص دیگری را ثبت کنید." />

              <div className="relative flex flex-col gap-3 sm:flex-row">
                <ChoiceCard
                  selected={recipientType === "self"}
                  onClick={() => setRecipientType("self")}
                  icon={UserRound}
                  title="خودم"
                  desc="ارسال به آدرس خودم"
                />
                <ChoiceCard
                  selected={recipientType === "other"}
                  onClick={() => setRecipientType("other")}
                  icon={Users}
                  title="شخص دیگر"
                  desc="برای یکی از عزیزانم"
                />
              </div>

              <AnimatePresence mode="wait">
                {recipientType === "self" && (
                  <motion.div
                    key="self"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    className="mt-5"
                  >
                    <div className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-4">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-primary">
                        <CheckCircle2 className="h-4 w-4" />
                        مشخصات شما که ثبت کرده‌اید
                      </p>
                      <InfoRow label="نام و نام خانوادگی" value={fullName.trim() || "—"} />
                      <InfoRow label="جنسیت" value={gender || "—"} />
                      <InfoRow label="سن" value={age ? `${toFaDigits(Number(age))} سال` : "—"} />
                      <InfoRow label="موبایل" value={<span style={{ direction: "ltr" }}>{phone}</span>} />
                    </div>
                  </motion.div>
                )}

                {recipientType === "other" && (
                  <motion.div
                    key="other"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    className="mt-5 space-y-4"
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-muted-foreground">نام و نام خانوادگی گیرنده</label>
                        <Input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="مثلاً: علی رضایی" className="h-12 rounded-xl" />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-muted-foreground">کد ملی</label>
                        <Input
                          value={rNationalId}
                          onChange={(e) => setRNationalId(onlyDigits(e.target.value, 10))}
                          placeholder="۱۰ رقم"
                          inputMode="numeric"
                          className="h-12 rounded-xl"
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-muted-foreground">شماره همراه</label>
                        <Input
                          value={rPhone}
                          onChange={(e) => setRPhone(sanitizePhoneInput(e.target.value))}
                          placeholder="09xxxxxxxxx"
                          inputMode="tel"
                          maxLength={11}
                          style={{ direction: "ltr", textAlign: "left" }}
                          className="h-12 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-muted-foreground">جنسیت</label>
                        <div className="grid grid-cols-2 gap-2">
                          {(["زن", "مرد"] as const).map((g) => (
                            <motion.button
                              key={g}
                              type="button"
                              whileTap={{ scale: 0.97 }}
                              onClick={() => setRGender(g)}
                              className={cn(
                                "h-12 rounded-xl border-2 text-sm font-black transition-all duration-300",
                                rGender === g
                                  ? "border-primary bg-primary/10 text-primary shadow-md shadow-primary/10"
                                  : "border-border hover:border-primary/40"
                              )}
                            >
                              {g}
                            </motion.button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-muted-foreground">بیمه</label>
                      <select
                        value={rInsurance}
                        onChange={(e) => setRInsurance(e.target.value)}
                        className="h-12 w-full rounded-xl border bg-background px-3 text-sm font-bold transition-colors hover:border-primary/50"
                      >
                        <option value="">انتخاب کنید…</option>
                        {INSURANCE_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ===== گام ۴: نسخه دارویی ===== */}
          {step === 3 && (
            <div className="rounded-[1.75rem] border bg-card p-5 shadow-sm sm:p-7">
              <StepHeader icon={FileText} title="آیا نسخه دارویی دارید؟" desc="اگر از پزشک نسخه گرفته‌اید، اطلاعات آن را ثبت کنید؛ وگرنه داروهای مورد نیاز را انتخاب کنید." />

              <div className="relative flex flex-col gap-3 sm:flex-row">
                <ChoiceCard
                  selected={rxAnswer === "yes"}
                  onClick={() => {
                    setRxAnswer("yes");
                    setItems([]);
                  }}
                  icon={FileText}
                  title="بله، نسخه دارم"
                  desc="نسخه پزشک دارم"
                  tone="amber"
                />
                <ChoiceCard
                  selected={rxAnswer === "no"}
                  onClick={() => {
                    setRxAnswer("no");
                    setRxType("");
                    setRxCode("");
                    setRxFile(null);
                  }}
                  icon={ShoppingBag}
                  title="خیر، نسخه ندارم"
                  desc="می‌خواهم دارو سفارش بدهم"
                />
              </div>

              <AnimatePresence mode="wait">
                {rxAnswer === "yes" && (
                  <motion.div
                    key="rx-yes"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    className="mt-5 space-y-4"
                  >
                    <div>
                      <h3 className="text-sm font-black">اطلاعات نسخه پزشک</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">لطفا یکی از روش‌های زیر را انتخاب کنید:</p>
                    </div>

                    {/* دو radio button — نسخه الکترونیک / نسخه کاغذی */}
                    <div className="space-y-2.5">
                      {(
                        [
                          { key: "electronic", label: "نسخه الکترونیک", desc: "کد رهگیری نسخه را وارد می‌کنم" },
                          { key: "paper", label: "نسخه کاغذی", desc: "تصویر یا فایل نسخه را بارگذاری می‌کنم" },
                        ] as const
                      ).map((opt) => (
                        <motion.button
                          key={opt.key}
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onClick={() => {
                            setRxType(opt.key);
                            setRxFile(null);
                          }}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-right transition-all duration-300",
                            rxType === opt.key
                              ? "border-amber-500 bg-amber-500/[0.08] shadow-md shadow-amber-500/10"
                              : "border-border hover:border-amber-400/50"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                              rxType === opt.key ? "border-amber-500 bg-amber-500" : "border-muted-foreground/40"
                            )}
                          >
                            {rxType === opt.key && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="h-2 w-2 rounded-full bg-white" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-black">{opt.label}</span>
                            <span className="mt-0.5 block text-[11px] text-muted-foreground">{opt.desc}</span>
                          </span>
                        </motion.button>
                      ))}
                    </div>

                    {/* زیرگزینه نسخه الکترونیک */}
                    <AnimatePresence mode="wait">
                      {rxType === "electronic" && (
                        <motion.div
                          key="e-rx"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/[0.05] p-4">
                            <label className="mb-2 block text-xs font-black">لطفا کد رهگیری نسخه خود را وارد کنید</label>
                            <Input
                              value={rxCode}
                              onChange={(e) => setRxCode(onlyDigits(e.target.value, 5))}
                              placeholder="مثلاً: ۱۲۳۴۵"
                              inputMode="numeric"
                              style={{ direction: "ltr", textAlign: "left" }}
                              className="h-12 rounded-xl border-2 font-black tracking-widest"
                            />
                            <p className="mt-1.5 text-[10px] text-muted-foreground">کد رهگیری نسخه الکترونیک دقیقاً ۵ رقم است (همان عددی که پزشک روی نسخه نوشته).</p>
                          </div>
                        </motion.div>
                      )}

                      {/* زیرگزینه نسخه کاغذی — انتخاب فایل */}
                      {rxType === "paper" && (
                        <motion.div
                          key="p-rx"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/[0.05] p-4">
                            <label
                              htmlFor="rx-file-input"
                              className="group flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-amber-400/60 bg-card px-4 py-7 text-center transition-all duration-300 hover:border-amber-500 hover:bg-amber-500/[0.06]"
                            >
                              <motion.span
                                animate={{ y: [0, -4, 0] }}
                                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300"
                              >
                                <Upload className="h-6 w-6" />
                              </motion.span>
                              <span className="text-sm font-black">{rxFile ? "تغییر فایل نسخه" : "انتخاب فایل نسخه"}</span>
                              <span className="text-[10px] text-muted-foreground">تصویر (JPG/PNG/WebP) یا PDF — حداکثر ۸ مگابایت</span>
                            </label>
                            <input
                              id="rx-file-input"
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              className="hidden"
                              onChange={(e) => setRxFile(e.target.files?.[0] ?? null)}
                            />
                            {rxFile && (
                              <motion.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mt-3 flex items-center gap-2 rounded-xl border border-amber-400/50 bg-card px-3 py-2.5"
                              >
                                <FileText className="h-4.5 w-4.5 shrink-0 text-amber-600" />
                                <span className="min-w-0 flex-1 truncate text-xs font-bold">{rxFile.name}</span>
                                <span className="shrink-0 text-[10px] text-muted-foreground">{fileLabel(rxFile.size)}</span>
                                <button
                                  type="button"
                                  onClick={() => setRxFile(null)}
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-500/10"
                                  aria-label="حذف فایل"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </motion.div>
                            )}
                            <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">
                              نسخه شما بایستی دارای مهر <b className="text-foreground">پزشک</b> باشد.
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {/* بدون نسخه — ثبت داروها */}
                {rxAnswer === "no" && (
                  <motion.div
                    key="rx-no"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    className="mt-5"
                  >
                    <div className="mb-3">
                      <h3 className="text-sm font-black">مشخصات دارو</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">لطفا نام و تعداد داروی مورد نظر را وارد کنید.</p>
                    </div>
                    <DrugBuilder
                      items={items}
                      onAdd={(item) => setItems((prev) => [...prev, item])}
                      onRemove={(index) => setItems((prev) => prev.filter((_, i) => i !== index))}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ===== گام ۵: بیمه ===== */}
          {step === 4 && (
            <div className="rounded-[1.75rem] border bg-card p-5 shadow-sm sm:p-7">
              <StepHeader icon={ShieldCheck} title="اطلاعات بیمه" desc="نام بیمه‌ای که با آن دارو را می‌گیرید و توضیحات تکمیلی در صورت نیاز." />
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">اسم بیمه</label>
                  <select
                    value={insurance}
                    onChange={(e) => setInsurance(e.target.value)}
                    className="h-12 w-full rounded-xl border bg-background px-3 text-sm font-bold transition-colors hover:border-primary/50"
                  >
                    <option value="">انتخاب کنید…</option>
                    {INSURANCE_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                    <option value="سایر">سایر</option>
                  </select>
                </div>
                <AnimatePresence>
                  {insurance === "سایر" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <Input
                        value={insuranceOther}
                        onChange={(e) => setInsuranceOther(e.target.value)}
                        placeholder="نام بیمه را بنویسید…"
                        className="h-12 rounded-xl"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">توضیحات تکمیلی (در صورت نیاز)</label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="مثال: شرکت دارو با تجویز پزشک یکی باشه یا فقط چند مورد از اقلام نسخه رو نیاز دارم و...."
                    className="min-h-24 rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ===== گام ۶: محل تحویل ===== */}
          {step === 5 && (
            <div className="rounded-[1.75rem] border bg-card p-5 shadow-sm sm:p-7">
              <StepHeader icon={MapPin} title="محل تحویل سفارش" desc="آدرس دقیقی که پیک داروخانه باید تحویل دهد را ثبت کنید." />
              <div className="relative">
                <MapPin className="pointer-events-none absolute right-4 top-4 h-5 w-5 text-primary/50" />
                <Textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={"آدرس جدید را این‌جا بنویسید…\nاستان، شهر، خیابان، کوچه، پلاک و واحد، کد پستی"}
                  className="min-h-32 rounded-2xl pr-12"
                />
              </div>
              {address.trim().length > 0 && address.trim().length < 10 && (
                <p className="mt-2 text-xs font-bold text-rose-500">نشانی را کامل‌تر بنویسید (حداقل ۱۰ کاراکتر)</p>
              )}
            </div>
          )}

          {/* ===== گام ۷: انتخاب روش پرداخت — بیمار خودش تصمیم می‌گیرد ===== */}
          {step === 6 && (
            <div className="rounded-[1.75rem] border bg-card p-5 shadow-sm sm:p-7">
              <StepHeader
                icon={Wallet}
                title="روش پرداخت سفارش"
                desc="نحوه پرداخت هزینه دارو را انتخاب کنید؛ اگر کارت به کارت را بردارید، کارت اختصاصی داروخانه در گام بعد نمایش داده می‌شود."
              />
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    key: "cash" as const,
                    label: "پرداخت در محل با کارتخوان",
                    desc: "پیک دارو، دستگاه کارتخوان را همراه دارد؛ مبلغ هنگام تحویل بسته پرداخت می‌شود",
                  },
                  {
                    key: "card" as const,
                    label: "کارت به کارت + ارسال فیش",
                    desc: "شماره کارت اختصاصی داروخانه اعلام می‌شود؛ عکس رسید و شماره واریز را می‌فرستید",
                  },
                ].map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => setPayMethod(o.key)}
                    className={cn(
                      "rounded-2xl border-2 p-4 text-right transition-all duration-200",
                      payMethod === o.key
                        ? "border-primary bg-primary/[0.07] shadow-md shadow-teal-500/10"
                        : "border-border bg-background hover:border-primary/50"
                    )}
                    aria-pressed={payMethod === o.key}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                          payMethod === o.key ? "bg-primary text-white shadow-lg shadow-teal-500/25" : "bg-secondary text-muted-foreground"
                        )}
                      >
                        {o.key === "cash" ? <Banknote className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm font-black">
                          {o.label}
                          {payMethod === o.key && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />}
                        </p>
                        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{o.desc}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              {/* تغییر ۵: نمایش تعرفهٔ سرویس سفارش دارو — مبلغ داروها جداگانه پس از بررسی اعلام می‌شود */}
              {medFee !== null && medFee > 0 && (
                <p className="mt-4 flex items-center gap-1.5 rounded-xl border border-teal-300/60 bg-teal-500/[0.07] px-3.5 py-2.5 text-[11px] font-bold leading-5 text-teal-700 dark:text-teal-300">
                  <ReceiptText className="h-4 w-4 shrink-0" />
                  هزینهٔ سرویس سفارش آنلاین دارو: {toFaDigits(medFee.toLocaleString("en-US"))} تومان —
                  مبلغ خود داروها پس از بررسی سفارش توسط کارشناس داروخانه اعلام می‌شود.
                </p>
              )}
              {payMethod === "card" && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 rounded-xl border border-amber-300/60 bg-amber-500/[0.07] px-3.5 py-2.5 text-[11px] font-bold leading-5 text-amber-700 dark:text-amber-300"
                >
                  پس از ثبت سفارش، شماره کارت و نام صاحب حساب داروخانه نمایش داده می‌شود؛ مبلغ را پس از تماس کارشناس داروخانه
                  واریز کنید و عکس رسید + شماره رسید را در همان صفحه بفرستید. تایید نهایی پرداخت با مدیریت داروخانه است.
                </motion.p>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ===== مورد ۸: کارت «هزینه سرویس سفارش آنلاین دارو» حذف شد —
           هزینه داروها و سرویس فقط در فاکتور نهایی به بیمار اعلام می‌شود ===== */}

      {/* پیام خطا */}
      <AnimatePresence>
        {stepError && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-3 rounded-xl border border-rose-300 bg-rose-500/[0.07] px-4 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-300"
          >
            {stepError}
          </motion.p>
        )}
      </AnimatePresence>

      {/* دکمه‌های ناوبری — چسبیده به پایین در موبایل */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 px-4 py-3 backdrop-blur-lg sm:static sm:mt-6 sm:rounded-[1.5rem] sm:border sm:bg-card sm:p-4 sm:backdrop-blur-none">
        <div className="mx-auto flex max-w-2xl gap-2.5">
          <Button
            variant="outline"
            onClick={() => (step === 0 ? nav.navigate("home") : goTo(step - 1))}
            disabled={submitting}
            className="h-12 rounded-2xl border-border px-5 text-sm font-black hover:bg-secondary"
          >
            <ArrowRight className="h-4.5 w-4.5" />
            {step === 0 ? "بازگشت" : "مرحله قبل"}
          </Button>
          {step < 6 ? (
            <Button
              onClick={() => stepValid && goTo(step + 1)}
              disabled={!stepValid || submitting}
              className="group btn-accent relative h-12 flex-1 overflow-hidden rounded-2xl text-sm font-black disabled:opacity-50"
            >
              {/* مورد ۱۳: درخشش نرم روی دکمه ادامه */}
              <span
                aria-hidden
                className="absolute inset-0 -translate-x-[150%] bg-gradient-to-l from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-[150%]"
              />
              <span className="relative">مرحله بعد</span>
              <ArrowLeft className="relative h-4.5 w-4.5" />
            </Button>
          ) : (
            <Button
              onClick={() => void submit()}
              disabled={!stepValid || submitting}
              className="group btn-accent relative h-12 flex-1 overflow-hidden rounded-2xl text-sm font-black disabled:opacity-50"
            >
              <span
                aria-hidden
                className="absolute inset-0 -translate-x-[150%] bg-gradient-to-l from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-[150%]"
              />
              {submitting ? (
                <>
                  <Loader2 className="relative h-4.5 w-4.5 animate-spin" />
                  در حال ثبت…
                </>
              ) : (
                <>
                  <Sparkles className="relative h-4.5 w-4.5" />
                  ثبت درخواست سفارش دارو
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
