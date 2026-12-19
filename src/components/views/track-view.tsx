"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Brain,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardList,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileSearch,
  FileText,
  House,
  Loader2,
  PackageCheck,
  Phone,
  PhoneCall,
  Pill,
  ScanSearch,
  ShoppingBasket,
  Sparkles,
  Stethoscope,
  Upload,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CodeBox, FadeIn, SectionTitle, SeverityBadge, StatusBadge } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { publicFetch, postJSON, postForm } from "@/lib/api-client";
import { ORDER_STAGES } from "@/lib/pharmacy";
import { OrderProgress } from "@/components/order-progress";
import { sanitizePhoneInput } from "@/lib/phone";
import { cn, copyText } from "@/lib/utils";
import type { SerializedReferral } from "@/lib/referral";
import { timeAgoFa, toFaDigits, toLatinDigits, type AttachmentMeta } from "@/lib/types";
import { useAppNav } from "@/components/app-nav";
import { OnlineVisitRoomCard } from "@/components/visit-room";
import { PaymentStatusWatcher } from "@/components/payment-status-watcher";
import { Star } from "lucide-react";
import { toast } from "sonner";

interface OrderItem {
  name: string;
  type?: string;
  qty: number;
}

/* پیگیری درخواست مشاوره با کد PSY-XXXXXX — پنل روانشناس */
interface PsyTrackMeta {
  trackCode: string;
  name: string;
  topic: string;
  status: string;
  createdAt: string;
  psychologist: { name: string; title: string } | null;
  callStatus: string;
  callRoomCode: string;
  meetLink: string | null;
}

interface MedicineOrderMeta {
  id: string;
  code: string;
  items: OrderItem[];
  otcItems: OrderItem[];
  deliveryAddress: string;
  phone: string;
  note: string | null;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  statusNote: string | null;
  createdAt: string;
  /* فیش کارت به کارت — مورد ۲ */
  receiptStatus?: string;
  receiptName?: string | null;
  receiptSize?: number | null;
  /* مخصوص سفارش مستقل (MR-) — فلو جدید سفارش دارو */
  kind?: string;
  fullName?: string;
  hasPrescription?: boolean;
  prescriptionType?: string | null;
  prescriptionCode?: string | null;
  prescriptionFileName?: string | null;
  insuranceName?: string | null;
  recipientType?: string;
  record?: { code: string; fullName: string } | null;
}

interface LookupRecord {
  code: string;
  fullName: string;
  complaint: string;
  severity: string;
  status: string;
  summary: string | null;
  specialtySuggested: string | null;
  doctorName: string | null;
  prescription: string | null;
  prescribedAt: string | null;
  prescriptionBy: string | null;
  attachments: AttachmentMeta[];
  source: string;
  /* مورد ۵: نوع ویزیت — پیش ویزیت حضوری / ویزیت آنلاین غیرحضوری */
  visitKind?: "inperson" | "online";
  /* گیت پرداخت حق ویزیت */
  payStatus?: string;
  payRejectNote?: string | null;
  createdAt: string;
}

/* ---------- مورد ۲: جعبه پرداخت کارت به کارت + آپلود فیش ---------- */
/** وقتی بیمار روش «کارت به کارت» را انتخاب کرده باشد و داروخانه درخواست را تایید کند،
 *  شماره کارت اختصاصی داروخانه + نام صاحب حساب نمایش داده می‌شود؛ بیمار فیش را همین‌جا بارگذاری می‌کند.
 *  برای سفارش مستقل (PH-) شماره رسید واریز هم اجباری است. */
function CardToCardPayBox({
  o,
  pharmacyCard,
  holderName,
  uploading,
  onUpload,
}: {
  o: MedicineOrderMeta;
  pharmacyCard: string;
  holderName?: string;
  uploading: boolean;
  onUpload: (file: File, tracking: string) => void;
}) {
  const [copiedCard, setCopiedCard] = useState(false);
  const [tracking, setTracking] = useState("");
  const [trackingError, setTrackingError] = useState(false);
  const confirmed = o.status !== "placed"; /* تایید داروخانه = عبور از مرحله بررسی */
  const uploaded = o.receiptStatus === "uploaded";
  const paid = o.paymentStatus === "paid";
  const isDirect = o.kind === "direct"; /* سفارش مستقل — شماره رسید اجباری */

  if (paid) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-500/[0.08] p-3 text-xs font-black text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-4.5 w-4.5" />
        پرداخت این سفارش ثبت شد؛ فیش شما تایید شده است.
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-amber-300/60 bg-amber-500/[0.06] p-3.5">
      <p className="mb-2 flex flex-wrap items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-300">
        <CreditCard className="h-4 w-4" />
        پرداخت با کارت به کارت — مبلغ را داروخانه با شما تماس می‌گیرد و اعلام می‌کند
      </p>

      {confirmed ? (
        pharmacyCard ? (
          <div className="rounded-xl border border-amber-400/50 bg-card p-3">
            <p className="text-[10.5px] font-bold leading-6 text-muted-foreground">
              مبلغی که داروخانه با شما تماس گرفته را به این شماره کارت واریز کنید، سپس فیش واریز را بارگذاری کنید:
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className="rounded-xl border-2 border-dashed border-amber-400/70 bg-amber-500/10 px-4 py-2 text-base font-black tracking-wider text-amber-700 select-all dark:text-amber-200"
                style={{ direction: "ltr" }}
              >
                {pharmacyCard}
              </span>
              <button
                type="button"
                onClick={() => {
                  void copyText(pharmacyCard).then(() => {
                    setCopiedCard(true);
                    setTimeout(() => setCopiedCard(false), 1600);
                  });
                }}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-300/60 bg-card px-3 text-[11px] font-black text-amber-700 transition-colors hover:bg-amber-500 hover:text-white dark:text-amber-200"
                aria-label="کپی شماره کارت"
              >
                {copiedCard ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCard ? "کپی شد" : "کپی شماره کارت"}
              </button>
            </div>
            {holderName && (
              <p className="mt-2 text-[11px] font-bold text-muted-foreground">
                نام صاحب حساب: <span className="font-black text-foreground">{holderName}</span>
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-xl border border-amber-300/40 bg-card p-3 text-[11px] font-bold leading-6 text-muted-foreground">
            شماره کارت به‌زودی توسط داروخانه اعلام می‌شود؛ پس از تماس داروخانه، همین‌جا شماره کارت نمایش داده می‌شود.
          </p>
        )
      ) : (
        <p className="rounded-xl border border-amber-300/40 bg-card p-3 text-[11px] font-bold leading-6 text-muted-foreground">
          پس از تایید درخواست داروخانه، شماره کارت همین‌جا نمایش داده می‌شود؛ هماهنگی مبلغ به‌صورت تلفنی انجام می‌شود.
        </p>
      )}

      {/* شماره رسید واریز — فقط برای سفارش مستقل اجباری است */}
      {isDirect && confirmed && !uploaded && (
        <div className="mt-2.5">
          <label className="mb-1 block text-[11px] font-black text-amber-700 dark:text-amber-300">
            شماره رسید فیش واریزی (فقط رقم) <span className="text-rose-500">*</span>
          </label>
          <input
            value={tracking}
            onChange={(e) => {
              setTracking(e.target.value.replace(/[^۰-۹0-9]/g, "").slice(0, 24));
              setTrackingError(false);
            }}
            inputMode="numeric"
            placeholder="شماره رسید روی فیش واریزی"
            dir="ltr"
            style={{ textAlign: "center", letterSpacing: "0.12em" }}
            className="h-11 w-full rounded-xl border bg-card text-center font-mono text-sm font-black"
          />
          {trackingError && (
            <p className="mt-1 text-[10px] font-bold text-rose-500">شماره رسید الزامی است (حداقل ۴ رقم)</p>
          )}
        </div>
      )}

      {/* آپلود فیش */}
      {uploaded ? (
        <p className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-emerald-500/[0.08] p-2.5 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          فیش واریز شما ارسال شد ({o.receiptName ?? "فیش"}) — در انتظار تایید داروخانه
        </p>
      ) : (
        confirmed && (
          <label
            className={cn(
              "mt-2.5 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-amber-400/60 bg-card px-3 py-3 text-xs font-black text-amber-700 transition-all hover:border-amber-500 hover:bg-amber-500/10 dark:text-amber-200",
              uploading && "pointer-events-none opacity-60"
            )}
          >
            {uploading ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Upload className="h-4.5 w-4.5" />}
            {uploading ? "در حال بارگذاری فیش…" : "آپلود فیش کارت به کارت (تصویر یا PDF — تا ۸ مگابایت)"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (isDirect && tracking.replace(/[^۰-۹0-9]/g, "").length < 4) {
                  setTrackingError(true);
                } else {
                  onUpload(f, tracking);
                }
                e.target.value = "";
              }}
            />
          </label>
        )
      )}
    </div>
  );
}

/** آیکون لبخند ملیح و دست‌ساز (SVG) — ملایم و دوست‌داشتنی */
function CuteSmiley({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden>
      <circle cx="32" cy="32" r="26" fill="url(#smile-g)" />
      <circle cx="32" cy="32" r="26" stroke="#0f766e" strokeWidth="1.6" opacity="0.35" />
      <defs>
        <linearGradient id="smile-g" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fde68a" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      {/* چشم‌ها — با برق شادی */}
      <circle cx="24" cy="26" r="2.6" fill="#78350f" />
      <circle cx="40" cy="26" r="2.6" fill="#78350f" />
      <circle cx="25" cy="24.6" r="0.9" fill="#fff" />
      <circle cx="41" cy="24.6" r="0.9" fill="#fff" />
      {/* لپ‌های صورتی */}
      <circle cx="19" cy="33" r="3.4" fill="#fda4af" opacity="0.75" />
      <circle cx="45" cy="33" r="3.4" fill="#fda4af" opacity="0.75" />
      {/* لبخند */}
      <path d="M22 37c3.4 4.6 6.6 6.4 10 6.4s6.6-1.8 10-6.4" stroke="#78350f" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** پیام پایانی روند دارو — مورد ۱۵ خواسته کاربر */
function DeliveredThanks() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-emerald-500/15 via-teal-500/10 to-emerald-500/15 p-8 text-center"
    >
      {/* قطرهای جشن */}
      {[
        { l: "12%", d: 0, c: "bg-emerald-400/60" },
        { l: "28%", d: 0.4, c: "bg-amber-400/60" },
        { l: "72%", d: 0.8, c: "bg-sky-400/60" },
        { l: "86%", d: 0.2, c: "bg-rose-400/60" },
      ].map((dot, i) => (
        <motion.span
          key={i}
          aria-hidden
          className={`absolute top-4 h-2.5 w-2.5 rounded-full ${dot.c}`}
          style={{ left: dot.l }}
          animate={{ y: [0, 14, 0], opacity: [0.9, 0.4, 0.9] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: dot.d, ease: "easeInOut" }}
        />
      ))}

      <motion.div
        animate={{ y: [0, -6, 0], rotate: [0, -4, 4, 0] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        className="mx-auto mb-4 w-20"
      >
        <CuteSmiley className="h-20 w-20 drop-shadow-[0_8px_16px_rgba(251,191,36,0.45)]" />
      </motion.div>

      <p className="text-xl font-black text-emerald-700 dark:text-emerald-300 sm:text-2xl">
        اگه بازم دارو داشتی، ما رو فراموش نکن
      </p>
      <p className="mt-2.5 text-xs font-semibold leading-6 text-muted-foreground sm:text-sm">
        ممنون از اینکه ما رو انتخاب کردی — سلامتی تو، افتخار ماست.
      </p>
      <button
        onClick={() => {
          /* بازگشت به صفحه اصلی با انیمیشن ناوبری */
          window.location.href = "/";
        }}
        className="group mx-auto mt-5 flex items-center gap-2 rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 px-6 py-2.5 text-sm font-black text-white shadow-lg shadow-emerald-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
      >
        <House className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
        بازگشت به صفحه اصلی
      </button>
    </motion.div>
  );
}
const TIMELINE = [
  { key: "created", label: "پذیرش هوشمند کامل شد", icon: ClipboardList },
  { key: "waiting", label: "در انتظار ویزیت پزشک", icon: FileSearch },
  { key: "in_visit", label: "در حال ویزیت", icon: Stethoscope },
  { key: "done", label: "ویزیت انجام شد", icon: CheckCircle2 },
];

/* ============================================================
   کارت وضعیت پرداخت حق ویزیت در صفحه پیگیری
   - تایید‌شده: جعبه سبز «فیش شما تایید شد»
   - در انتظار بررسی: جعبه کهربایی
   - رد شده / پرداخت نشده: مشخصات کارت + فرم ارسال/ارسال مجدد رسید
   ============================================================ */
function RecordPayStatus({
  code,
  payStatus,
  rejectNote,
  onResubmitted,
}: {
  code: string;
  payStatus?: string;
  rejectNote?: string | null;
  onResubmitted: () => void;
}) {
  const [cardNumber, setCardNumber] = useState("");
  const [holderName, setHolderName] = useState("");
  const [copied, setCopied] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [tracking, setTracking] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/payments/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { cardNumber?: string; holderName?: string }) => {
        setCardNumber(d.cardNumber ?? "");
        setHolderName(d.holderName ?? "");
      })
      .catch(() => {});
  }, []);

  const trackingLatin = toLatinDigits(tracking).replace(/\D/g, "");
  const s = payStatus ?? "unpaid";
  const needsForm = s === "rejected" || s === "unpaid";

  const submit = async () => {
    if (busy || !file) return;
    if (trackingLatin.length < 4) {
      setErr("شماره رسید الزامی است (حداقل ۴ رقم)");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.set("receipt", file);
      form.set("tracking", trackingLatin);
      form.set("code", code);
      await postForm("/api/payments/receipt", form);
      toast.success("رسید جدید شما ثبت شد و برای بررسی به مدیریت ارسال گردید");
      setFile(null);
      setTracking("");
      onResubmitted();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطا در ثبت رسید. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  };

  const copyCard = async () => {
    try {
      /* کپی امن — روی HTTP و WebViewهای قدیمی هم کار می‌کند */
      const ok = await copyText(cardNumber.replace(/-/g, ""));
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* بی‌صدا */
    }
  };

  if (s === "verified") {
    return (
      <div className="rounded-3xl border border-emerald-300/60 bg-emerald-500/[0.07] p-5">
        <p className="flex items-center gap-2 text-sm font-black text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-5 w-5" />
          فیش واریزی شما با موفقیت ثبت و تایید شد؛ از پرداخت شما سپاسگذاریم
        </p>
        <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
          پرداخت ویزیت شما تایید شده و روند ویزیت از همین صفحه ادامه می‌یابد.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-3xl border p-5",
        s === "submitted" && "border-amber-300/60 bg-amber-500/[0.06]",
        s === "rejected" && "border-rose-300/60 bg-rose-500/[0.05]",
        s === "unpaid" && "border-slate-300/60 bg-slate-500/[0.04]"
      )}
    >
      {s === "submitted" && (
        <p className="flex items-center gap-2 text-sm font-black text-amber-700 dark:text-amber-300">
          <Loader2 className="h-4.5 w-4.5 animate-none" />
          فیش واریزی شما ثبت شد و در انتظار بررسی مدیریت است؛ نتیجه به‌زودی به شما اطلاع داده می‌شود.
        </p>
      )}
      {s === "rejected" && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-2 text-sm font-black text-rose-700 dark:text-rose-300">
            <Circle className="h-4.5 w-4.5 fill-rose-500 text-rose-500" />
            فیش واریزی شما تایید نشد
          </p>
          {rejectNote && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">دلیل: {rejectNote}</p>}
          <p className="text-xs leading-6 text-muted-foreground">لطفاً رسید درست را دوباره ارسال کنید.</p>
        </div>
      )}
      {s === "unpaid" && (
        <p className="flex items-center gap-2 text-sm font-black text-slate-700 dark:text-slate-300">
          <CreditCard className="h-4.5 w-4.5" />
          برای شروع ویزیت، ابتدا مبلغ ویزیت را کارت‌به‌کارت کنید و رسید را بفرستید.
        </p>
      )}

      {needsForm && cardNumber && (
        <div className="mt-3 rounded-2xl border bg-card px-3.5 py-3">
          <p className="text-[10px] font-bold text-muted-foreground">شماره کارت دریافت هزینه ویزیت</p>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p dir="ltr" className="select-all font-mono text-base font-black tracking-[0.12em]">{cardNumber}</p>
            <button
              type="button"
              onClick={() => void copyCard()}
              className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary/10 px-3 text-[10.5px] font-black text-primary transition-colors hover:bg-primary/20"
            >
              {copied ? "کپی شد" : "کپی"}
            </button>
          </div>
          {holderName && (
            <p className="mt-1 text-[11px] font-bold text-muted-foreground">نام صاحب حساب: {holderName}</p>
          )}
        </div>
      )}

      {needsForm && (
        <div className="mt-3 space-y-2.5">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/[0.03] px-3.5 py-3 text-xs font-black text-primary transition-colors hover:bg-primary/[0.07]">
            <Upload className="h-4 w-4" />
            {file ? file.name : "انتخاب عکس رسید انتقال وجه"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <div className="flex gap-2">
            <Input
              value={tracking}
              onChange={(e) => setTracking(toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 24))}
              inputMode="numeric"
              placeholder="شماره رسید فیش واریزی — فقط رقم"
              dir="ltr"
              style={{ textAlign: "center", letterSpacing: "0.1em" }}
              className="h-11 flex-1 rounded-xl font-mono text-sm font-black"
            />
            <Button
              onClick={() => void submit()}
              disabled={busy || !file || trackingLatin.length < 4}
              className="btn-med h-11 shrink-0 rounded-xl px-4 text-xs font-black"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              ارسال رسید
            </Button>
          </div>
          {err && <p className="text-[11px] font-bold text-rose-500">{err}</p>}
        </div>
      )}
    </div>
  );
}

export function TrackView({ initialCode = "" }: { initialCode?: string }) {
  const nav = useAppNav();
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [record, setRecord] = useState<LookupRecord | null>(null);
  /* معرفی‌نامه‌های صادرشدهٔ پرونده — همان هنگامِ صدور در پیگیری دیده می‌شود */
  const [referrals, setReferrals] = useState<SerializedReferral[]>([]);
  const [error, setError] = useState("");
  /* مورد ۱۶: پیگیری مستقل مرسوله دارو با کد RX — بدون کد ویزیت */
  const [trackedOrder, setTrackedOrder] = useState<MedicineOrderMeta | null>(null);
  /* پیگیری درخواست مشاوره با کد PSY — وضعیت + مشاور + اتاق تماس صوتی */
  const [psyTrack, setPsyTrack] = useState<PsyTrackMeta | null>(null);

  /* ---------- سفارش آنلاین دارو ---------- */
  const [orders, setOrders] = useState<MedicineOrderMeta[]>([]);
  const [orderAddress, setOrderAddress] = useState("");
  const [orderPhone, setOrderPhone] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [orderOtc, setOrderOtc] = useState("");
  /* مورد ۲: فقط دو روش پرداخت دارو — کارتخوان در محل یا کارت به کارت + ارسال فیش */
  const [orderPay, setOrderPay] = useState<"card" | "cash">("cash");
  /* مورد ۲: شماره کارت داروخانه از سرور — پس از تایید داروخانه به بیمار نشان داده می‌شود */
  const [pharmacyCard, setPharmacyCard] = useState("");
  /* نام صاحب حساب کارت داروخانه — از سرور می‌آید */
  const [pharmacyCardHolder, setPharmacyCardHolder] = useState("");
  /* مورد ۲: وضعیت بارگذاری فیش هر سفارش */
  const [uploadingReceipt, setUploadingReceipt] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [orderMsg, setOrderMsg] = useState<"" | { ok: boolean; text: string }>("");
  const [copiedOrderId, setCopiedOrderId] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadOrders = useCallback(async (c: string) => {
    try {
      const res = await publicFetch<{ orders: MedicineOrderMeta[]; pharmacyCard?: string; pharmacyCardHolder?: string }>(`/api/pharmacy/orders?code=${encodeURIComponent(c)}`);
      setOrders(res.orders ?? []);
      if (typeof res.pharmacyCard === "string") setPharmacyCard(res.pharmacyCard);
      if (typeof res.pharmacyCardHolder === "string") setPharmacyCardHolder(res.pharmacyCardHolder);
    } catch {
      /* در خطای شبکه آخرین وضعیت حفظ می‌شود تا چشمک نزند */
    }
  }, []);

  /* مورد ۲: بارگذاری فیش کارت به کارت برای یک سفارش —
     RX- (سفارش داروخانه) → /api/pharmacy/orders/receipt؛ PH- (سفارش مستقل) → /api/med-order/receipt با شماره رسید */
  const uploadReceipt = async (o: MedicineOrderMeta, file: File, tracking = "") => {
    if (uploadingReceipt) return;
    if (file.size > 8 * 1024 * 1024) {
      setOrderMsg({ ok: false, text: "حجم فایل فیش حداکثر ۸ مگابایت است" });
      return;
    }
    setUploadingReceipt(o.id);
    setOrderMsg("");
    try {
      const form = new FormData();
      form.set("code", o.code);
      form.set("receipt", file);
      const isDirect = o.kind === "direct";
      if (isDirect) form.set("tracking", tracking.replace(/[^۰-۹0-9]/g, ""));
      const res = await fetch(isDirect ? "/api/med-order/receipt" : "/api/pharmacy/orders/receipt", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "خطا در بارگذاری فیش");
      toast.success("فیش واریز شما ثبت شد و برای تایید به داروخانه ارسال گردید");
      if (record?.code) await loadOrders(record.code);
      /* اگر همین سفارش در حالت «پیگیری مستقل» باز است، وضعیت فیش همان‌جا هم تازه می‌شود */
      if (trackedOrder?.code === o.code) {
        try {
          const r = await publicFetch<{ order: MedicineOrderMeta; pharmacyCard?: string; pharmacyCardHolder?: string }>(`/api/pharmacy/track?code=${encodeURIComponent(o.code)}`);
          setTrackedOrder(r.order);
          if (typeof r.pharmacyCard === "string") setPharmacyCard(r.pharmacyCard);
          if (typeof r.pharmacyCardHolder === "string") setPharmacyCardHolder(r.pharmacyCardHolder);
        } catch {
          /* بی‌صدا */
        }
      }
    } catch (err) {
      setOrderMsg({ ok: false, text: err instanceof Error ? err.message : "خطا در بارگذاری فیش" });
    } finally {
      setUploadingReceipt("");
    }
  };

  /* وقتی سفارش در جریان است، هر ۱۰ ثانیه وضعیت به‌روز می‌شود تا بیمار مراحل را زنده ببیند */
  useEffect(() => {
    if (!record?.code) return;
    const hasActive = orders.some((o) => ["placed", "reviewing", "packing", "delivering"].includes(o.status));
    if (!hasActive) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    if (pollRef.current) return;
    pollRef.current = setInterval(() => void loadOrders(record.code), 10_000);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [record?.code, orders, loadOrders]);

  const submitOrder = async () => {
    if (!record || ordering) return;
    setOrdering(true);
    setOrderMsg("");
    try {
      const res = await postJSON<{ order: MedicineOrderMeta }>("/api/pharmacy/orders", {
        code: record.code,
        address: orderAddress,
        phone: orderPhone,
        note: orderNote,
        paymentMethod: orderPay,
        otc: orderOtc,
      });
      setOrders((prev) => [res.order, ...prev]);
      setOrderMsg({
        ok: true,
        text: `سفارش شما با کد پیگیری ${res.order.code} ثبت شد؛ از همین صفحه مراحل آماده‌سازی و ارسال را زنده دنبال کن.`,
      });
      setOrderOtc("");
    } catch (err) {
      setOrderMsg({ ok: false, text: err instanceof Error ? err.message : "خطا در ثبت سفارش" });
    } finally {
      setOrdering(false);
    }
  };

  const lookup = useCallback(async (c: string) => {
    if (!c.trim()) return;
    setLoading(true);
    setError("");
    setRecord(null);
    setReferrals([]);
    setTrackedOrder(null);
    setPsyTrack(null);
    setOrders([]);
    setOrderMsg("");
    try {
      const clean = c.trim().toUpperCase();
      /* کد رهگیری مرسوله دارو (RX-… ویزیت یا PH-/MR-… سفارش مستقل) → پیگیری مستقل مرسوله — مورد ۱۶ */
      if (clean.startsWith("RX-") || clean.startsWith("PH-") || clean.startsWith("MR-")) {
        const res = await publicFetch<{ order: MedicineOrderMeta; pharmacyCard?: string; pharmacyCardHolder?: string }>(`/api/pharmacy/track?code=${encodeURIComponent(clean)}`);
        setTrackedOrder(res.order);
        if (typeof res.pharmacyCard === "string") setPharmacyCard(res.pharmacyCard);
        if (typeof res.pharmacyCardHolder === "string") setPharmacyCardHolder(res.pharmacyCardHolder);
        setLoading(false);
        return;
      }
      /* کد پیگیری مشاوره (PSY-…) → وضعیت درخواست + مشاور + تماس صوتی — پنل روانشناس */
      if (clean.startsWith("PSY-")) {
        const res = await publicFetch<{ request: PsyTrackMeta }>(`/api/counseling-track?code=${encodeURIComponent(clean)}`);
        setPsyTrack(res.request);
        setLoading(false);
        return;
      }
      const res = await publicFetch<{ record: LookupRecord; referrals?: SerializedReferral[] }>(`/api/triage/lookup?code=${encodeURIComponent(clean)}`);
      setRecord(res.record);
      setReferrals(res.referrals ?? []);
      void loadOrders(res.record.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در جستجو");
    } finally {
      setLoading(false);
    }
  }, [loadOrders]);

  useEffect(() => {
    if (initialCode) void lookup(initialCode);
  }, [initialCode, lookup]);

  /* به‌روزرسانی زندهٔ پیگیری مشاوره — باز/بسته شدن اتاق تماس صوتی مشاور بدون رفرش دیده می‌شود */
  useEffect(() => {
    if (!psyTrack) return;
    const c = psyTrack.trackCode;
    const t = setInterval(async () => {
      try {
        const res = await publicFetch<{ request: PsyTrackMeta }>(`/api/counseling-track?code=${encodeURIComponent(c)}`);
        setPsyTrack(res.request);
      } catch {
        /* بی‌صدا — دفعه بعد */
      }
    }, 6000);
    return () => clearInterval(t);
  }, [psyTrack?.trackCode]); // eslint-disable-line react-hooks/exhaustive-deps

  /* پرونده تا وقتی ویزیت تمام نشده، هر ۱۲ ثانیه چک می‌شود تا لحظه بازشدن نسخه توسط پزشک
     بدون رفرش صفحه به بیمار نشان داده شود */
  useEffect(() => {
    if (!record || record.status === "done") return;
    const c = record.code;
    const t = setInterval(async () => {
      try {
        const res = await publicFetch<{ record: LookupRecord; referrals?: SerializedReferral[] }>(`/api/triage/lookup?code=${encodeURIComponent(c)}`);
        setRecord(res.record);
        if (res.referrals) setReferrals(res.referrals);
      } catch {
        /* بی‌صدا — دفعه بعد */
      }
    }, 12_000);
    return () => clearInterval(t);
  }, [record]);

  /* معرفی‌نامهٔ صادرشده تا «همان هنگام» بدون رفرش در پیگیری ظاهر شود —
     حتی بعد از پایان ویزیت (که نظرسنجی ۱۲ ثانیه‌ای بالاتر متوقف می‌شود) */
  const referralsCode = record?.code;
  useEffect(() => {
    if (!referralsCode) return;
    const t = setInterval(async () => {
      try {
        const res = await publicFetch<{ referrals?: SerializedReferral[] }>(`/api/triage/lookup?code=${encodeURIComponent(referralsCode)}`);
        if (res.referrals) setReferrals(res.referrals);
      } catch {
        /* بی‌صدا */
      }
    }, 20_000);
    return () => clearInterval(t);
  }, [referralsCode]);

  const stageIndex = record
    ? record.status === "waiting"
      ? 1
      : record.status === "in_visit"
        ? 2
        : record.status === "done"
          ? 3
          : 1
    : -1;

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="پیگیری پرونده"
        title={<>پرونده‌ات را <span className="gradient-text">دنبال کن</span></>}
        subtitle="کد یکتای ویزیت (DR247-…)، کد رهگیری مرسوله داروخانه (RX-…) یا کد پیگیری مشاوره (PSY-…) را وارد کن تا وضعیت را زنده ببینی."
      />

      <FadeIn>
        <div className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && void lookup(code)}
            placeholder="DR247-… / RX-… / PSY-…"
            className="h-13 rounded-2xl text-center font-bold tracking-[0.2em]"
            style={{ direction: "ltr" }}
            aria-label="کد ویزیت یا کد رهگیری مرسوله"
          />
          <Button onClick={() => void lookup(code)} disabled={loading || !code.trim()} className="btn-med h-13 shrink-0 rounded-2xl px-6">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ScanSearch className="h-5 w-5" />}
            جستجو
          </Button>
        </div>
        {error && (
          <p className="mt-3 text-center text-sm font-semibold text-rose-500">{error}</p>
        )}
      </FadeIn>

      {/* ===== پیگیری مستقل مرسوله دارو با کد RX — مورد ۱۶ ===== */}
      {trackedOrder && (
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mt-8 space-y-5">
          <div className="rounded-3xl border bg-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-black">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
                  <PackageCheck className="h-4.5 w-4.5" />
                </span>
                پیگیری مرسوله دارو
              </h3>
              <span className="text-base font-black text-emerald-600 dark:text-emerald-300" style={{ direction: "ltr" }}>
                {trackedOrder.code}
              </span>
            </div>
            <OrderProgress status={trackedOrder.status} />

            {/* مورد ۲: کارت به کارت در پیگیری مستقل — شماره کارت + نام صاحب حساب + آپلود فیش */}
            {(trackedOrder.paymentMethod === "card" || trackedOrder.paymentMethod === "online") && trackedOrder.status !== "cancelled" && (
              <CardToCardPayBox
                o={trackedOrder}
                pharmacyCard={pharmacyCard}
                holderName={pharmacyCardHolder}
                uploading={uploadingReceipt === trackedOrder.id}
                onUpload={(f, tracking) => void uploadReceipt(trackedOrder, f, tracking)}
              />
            )}

            {/* اقلام مرسوله — یا لیست دارو یا اطلاعات نسخه (سفارش مستقل) */}
            {trackedOrder.items.length > 0 ? (
              <div className="mt-3 rounded-xl border border-primary/20 bg-primary/[0.03] p-3">
                <p className="mb-1.5 text-[10px] font-black text-muted-foreground">
                  اقلام مرسوله ({trackedOrder.items.length.toLocaleString("fa-IR")} قلم)
                </p>
                <ul className="space-y-1">
                  {trackedOrder.items.slice(0, 6).map((it, i) => (
                    <li key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Pill className="h-3 w-3 text-primary/70" />
                      {it.name}
                      {it.type && <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-black text-primary">{it.type}</span>}
                      <span className="text-[10px] font-bold">× {toFaDigits(it.qty)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : trackedOrder.hasPrescription ? (
              <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/[0.06] p-3">
                <p className="text-[10px] font-black text-amber-700 dark:text-amber-300">
                  {trackedOrder.prescriptionType === "electronic"
                    ? <>سفارش با نسخه الکترونیک — کد رهگیری نسخه: <span style={{ direction: "ltr" }}>{trackedOrder.prescriptionCode}</span></>
                    : <>سفارش با نسخه کاغذی — فایل نسخه ({trackedOrder.prescriptionFileName ?? "بارگذاری شده"}) برای داروخانه ارسال شده است</>}
                </p>
              </div>
            ) : null}
            {trackedOrder.kind === "direct" && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                سفارش مستقل دارو • تحویل در: {trackedOrder.deliveryAddress}
              </p>
            )}
            {trackedOrder.record && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                پرونده مرتبط: <b style={{ direction: "ltr" }}>{trackedOrder.record.code}</b> — {trackedOrder.record.fullName}
              </p>
            )}
          </div>
          {trackedOrder.status === "delivered" && <DeliveredThanks />}
        </motion.div>
      )}

      {/* ===== پیگیری درخواست مشاوره با کد PSY — پنل روانشناس ===== */}
      {psyTrack && (
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mt-8 space-y-5">
          <div className="rounded-3xl border border-fuchsia-400/30 bg-gradient-to-b from-fuchsia-500/[0.06] to-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-black">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-purple-500 text-white shadow-md">
                  <Brain className="h-4.5 w-4.5" />
                </span>
                پیگیری درخواست مشاوره
              </h3>
              <span className="text-base font-black text-fuchsia-600 dark:text-fuchsia-300" style={{ direction: "ltr" }}>
                {psyTrack.trackCode}
              </span>
            </div>

            {/* گام‌های وضعیت — ثبت شد → ارسال برای مشاور → در حال مشاوره → انجام شد */}
            {(() => {
              const steps = [
                { key: "submitted", label: "ثبت درخواست", done: true },
                { key: "sent", label: "ارسال برای مشاور", done: psyTrack.status !== "new" && psyTrack.status !== "cancelled" },
                { key: "in_progress", label: "در حال مشاوره", done: psyTrack.status === "in_progress" || psyTrack.status === "done" },
                { key: "done", label: "انجام شد", done: psyTrack.status === "done" },
              ];
              return (
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  {steps.map((s, i) => (
                    <div
                      key={s.key}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center sm:p-3",
                        s.done ? "border-fuchsia-400/50 bg-fuchsia-500/[0.07]" : "border-border bg-muted/30"
                      )}
                    >
                      {s.done ? (
                        <CheckCircle2 className="h-4.5 w-4.5 text-fuchsia-600 dark:text-fuchsia-300" />
                      ) : (
                        <Circle className="h-4.5 w-4.5 text-muted-foreground/50" />
                      )}
                      <p className={cn("text-[9.5px] font-black leading-4 sm:text-[11px]", s.done ? "text-fuchsia-700 dark:text-fuchsia-300" : "text-muted-foreground")}>
                        {(i + 1).toLocaleString("fa-IR")}. {s.label}
                      </p>
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2">
                <span className="font-bold text-muted-foreground">موضوع مشاوره</span>
                <span className="font-black">{psyTrack.topic}</span>
              </div>
              {psyTrack.psychologist ? (
                <div className="flex items-center justify-between rounded-xl bg-fuchsia-500/[0.08] px-3 py-2">
                  <span className="font-bold text-muted-foreground">مشاور شما</span>
                  <span className="font-black">{psyTrack.psychologist.title} {psyTrack.psychologist.name}</span>
                </div>
              ) : (
                <p className="rounded-xl bg-muted/40 px-3 py-2 font-semibold leading-6 text-muted-foreground">
                  درخواست شما در صف بررسی مدیریت است؛ پس از ارسال برای مشاور، همین‌جا نام مشاور دیده می‌شود.
                </p>
              )}
            </div>

            {/* اتاق تماس صوتی — وقتی مشاور روم را باز کرده باشد */}
            {psyTrack.callStatus === "open" && psyTrack.callRoomCode && (
              <div className="mt-4 rounded-2xl border border-emerald-400/50 bg-emerald-500/[0.07] p-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  مشاور شما اتاق تماس صوتی را باز کرده است — بپیوندید!
                </p>
                <Button
                  onClick={() => { window.location.href = `/?view=psych-room&code=${encodeURIComponent(psyTrack.callRoomCode)}`; }}
                  className="h-12 w-full rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 text-base text-white hover:opacity-95"
                >
                  <PhoneCall className="h-5 w-5" />
                  پیوستن به تماس صوتی با مشاور
                </Button>
              </div>
            )}
            {psyTrack.callStatus === "ended" && (
              <p className="mt-3 rounded-xl bg-secondary px-3 py-2.5 text-[11px] font-bold text-muted-foreground">
                آخرین تماس صوتی با مشاور به پایان رسیده است؛ در صورت نیاز، مشاور دوباره اتاق را باز می‌کند.
              </p>
            )}

            {/* لینک گوگل‌میت — اگر مشاور گفت‌وگوی خارج از سایت را ترجیح داده باشد */}
            {psyTrack.meetLink && (
              <a
                href={psyTrack.meetLink}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex items-center justify-between rounded-2xl border border-sky-400/40 bg-sky-500/[0.06] px-4 py-3 transition-all hover:border-sky-500/70 hover:bg-sky-500/10"
              >
                <span className="flex items-center gap-2 text-sm font-black text-sky-700 dark:text-sky-300">
                  <Video className="h-4.5 w-4.5" />
                  گفت‌وگو با گوگل‌میت (لینک مشاور شما)
                </span>
                <ExternalLink className="h-4 w-4 text-sky-500" />
              </a>
            )}
          </div>
        </motion.div>
      )}

      {record && (
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 space-y-5"
        >
          <div className="ring-card p-6 text-center sm:p-8">
            <p className="text-sm font-bold text-muted-foreground">سلام {record.fullName} عزیز</p>
            <div className="mt-3">
              <CodeBox code={record.code} />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <SeverityBadge severity={record.severity} />
              <StatusBadge status={record.status} />
              <span className="text-xs text-muted-foreground">{timeAgoFa(record.createdAt)}</span>
            </div>
          </div>

          {/* گیت پرداخت حق ویزیت — وضعیت + ارسال مجدد رسید + پاپ‌آپ برخط تایید */}
          <PaymentStatusWatcher code={record.code} onVerified={() => void lookup(record.code)} />
          <RecordPayStatus
            code={record.code}
            payStatus={record.payStatus}
            rejectNote={record.payRejectNote}
            onResubmitted={() => void lookup(record.code)}
          />

          {/* timeline */}
          <div className="rounded-3xl border bg-card p-6">
            <h3 className="mb-5 font-bold">مسیر پرونده شما</h3>
            <ol className="relative space-y-6 border-r-2 border-dashed border-primary/30 pr-6">
              {TIMELINE.map((t, i) => {
                const done = i <= stageIndex;
                const current = i === stageIndex;
                return (
                  <li key={t.key} className="relative">
                    <span
                      className={`absolute -right-[35px] top-0 flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all duration-500 ${
                        done
                          ? "border-emerald-500 bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"
                          : "border-border bg-card text-muted-foreground"
                      } ${current && i === 1 ? "animate-pulse" : ""}`}
                    >
                      <t.icon className="h-4 w-4" />
                    </span>
                    <p className={`font-bold ${done ? "text-foreground" : "text-muted-foreground"}`}>{t.label}</p>
                    {i === 2 && current && (
                      <p className="mt-1 text-xs text-muted-foreground">پزشک در حال بررسی پرونده شماست…</p>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          {/* ===== نسخه پزشک ===== */}
          {record.prescription && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-amber-500 to-orange-500 p-[1.5px] shadow-lg"
            >
              <div className="rounded-3xl bg-card p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-black">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white">
                      <Pill className="h-5 w-5" />
                    </span>
                    نسخه و توصیه پزشک
                  </h3>
                  {record.prescribedAt && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {new Date(record.prescribedAt).toLocaleDateString("fa-IR", {
                        year: "numeric", month: "long", day: "numeric",
                      })}
                    </span>
                  )}
                </div>
                <div className="rounded-2xl border border-amber-400/30 bg-amber-50/60 p-4 dark:bg-amber-500/5">
                  <p className="whitespace-pre-wrap text-sm leading-8 text-foreground">{record.prescription}</p>
                </div>
                {record.prescriptionBy && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <Stethoscope className="h-3.5 w-3.5 text-primary" />
                    صادرکننده: {record.prescriptionBy}
                  </p>
                )}
              </div>
            </motion.div>
          )}
          {!record.prescription && record.status === "done" && (
            <div className="rounded-3xl border border-dashed border-amber-400/40 bg-amber-50 p-5 text-center text-sm font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              ویزیت شما ثبت شده است؛ نسخه پزشک به‌زودی در همین صفحه نمایش داده می‌شود.
            </div>
          )}

          {/* ===== ویزیت آنلاین: روم تماس (فقط پزشک می‌سازد — مورد ۸ + ۱۶) =====
              فقط برای ویزیت آنلاین غیرحضوری کارت تماس ظاهر می‌شود؛ بیمارِ پیش‌ویزیت حضوری
              هیچ کارت تماسی نمی‌بیند (مورد ۵: تفکیک کامل دو مسیر) */}
          {record.visitKind === "online" && (
            <OnlineVisitRoomCard recordCode={record.code} visitKind={record.visitKind} />
          )}

          {/* دعوت به نظرسنجی بعد از اتمام ویزیت */}
          {record.status === "done" && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => nav.navigate("feedback")}
              className="group flex w-full items-center gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-l from-amber-500/10 to-orange-500/5 p-4 text-right transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-amber-500/15"
            >
              <motion.span
                animate={{ rotate: [0, -8, 8, 0] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-600 dark:text-amber-400"
              >
                <Star className="h-5 w-5" />
              </motion.span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">ویزیتت تمام شد؟ تجربه‌ات را به ما بگو</span>
                <span className="mt-0.5 block text-[11px] leading-5 text-muted-foreground">با چند ستاره و یک جمله، به بهترشدن دکتر ۲۴۷ و بیماران بعدی کمک کن.</span>
              </span>
              <span className="rounded-full bg-amber-500/15 px-3 py-1.5 text-[11px] font-black text-amber-700 transition-colors group-hover:bg-amber-500 group-hover:text-white dark:text-amber-300">ثبت نظر</span>
            </motion.button>
          )}

          {/* ===== سفارش آنلاین دارو (بستر داروخانه آنلاین) ===== */}
          {record.prescription && (
            <div className="rounded-3xl border bg-card p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-black">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white">
                    <Pill className="h-5 w-5" />
                  </span>
                  سفارش آنلاین دارو
                </h3>
                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-[10px] font-black text-emerald-600 dark:text-emerald-300">
                  تحویل با پیک داروخانه حدود ۳۰ دقیقه
                </span>
              </div>

              {/* سفارش‌های ثبت‌شده — با کد رهگیری و نوار پیشرفت پنج‌مرحله‌ای */}
              {orders.length > 0 && (
                <div className="mb-4 space-y-4">
                  {orders.map((o) => (
                    <motion.div
                      key={o.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "relative overflow-hidden rounded-2xl border-2 p-[1.5px] transition-colors duration-700",
                        o.status === "delivered"
                          ? "bg-gradient-to-l from-emerald-500 to-teal-400"
                          : o.status === "cancelled"
                            ? "bg-gradient-to-l from-rose-500 to-rose-400"
                            : "bg-gradient-to-l from-sky-500 via-violet-500 to-emerald-400"
                      )}
                    >
                      <div className="rounded-2xl bg-card p-4">
                        {/* کد رهگیری مخصوص همین سفارش */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
                              <PackageCheck className="h-4.5 w-4.5" />
                            </span>
                            <div>
                              <p className="text-[10px] font-bold text-muted-foreground">کد رهگیری مرسوله دارو</p>
                              <button
                                type="button"
                                onClick={() => {
                                  void copyText(o.code).then(() => {
                                    setCopiedOrderId(o.id);
                                    setTimeout(() => setCopiedOrderId(""), 1600);
                                  });
                                }}
                                className="group flex items-center gap-1.5 text-base font-black text-emerald-600 transition-colors hover:text-emerald-700 dark:text-emerald-300"
                                style={{ direction: "ltr" }}
                                aria-label={`کپی کد رهگیری ${o.code}`}
                              >
                                {o.code}
                                {copiedOrderId === o.id ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5 opacity-40 transition-opacity group-hover:opacity-90" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className="text-[10px] text-muted-foreground">
                              پرداخت: {o.paymentMethod === "card" || o.paymentMethod === "online" ? "کارت به کارت" : "در محل با کارتخوان"} • {o.paymentStatus === "paid" ? "پرداخت شده" : "پرداخت نشده"}
                            </span>
                            <span className="text-[10px] text-muted-foreground">{timeAgoFa(o.createdAt)}</span>
                          </div>
                        </div>

                        {/* نوار پیشرفت پنج‌مرحله‌ای با آیکون متحرک */}
                        <OrderProgress status={o.status} />

                        {/* مورد ۲: کارت به کارت — شماره کارت + آپلود فیش (فقط برای روش کارت به کارت) */}
                        {(o.paymentMethod === "card" || o.paymentMethod === "online") && o.status !== "cancelled" && (
                          <CardToCardPayBox
                            o={o}
                            pharmacyCard={pharmacyCard}
                            holderName={pharmacyCardHolder}
                            uploading={uploadingReceipt === o.id}
                            onUpload={(f, tracking) => void uploadReceipt(o, f, tracking)}
                          />
                        )}

                        {/* اقلام نسخه */}
                        <div className="mt-3 rounded-xl border border-primary/20 bg-primary/[0.03] p-3">
                          <p className="mb-1.5 text-[10px] font-black text-muted-foreground">اقلام نسخه پزشک ({o.items.length.toLocaleString("fa-IR")} قلم)</p>
                          <ul className="space-y-1">
                            {o.items.slice(0, 6).map((it, i) => (
                              <li key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Pill className="h-3 w-3 text-primary/70" />
                                {it.name}
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* اقلام متفرقه (OTC) — جدا از نسخه */}
                        {o.otcItems.length > 0 && (
                          <div className="mt-2 rounded-xl border border-dashed border-amber-400/50 bg-amber-500/[0.06] p-3">
                            <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black text-amber-700 dark:text-amber-300">
                              <ShoppingBasket className="h-3.5 w-3.5" />
                              داروهای متفرقه (OTC) — درخواست شخصی شما، جدا از نسخه پزشک
                            </p>
                            <ul className="space-y-1">
                              {o.otcItems.map((it, i) => (
                                <li key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <ShoppingBasket className="h-3 w-3 text-amber-500/70" />
                                  {it.name}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {o.statusNote && (
                          <p className="mt-2 text-[10px] font-semibold text-muted-foreground">یادداشت داروخانه: {o.statusNote}</p>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* مورد ۳: اگر سفارش این ویزیت قبلاً تحویل شده، دیگر امکان سفارش مجدد نیست — نسخه جدید پزشک لازم است */}
              {!orders.some((o) => ["placed", "reviewing", "packing", "delivering"].includes(o.status)) && orders.some((o) => o.status === "delivered") && (
                <div className="rounded-2xl border border-emerald-300/60 bg-emerald-500/[0.07] p-4 text-center">
                  <PackageCheck className="mx-auto mb-2 h-8 w-8 text-emerald-500" />
                  <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                    سفارش داروی این ویزیت تحویل داده شد و فرایند کامل شده است
                  </p>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-6 text-muted-foreground">
                    برای سفارش مجدد دارو، پزشک باید نسخه جدید صادر کند؛ این یعنی یک ویزیت جدید و یک نسخه تازه.
                    تا آن موقع می‌توانید اقلام نسخه و سفارش قبلی را در همین صفحه ببینید.
                  </p>
                </div>
              )}

              {/* فرم سفارش جدید — فقط وقتی سفارش در جریان نیست و قبلاً چیزی تحویل نشده */}
              {!orders.some((o) => ["placed", "reviewing", "packing", "delivering"].includes(o.status)) && !orders.some((o) => o.status === "delivered") && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-dashed border-emerald-400/40 bg-emerald-50/60 p-3 text-xs font-semibold leading-6 text-emerald-700 dark:bg-emerald-500/5 dark:text-emerald-300">
                    اقلام سفارش مستقیماً از نسخه پزشکِ همین ویزیت ساخته می‌شود ({record.prescription.split("\n").filter((l) => l.trim().length > 1).length.toLocaleString("fa-IR")} قلم) — چیزی جز نسخه پزشک به سفارش اضافه نمی‌شود.
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-muted-foreground">نشانی کامل تحویل</label>
                    <Textarea
                      value={orderAddress}
                      onChange={(e) => setOrderAddress(e.target.value)}
                      placeholder="استان، شهر، خیابان، پلاک و واحد…"
                      className="min-h-20 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-muted-foreground">شماره موبایل در دسترس شما (به پیک تحویل داده می‌شود)</label>
                    <Input
                      value={orderPhone}
                      onChange={(e) => setOrderPhone(sanitizePhoneInput(e.target.value))}
                      placeholder="09xxxxxxxxx"
                      className="h-11 rounded-xl"
                      style={{ direction: "ltr" }}
                      inputMode="tel"
                      maxLength={11}
                    />
                    {orderPhone.length > 0 && !/^0\d{10}$/.test(orderPhone) && (
                      <p className="mt-1 text-[10px] font-bold text-rose-500">شماره موبایل باید دقیقاً ۱۱ رقم و با ۰۹ شروع شود</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-muted-foreground">روش پرداخت هزینه</label>
                    {/* مورد ۲: فقط دو روش پرداخت دارو — در محل با کارتخوان، یا کارت به کارت + ارسال فیش */}
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { key: "cash" as const, label: "در محل با کارتخوان", desc: "پرداخت با کارتخوان پیک هنگام تحویل" },
                        { key: "card" as const, label: "کارت به کارت", desc: "پس از تایید داروخانه، شماره کارت اعلام و فیش را بارگذاری می‌کنید" },
                      ].map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => setOrderPay(p.key)}
                          className={`rounded-xl border p-3 text-right transition-all hover:shadow-md ${
                            orderPay === p.key
                              ? "border-primary bg-primary/10 shadow-sm shadow-primary/20"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          <span className="block text-xs font-black">{p.label}</span>
                          <span className="mt-0.5 block text-[10px] leading-5 text-muted-foreground">{p.desc}</span>
                        </button>
                      ))}
                    </div>
                    {orderPay === "card" && (
                      <p className="mt-1.5 rounded-xl bg-amber-500/10 px-3 py-2 text-[10.5px] font-bold leading-5 text-amber-700 dark:text-amber-300">
                        پس از تایید درخواست داروخانه، شماره کارت در همین صفحه نمایش داده می‌شود؛ مبلغ را داروخانه با شما تماس می‌گیرد و اعلام می‌کند و بعد فیش واریز را همین‌جا بارگذاری می‌کنید.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-muted-foreground">توضیح برای داروخانه (اختیاری)</label>
                    <Input
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder="مثلاً: بعد از ساعت ۱۷ زنگ بزنید"
                      className="h-11 rounded-xl"
                    />
                  </div>
                  {/* داروهای متفرقه (OTC) — جدا از نسخه پزشک */}
                  <div className="rounded-2xl border border-dashed border-amber-400/50 bg-amber-500/[0.05] p-3.5">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-300">
                      <ShoppingBasket className="h-4 w-4" />
                      داروهای متفرقه (OTC) — اختیاری، جدا از نسخه پزشک
                    </label>
                    <p className="mb-2 text-[10.5px] leading-5 text-muted-foreground">
                      اگر غیر از داروهای نسخه، داروی دیگری هم می‌خواهی (مثلاً شربت، ویتامین یا وسایل پزشکی)،
                      نام هر کدام را در یک خط بنویس. این اقلام با برچسب جداگانه «OTC» به داروخانه اعلام می‌شود
                      و با نسخه پزشک قاطی نمی‌شود.
                    </p>
                    <Textarea
                      value={orderOtc}
                      onChange={(e) => setOrderOtc(e.target.value)}
                      placeholder={"مثلاً:\nویتامین D هزار واحدی\nیک عدد دماسنج دیجیتال"}
                      className="min-h-16 rounded-xl border-amber-400/40"
                    />
                  </div>
                  <Button
                    onClick={() => void submitOrder()}
                    disabled={ordering || orderAddress.trim().length < 10 || !/^0\d{10}$/.test(orderPhone.trim())}
                    className="h-12 w-full rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 text-white hover:opacity-95"
                  >
                    {ordering ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        در حال ثبت سفارش…
                      </>
                    ) : (
                      <>
                        <Pill className="h-5 w-5" />
                        ثبت سفارش دارو
                      </>
                    )}
                  </Button>
                </div>
              )}

              {orderMsg && (
                <p className={`mt-3 rounded-xl px-3 py-2 text-xs font-bold ${orderMsg.ok ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/10 text-rose-600 dark:text-rose-300"}`}>
                  {orderMsg.text}
                </p>
              )}

              {/* کارت تشکر پایان روند — مورد ۱۵: وقتی مرسوله به دست بیمار رسید */}
              {orders.some((o) => o.status === "delivered") && <DeliveredThanks />}
            </div>
          )}

          {/* معرفی‌نامه‌های صادرشده — سند رسمی پزشک، همان هنگامِ صدور این‌جا دیده می‌شود */}
          {referrals.length > 0 && (
            <div className="rounded-3xl border border-teal-500/30 bg-teal-500/5 p-6">
              <h3 className="mb-1 flex items-center gap-2 font-bold">
                <FileText className="h-4.5 w-4.5 text-primary" />
                معرفی‌نامه‌های صادرشده برای این پرونده ({referrals.length.toLocaleString("fa-IR")})
              </h3>
              <p className="mb-4 text-xs text-muted-foreground">
                سند رسمی پزشک آماده است؛ با یک کلیک باز می‌شود و همیشه در «حساب کاربری» شما هم در دسترس است.
              </p>
              <div className="space-y-2">
                {referrals.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-3 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{r.typeLabel}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        سند {r.docNumber}
                        {r.destinationName ? ` — مقصد: ${r.destinationName}` : r.destinationSpecialty ? ` — تخصص مقصد: ${r.destinationSpecialty}` : ""}
                        {r.issuedAt
                          ? ` — ${new Date(r.issuedAt).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" })}`
                          : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-teal-500/10 px-2.5 py-1 text-[10px] font-black text-teal-700 dark:text-teal-300">
                      {r.statusLabel}
                    </span>
                    <a
                      href={`/api/referrals/${r.id}/pdf?code=${encodeURIComponent(record.code)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 rounded-full bg-teal-600 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-teal-500"
                    >
                      مشاهده سند
                    </a>
                    <a
                      href={`/api/referrals/${r.id}/pdf?code=${encodeURIComponent(record.code)}&download=1`}
                      className="flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors hover:border-primary/40 hover:bg-primary/5"
                    >
                      <Download className="h-3.5 w-3.5" />
                      دانلود
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* attachments */}
          {record.attachments?.length > 0 && (
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-4 font-bold">مدارک پیوست‌شده شما ({record.attachments.length.toLocaleString("fa-IR")})</h3>
              <div className="space-y-2">
                {record.attachments.map((a) => (
                  <a
                    key={a.id}
                    href={`/api/files/${a.id}?code=${encodeURIComponent(record.code)}`}
                    download={a.fileName}
                    className="flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{a.fileName}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {a.size >= 1024 * 1024
                          ? `${(a.size / 1024 / 1024).toFixed(1)} MB`
                          : `${Math.max(1, Math.round(a.size / 1024))} KB`}
                      </span>
                    </span>
                    <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* summary */}
          {record.summary && (
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <Circle className="h-2 w-2 fill-primary text-primary" />
                خلاصه شرح‌حال ثبت‌شده در پرونده
              </h3>
              <p className="text-sm leading-8 text-muted-foreground">{record.summary}</p>
              {record.doctorName && (
                <p className="mt-3 text-xs text-muted-foreground">
                  پزشک مربوطه: <b className="text-foreground">{record.doctorName}</b>
                </p>
              )}
              {record.specialtySuggested && (
                <p className="mt-1 text-xs text-muted-foreground">
                  تخصص پیشنهادی: <b className="text-foreground">{record.specialtySuggested}</b>
                </p>
              )}
            </div>
          )}
        </motion.div>
      )}

    {/* ================= سوالات متداول ================= */}
    <FaqSection view="track" />
    </div>
  );
}
