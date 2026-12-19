"use client";

/* ============================================================
   گام نخست پذیرش هوشمند — صفحه پرداخت حق ویزیت (کارت‌به‌کارت)
   - نمایش زیبای شماره کارت + نام صاحب حساب (از تنظیمات ادمین)
   - پیوست اجباری عکس رسید انتقال وجه
   - باکس اجباری عددی برای شماره رسید فیش واریزی
   - تا ثبت رسید، بیمار نمی‌تواند به مرحله بعد (پذیرش قوانین) برود
   - پس از ثبت: پاپ‌آپ «رسید شما برای مدیر ارسال شد»
   - عکس و شماره رسید در سرور با AES-256-GCM رمزنگاری می‌شوند
   ============================================================ */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldCheck,
  TicketPercent,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { postForm } from "@/lib/api-client";
import { playChime } from "@/lib/sounds";
import { faToman } from "@/lib/invoice";
import { toFaDigits as toFa, toLatinDigits } from "@/lib/types";
import { cn, copyText } from "@/lib/utils";

const RECEIPT_MAX_MB = 8;
const RECEIPT_MIME = ["image/jpeg", "image/png", "image/webp"];

/** کلید ذخیرهٔ کد تخفیفِ تأییدشده — فاکتور بعدی همان کد را خودکار اعمال می‌کند */
const DISCOUNT_STORAGE_KEY = "dr247_discount_code";

interface PaymentGateStepProps {
  /** توکن رسید پس از ثبت موفق — برای اتصال به پرونده در triage/start */
  receiptId: string | null;
  onDone: (receiptId: string) => void;
  onReset: () => void;
  /** تغییر ۶: پزشک انتخابی — برای محاسبهٔ مبلغ ویزیت (نرخ همان پزشک) */
  doctorSlug?: string;
  /** تغییر ۶: نوع ویزیت — آنلاین یا حضوری (برای کد تخفیف و مبلغ) */
  visitKind?: "online" | "inperson";
}

export function PaymentGateStep({ receiptId, onDone, onReset, doctorSlug, visitKind }: PaymentGateStepProps) {
  const [cardNumber, setCardNumber] = useState("");
  const [holderName, setHolderName] = useState("");
  const [configLoaded, setConfigLoaded] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [tracking, setTracking] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [showSent, setShowSent] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /* تغییر ۶: مبلغ ویزیت + کد تخفیف با دکمهٔ «بررسی کد» */
  const [amount, setAmount] = useState<number | null>(null);
  const [discountInput, setDiscountInput] = useState("");
  const [discountState, setDiscountState] = useState<"idle" | "checking" | "valid" | "invalid">("idle");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [discountMsg, setDiscountMsg] = useState("");

  const serviceKey = visitKind === "online" ? "visit_online" : "visit_clinic";
  const discountAmount = amount !== null && discountState === "valid"
    ? Math.min(amount, Math.round((amount * discountPercent) / 100))
    : 0;
  const payable = amount !== null ? Math.max(0, amount - discountAmount) : null;

  /* شماره کارت و نام صاحب حساب از تنظیمات ادمین + مبلغ ویزیت از نرخ پزشک */
  useEffect(() => {
    fetch("/api/payments/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { cardNumber?: string; holderName?: string }) => {
        setCardNumber(d.cardNumber ?? "");
        setHolderName(d.holderName ?? "");
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
    const qs = new URLSearchParams();
    if (doctorSlug) qs.set("doctor", doctorSlug);
    qs.set("kind", visitKind ?? "online");
    fetch(`/api/visit-amount?${qs.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { amount?: number }) => setAmount(Number(d.amount) || 0))
      .catch(() => setAmount(0));
  }, [doctorSlug, visitKind]);

  /* تغییر ۶: اگر از قبل کد تأییدشده‌ای ذخیره شده، همان را پیش‌فرض بگذار و بررسی کن */
  const checkDiscount = async (rawCode: string, silent = false) => {
    const code = toLatinDigits(rawCode).trim().toUpperCase();
    if (!code) {
      if (!silent) {
        setDiscountState("invalid");
        setDiscountMsg("کد تخفیف را وارد کنید");
      }
      return;
    }
    setDiscountState("checking");
    if (!silent) setDiscountMsg("");
    try {
      const res = await fetch("/api/discounts/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, serviceKey }),
      });
      const d = (await res.json()) as { valid: boolean; percent?: number; reason?: string };
      if (d.valid) {
        setDiscountState("valid");
        setDiscountPercent(d.percent ?? 0);
        setDiscountMsg(`کد تخفیف معتبر است — ${toFa(d.percent ?? 0)}٪ تخفیف اعمال شد`);
        try {
          sessionStorage.setItem(DISCOUNT_STORAGE_KEY, code);
        } catch {}
      } else {
        setDiscountState("invalid");
        setDiscountPercent(0);
        setDiscountMsg(d.reason ?? "کد تخفیف قابل استفاده نیست");
        try {
          sessionStorage.removeItem(DISCOUNT_STORAGE_KEY);
        } catch {}
      }
    } catch {
      setDiscountState("invalid");
      setDiscountMsg("خطا در بررسی کد؛ دوباره تلاش کنید");
    }
  };

  useEffect(() => {
    let saved = "";
    try {
      saved = sessionStorage.getItem(DISCOUNT_STORAGE_KEY) ?? "";
    } catch {}
    if (saved) {
      setDiscountInput(saved);
      void checkDiscount(saved, true);
    }
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  /* پیش‌نمایش عکس رسید */
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const trackingLatin = toLatinDigits(tracking).replace(/\D/g, "");
  const trackingValid = trackingLatin.length >= 4;
  const canSubmit = Boolean(file) && trackingValid && !busy;

  const pickFile = (f: File | null) => {
    setErr("");
    if (!f) return;
    if (!RECEIPT_MIME.includes(f.type)) {
      setErr("فقط عکس رسید (JPG / PNG / WebP) پذیرفته می‌شود");
      return;
    }
    if (f.size > RECEIPT_MAX_MB * 1024 * 1024) {
      setErr(`حجم عکس حداکثر ${toFa(RECEIPT_MAX_MB)} مگابایت است`);
      return;
    }
    setFile(f);
  };

  const submit = async () => {
    if (!canSubmit || receiptId) return;
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.set("receipt", file as File);
      form.set("tracking", trackingLatin);
      const res = await postForm<{ ok: boolean; receiptId: string }>("/api/payments/receipt", form);
      playChime();
      onDone(res.receiptId);
      setShowSent(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطا در ثبت رسید. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  };

  const copyCard = async () => {
    try {
      const ok = await copyText(cardNumber.replace(/-/g, ""));
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* کلیپ‌بورد در دسترس نیست */
    }
  };

  /* ---------- حالت ثبت‌شده: خلاصه رسید + امکان ویرایش ---------- */
  if (receiptId) {
    return (
      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 220, damping: 20 }}
          className="rounded-2xl border-2 border-emerald-400/60 bg-emerald-500/[0.07] p-4"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
              <CheckCircle2 className="h-5.5 w-5.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                رسید پرداخت شما ثبت شد
              </p>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                فیش واریزی شما برای مدیریت ارسال شد؛ به‌زودی نتیجه بررسی همان‌جا به شما اطلاع داده می‌شود.
              </p>
              <p className="mt-2 text-[11px] font-bold text-muted-foreground">
                شماره رسید ثبت‌شده:{" "}
                <span dir="ltr" className="font-black text-foreground">{toFa(trackingLatin) || "—"}</span>
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onReset();
              setTracking("");
              setFile(null);
            }}
            className="mt-3 h-8 rounded-full text-[11px] font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            ارسال رسید دیگر
          </Button>
        </motion.div>
      </div>
    );
  }

  /* ---------- فرم پرداخت ---------- */
  return (
    <div className="space-y-5">
      {/* تغییر ۶: باکس «مبلغ قابل پرداخت» — قبل از کارت‌به‌کارت، با اعمال کد تخفیف */}
      {amount !== null && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative overflow-hidden rounded-2xl border border-emerald-400/50 bg-gradient-to-l from-emerald-600 via-emerald-500 to-teal-500 p-4 text-white shadow-lg shadow-emerald-500/25"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-black opacity-90">
              <Banknote className="h-4.5 w-4.5" />
              مبلغ قابل پرداخت
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black backdrop-blur">
              حق ویزیت {visitKind === "online" ? "آنلاین" : "حضوری"}
            </span>
          </div>
          {discountState === "valid" && discountAmount > 0 ? (
            <div className="mt-2">
              <p className="flex items-center gap-2 text-sm font-black text-white/75">
                <span className="line-through decoration-2">{faToman(amount)}</span>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black text-white">
                  {toFa(discountPercent)}٪ تخفیف
                </span>
              </p>
              <p className="mt-0.5 text-2xl font-black tracking-tight sm:text-3xl">
                {faToman(payable ?? amount)}
                <span className="ms-1 text-xs font-bold opacity-80">تومان</span>
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">
              {faToman(amount)}
              <span className="ms-1 text-xs font-bold opacity-80">تومان</span>
            </p>
          )}
        </motion.div>
      )}

      {/* کارت بانکی زیبا با انیمیشن */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative overflow-hidden rounded-[22px] p-[2px] shadow-xl shadow-teal-500/10"
        style={{ background: "linear-gradient(135deg, #14b8a6, #10b981, #06b6d4, #14b8a6)", backgroundSize: "300% 300%" }}
      >
        <motion.div
          animate={{ backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"] }}
          transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0"
          aria-hidden
        />
        <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-teal-600 via-emerald-600 to-cyan-700 text-white">
          {/* نوار درخشش متحرک */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
            initial={{ x: "-160%" }}
            animate={{ x: ["-160%", "420%"] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut", repeatDelay: 1.2 }}
          />
          <div className="relative p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                <Banknote className="h-5 w-5" />
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black backdrop-blur">
                <ShieldCheck className="h-3.5 w-3.5" />
                پرداخت امن کارت‌به‌کارت
              </span>
            </div>
            <p dir="ltr" className="mt-4 select-all text-center font-mono text-lg font-black tracking-[0.14em] sm:text-xl">
              {configLoaded && cardNumber ? cardNumber : configLoaded ? "— — — —" : "…"}
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9.5px] font-bold text-white/70">نام صاحب حساب</p>
                <p className="truncate text-xs font-black sm:text-sm">
                  {configLoaded && holderName ? holderName : configLoaded ? "به‌زودی اعلام می‌شود" : "…"}
                </p>
              </div>
              {cardNumber && (
                <button
                  type="button"
                  onClick={() => void copyCard()}
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[10.5px] font-black backdrop-blur transition-colors hover:bg-white/25"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "کپی شد" : "کپی شماره کارت"}
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {configLoaded && !cardNumber && (
        <p className="rounded-xl border border-amber-300/60 bg-amber-500/10 px-3.5 py-2.5 text-[11.5px] font-bold leading-5 text-amber-700 dark:text-amber-300">
          شماره کارت دریافت هزینه هنوز توسط مدیریت ثبت نشده است؛ مبلغ را به شماره کارتی که از طریق تماس/پشتیبانی اعلام می‌شود واریز کنید و رسید را همین‌جا بفرستید.
        </p>
      )}

      {/* تغییر ۶: باکس کد تخفیف — همیشه درست زیر باکس شماره کارت نشان داده می‌شود */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-2xl border border-dashed border-amber-400/60 bg-amber-500/[0.06] p-4"
      >
        <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-300">
          <TicketPercent className="h-4 w-4" />
          کد تخفیف دارید؟
        </p>
        <div className="flex gap-2">
          <Input
            value={discountInput}
            onChange={(e) => setDiscountInput(e.target.value.toUpperCase())}
            placeholder="مثلاً NOWRUZ25"
            className="h-11 flex-1 rounded-xl font-mono text-sm font-black"
            style={{ direction: "ltr" }}
          />
          <Button
            type="button"
            onClick={() => void checkDiscount(discountInput)}
            disabled={discountState === "checking" || !discountInput.trim()}
            className="h-11 shrink-0 rounded-xl bg-gradient-to-l from-amber-600 to-orange-500 px-4 text-white hover:opacity-95"
          >
            {discountState === "checking" ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <BadgeCheck className="h-4.5 w-4.5" />}
            بررسی کد
          </Button>
        </div>
        {discountMsg && (
          <p
            className={cn(
              "mt-2 rounded-xl px-3 py-2 text-[11.5px] font-bold leading-5",
              discountState === "valid"
                ? "border border-emerald-400/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border border-rose-300/60 bg-rose-500/10 text-rose-600 dark:text-rose-300"
            )}
          >
            {discountState === "valid" ? "✔ " : "✖ "}
            {discountMsg}
          </p>
        )}
        <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
          کد تخفیف فقط در همین قسمت پرداخت وارد می‌شود؛ در فاکتور نیازی به واردکردن کد نیست و تخفیف خودکار محاسبه می‌شود.
        </p>
      </motion.div>

      {/* سه گام پرداخت */}
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { icon: Banknote, label: "واریز به کارت" },
          { icon: ImagePlus, label: "عکس رسید + شماره" },
          { icon: CheckCircle2, label: "تایید مدیر" },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 + i * 0.08 }}
            className="rounded-xl border bg-card/60 px-1.5 py-2.5"
          >
            <s.icon className="mx-auto h-4 w-4 text-primary" />
            <p className="mt-1 text-[9.5px] font-bold leading-4 text-muted-foreground">{s.label}</p>
          </motion.div>
        ))}
      </div>

      {/* پیوست عکس رسید — اجباری */}
      <div>
        <p className="mb-1.5 text-xs font-black">
          عکس رسید انتقال وجه <span className="text-rose-500">*</span>
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
        />
        <AnimatePresence mode="wait">
          {file && preview ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="flex items-center gap-3 rounded-2xl border-2 border-primary/40 bg-primary/[0.04] p-2.5"
            >
              { }
              <img src={preview} alt="پیش‌نمایش رسید" className="h-16 w-24 rounded-xl border object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">{file.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {toFa(Math.max(1, Math.round(file.size / 1024)))} کیلوبایت
                </p>
              </div>
              <button
                type="button"
                aria-label="حذف عکس رسید"
                onClick={() => setFile(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </motion.div>
          ) : (
            <motion.button
              key="pick"
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/[0.03] px-4 py-5 transition-all hover:border-primary hover:bg-primary/[0.07]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ImagePlus className="h-5 w-5" />
              </span>
              <span className="text-xs font-black text-primary">انتخاب عکس رسید انتقال وجه</span>
              <span className="text-[10px] text-muted-foreground">JPG / PNG / WebP — حداکثر ۸ مگابایت</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* شماره رسید فیش واریزی — اجباری و فقط عدد */}
      <div>
        <p className="mb-1.5 text-xs font-black">
          شماره رسید فیش واریزی <span className="text-rose-500">*</span>
        </p>
        <Input
          value={tracking}
          onChange={(e) => setTracking(toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 24))}
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="شماره رسید روی فیش واریزی — فقط رقم"
          dir="ltr"
          style={{ textAlign: "center", letterSpacing: "0.12em" }}
          className="h-12 rounded-xl font-mono text-base font-black"
        />
        {tracking.length > 0 && !trackingValid && (
          <p className="mt-1 text-[10.5px] font-bold text-rose-500">حداقل ۴ رقم وارد کنید</p>
        )}
      </div>

      {err && (
        <p className="rounded-xl border border-rose-300/60 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-300">
          {err}
        </p>
      )}

      <Button
        type="button"
        onClick={() => void submit()}
        disabled={!canSubmit}
        className={cn("btn-med h-12 w-full rounded-xl text-sm font-black", !canSubmit && "opacity-60")}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
        {busy ? "در حال ارسال رسید…" : "ثبت رسید و ادامه پذیرش"}
      </Button>
      <p className="text-center text-[10.5px] leading-5 text-muted-foreground">
        تا رسید پرداخت ثبت نشود، ادامه پذیرش و شروع ویزیت ممکن نیست.
      </p>

      {/* پاپ‌آپ «رسید ارسال شد» */}
      <Dialog open={showSent} onOpenChange={setShowSent}>
        <DialogContent className="max-w-sm rounded-3xl text-center" showCloseButton={false}>
          <div className="flex flex-col items-center gap-3 py-2">
            <motion.span
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 16 }}
              className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/40"
            >
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full border-2 border-emerald-400"
                animate={{ scale: [1, 1.55], opacity: [0.8, 0] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              />
              <CheckCircle2 className="h-8 w-8" />
            </motion.span>
            <DialogTitle className="text-base font-black">رسید شما ارسال شد</DialogTitle>
            <p className="text-xs leading-6 text-muted-foreground">
              فیش واریزی شما برای مدیریت ارسال شد و به‌زودی نتیجه بررسی به شما اطلاع داده می‌شود.
            </p>
            <Button
              onClick={() => setShowSent(false)}
              className="btn-med h-10 w-full rounded-xl text-sm font-black"
            >
              ادامه پذیرش هوشمند
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
