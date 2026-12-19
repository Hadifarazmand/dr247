"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Check,
  Download,
  Eye,
  FileText,
  Landmark,
  Loader2,
  ReceiptText,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  REFERRAL_STATUS_META,
  referralPriorityLabel,
  type SerializedReferral,
} from "@/lib/referral";
import { faToman, type InvoiceItem, type SerializedInvoice } from "@/lib/invoice";
import { publicFetch, postJSON, authHeaders } from "@/lib/api-client";
import { playDone, unlockAudio } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { timeAgoFa, toFaDigits } from "@/lib/types";

/* ============================================================
   بخش «معرفی‌نامه‌ها و ارجاعات» پنل بیمار — سوابق پزشکی
   ============================================================ */

interface PatientReferral extends SerializedReferral {
  doctorName: string;
  doctorSpecialty: string;
}

export function ReferralsSection() {
  const [referrals, setReferrals] = useState<PatientReferral[] | null>(null);
  const [detail, setDetail] = useState<PatientReferral | null>(null);

  const load = useCallback(() => {
    publicFetch<{ referrals: PatientReferral[] }>("/api/referrals")
      .then((r) => setReferrals(r.referrals))
      .catch(() => setReferrals([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (ref: PatientReferral) => {
    try {
      /* باز کردن جزئیات = ثبت وضعیت «مشاهده‌شده» سمت سرور */
      const res = await publicFetch<{ referral: SerializedReferral }>(`/api/referrals/${ref.id}`);
      setDetail({ ...ref, ...res.referral, doctorName: ref.doctorName, doctorSpecialty: ref.doctorSpecialty });
      setReferrals((list) =>
        (list ?? []).map((r) =>
          r.id === ref.id ? { ...r, status: res.referral.status, statusLabel: res.referral.statusLabel } : r
        )
      );
    } catch {
      toast.error("خطا در دریافت معرفی‌نامه");
    }
  };

  return (
    <>
      <h2 className="mb-3 mt-8 flex items-center gap-2 text-base font-black">
        <Landmark className="h-5 w-5 text-violet-500" />
        معرفی‌نامه‌ها و ارجاعات
      </h2>
      {referrals === null ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : referrals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-violet-400/40 bg-violet-500/[0.05] p-6 text-center text-sm leading-7 text-muted-foreground">
          هنوز معرفی‌نامه‌ای برای شما صادر نشده است؛ اگر پزشک تشخیص دهد ادامه درمان شما نیازمند بررسی
          تخصصی‌تر یا مراجعه به درمانگاه/بیمارستان است، معرفی‌نامه رسمی در پرونده شما صادر و همین‌جا قابل مشاهده و دانلود می‌شود.
        </div>
      ) : (
        <div className="space-y-2.5">
          {referrals.map((r) => {
            const meta = REFERRAL_STATUS_META[r.status] ?? REFERRAL_STATUS_META.draft;
            return (
              <div key={r.id} className="rounded-2xl border bg-card p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
                    <Landmark className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-40 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                      {r.typeLabel}
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>
                        {r.docNumber}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {r.doctorName ? `صادرکننده: ${r.doctorName}` : ""}
                      {r.destinationName ? ` • مقصد: ${r.destinationName}` : ""}
                      {r.issuedAt ? ` • ${timeAgoFa(r.issuedAt)}` : ""}
                    </p>
                  </div>
                  <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", meta.className)}>
                    {r.statusLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => openDetail(r)} className="rounded-full border-violet-400/50 hover:bg-violet-500/10 hover:text-violet-600">
                      <Eye className="h-3.5 w-3.5" />
                      مشاهده
                    </Button>
                    {r.hasPdf && (
                      <a
                        href={`/api/referrals/${r.id}/pdf?download=1`}
                        className="flex h-8 items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-3 text-[11px] font-bold text-primary transition-colors hover:bg-primary hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        دانلود PDF
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* جزئیات معرفی‌نامه */}
      <Dialog open={Boolean(detail)} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-2xl">
          {detail && (
            <div className="space-y-4" dir="rtl">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-l from-violet-600 to-fuchsia-500 p-4 text-white">
                <div>
                  {/* مورد ۱۳: DialogTitle الزامی — برای سازگاری با صفحه‌خوان‌ها */}
                  <DialogTitle className="text-sm font-black">معرفی‌نامه پزشکی و ارجاع بیمار</DialogTitle>
                  <p className="mt-0.5 text-[11px] opacity-90" style={{ direction: "ltr" }}>
                    {detail.docNumber}
                  </p>
                </div>
                <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-black">
                  {REFERRAL_STATUS_META[detail.status]?.label ?? detail.statusLabel}
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <InfoRow label="نوع ارجاع" value={detail.typeLabel} />
                <InfoRow label="اولویت ارجاع" value={referralPriorityLabel(detail.priority)} />
                {detail.destinationSpecialty && <InfoRow label="تخصص/بخش موردنیاز" value={detail.destinationSpecialty} />}
                {detail.destinationName && <InfoRow label="پزشک یا مرکز مقصد" value={detail.destinationName} />}
                <InfoRow label="پزشک صادرکننده" value={[detail.doctorName, detail.doctorSpecialty].filter(Boolean).join(" — ")} />
                {detail.issuedAt && <InfoRow label="تاریخ صدور" value={new Date(detail.issuedAt).toLocaleDateString("fa-IR")} />}
              </div>

              <DetailBlock title="شرح حال و علائم" text={detail.history} />
              <DetailBlock title="سوابق پزشکی مرتبط" text={detail.medicalHistory} />
              <DetailBlock title="تشخیص اولیه پزشک" text={detail.diagnosis} />
              <DetailBlock title="علت و ضرورت ارجاع" text={detail.reason} />
              {detail.actions && <DetailBlock title="اقدامات و توصیه‌های انجام‌شده" text={detail.actions} />}
              {detail.notes && <DetailBlock title="توضیحات تکمیلی" text={detail.notes} />}
              {detail.status === "cancelled" && detail.cancelReason && (
                <DetailBlock title="علت لغو" text={detail.cancelReason} tone="rose" />
              )}

              {detail.statusHistory.length > 0 && (
                <div className="rounded-2xl border p-4">
                  <p className="mb-2 text-xs font-black text-muted-foreground">سوابق وضعیت سند</p>
                  <div className="space-y-1.5">
                    {detail.statusHistory.map((h, i) => (
                      <p key={i} className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        {REFERRAL_STATUS_META[h.status]?.label ?? h.status} — {timeAgoFa(h.at)}
                        {h.note ? ` — ${h.note}` : ""}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {detail.hasPdf && (
                <a
                  href={`/api/referrals/${detail.id}/pdf?download=1`}
                  className="btn-med flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-black"
                >
                  <Download className="h-4.5 w-4.5" />
                  دانلود معرفی‌نامه (PDF رسمی)
                </a>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="rounded-xl border bg-secondary/40 px-3.5 py-2.5">
      <p className="text-[10px] font-bold text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xs font-bold leading-6">{value}</p>
    </div>
  );
}

function DetailBlock({ title, text, tone }: { title: string; text: string; tone?: "rose" }) {
  if (!text) return null;
  return (
    <div
      className={cn(
        "rounded-2xl border p-4",
        tone === "rose" ? "border-rose-300 bg-rose-50/60 dark:border-rose-500/40 dark:bg-rose-500/10" : "bg-secondary/30"
      )}
    >
      <p className="mb-1.5 text-xs font-black">{title}</p>
      <p className="whitespace-pre-wrap text-[13px] leading-7 text-muted-foreground">{text}</p>
    </div>
  );
}

/* ============================================================
   فاکتور دیجیتال خدمات — انتخاب خدمات + لحاظ بیمه + صدور + دانلود/اشتراک
   ============================================================ */

interface AvailableService {
  kind: string;
  refId: string;
  refCode: string;
  title: string;
  date: string;
  basePrice: number;
  insuranceShare: number;
}

type IssuePhase = "closed" | "select" | "processing" | "done";

function keyOf(s: AvailableService): string {
  return `${s.kind}:${s.refId}`;
}

export function InvoiceSection() {
  const [available, setAvailable] = useState<AvailableService[] | null>(null);
  const [invoices, setInvoices] = useState<SerializedInvoice[] | null>(null);
  const [phase, setPhase] = useState<IssuePhase>("closed");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [insured, setInsured] = useState<Set<string>>(new Set());
  const [issued, setIssued] = useState<SerializedInvoice | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    publicFetch<{ available: AvailableService[]; invoices: SerializedInvoice[] }>("/api/invoice")
      .then((r) => {
        setAvailable(r.available);
        setInvoices(r.invoices);
      })
      .catch(() => {
        setAvailable([]);
        setInvoices([]);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = () => {
    if (!available || available.length === 0) return;
    setError("");
    setIssued(null);
    setSelected(new Set(available.map(keyOf)));
    /* بیمه به‌صورت پیش‌فرض برای خدمات با پوشش فعال تیک می‌خورد؛ بیمار می‌تواند بردارد */
    setInsured(new Set(available.filter((s) => s.insuranceShare > 0).map(keyOf)));
    /* مورد ۱۹: کد تخفیفی که در ابتدای مسیر پرداخت (صفحه ویزیت آنلاین) ثبت شده، خودکار می‌آید */
    try {
      const saved = sessionStorage.getItem("dr247_discount_code");
      if (saved) setDiscountInput(saved);
    } catch {
      /* ignore */
    }
    setPhase("select");
  };

  /* مورد ۶: کد تخفیف — فهرست کدهای فعال برای پیش‌نمایش محلی؛ اعتبار نهایی سمت سرور */
  const [discountInput, setDiscountInput] = useState("");
  const [activeDiscounts, setActiveDiscounts] = useState<{ code: string; percent: number; serviceKey: string }[]>([]);
  useEffect(() => {
    if (phase !== "select") return;
    fetch("/api/discounts/active")
      .then((r) => r.json())
      .then((d) => setActiveDiscounts(Array.isArray(d.discounts) ? d.discounts : []))
      .catch(() => setActiveDiscounts([]));
  }, [phase]);

  const matchedDiscount = useMemo(() => {
    const code = discountInput.trim().toUpperCase();
    if (!code) return null;
    return (
      activeDiscounts.find((d) => d.code === code) ?? null
    );
  }, [discountInput, activeDiscounts]);

  const toggle = (set: Set<string>, k: string, setter: (v: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setter(next);
  };

  const chosen = useMemo(
    () => (available ?? []).filter((s) => selected.has(keyOf(s))),
    [available, selected]
  );

  const totals = useMemo(() => {
    let base = 0;
    let disc = 0;
    let dcAmount = 0;
    const code = discountInput.trim().toUpperCase();
    for (const s of chosen) {
      base += s.basePrice;
      const insuranceDisc = insured.has(keyOf(s)) && s.insuranceShare > 0
        ? Math.round(s.basePrice * s.insuranceShare)
        : 0;
      disc += insuranceDisc;
      /* مورد ۶: تخفیف کد تخفیف فقط برای خدمات ویزیت و بعد از سهم بیمه */
      if (matchedDiscount) {
        const svcMatch = matchedDiscount.serviceKey === "all" || matchedDiscount.serviceKey === s.kind;
        const isVisit = s.kind === "visit_online" || s.kind === "visit_clinic";
        if (svcMatch && isVisit) {
          dcAmount += Math.round((s.basePrice - insuranceDisc) * (matchedDiscount.percent / 100));
        }
      }
    }
    return { base, disc, dcAmount, payable: base - disc - dcAmount };
  }, [chosen, insured, discountInput, matchedDiscount]);

  const issue = async () => {
    if (chosen.length === 0) {
      setError("حداقل یک خدمت را برای فاکتور انتخاب کنید");
      return;
    }
    setError("");
    setPhase("processing");
    unlockAudio();
    try {
      const res = await postJSON<{ invoice: SerializedInvoice }>('/api/invoice', {
        items: chosen.map((s) => ({
          kind: s.kind,
          refId: s.refId,
          applyInsurance: insured.has(keyOf(s)) && s.insuranceShare > 0,
        })),
        discountCode: discountInput.trim().toUpperCase() || null,
      });
      /* چند لحظه «پردازش صدور» نمایش داده می‌شود تا حس صدور سند کامل باشد */
      await new Promise((r) => setTimeout(r, 1400));
      setIssued(res.invoice);
      setPhase("done");
      playDone();
      toast.success(`فاکتور ${res.invoice.code} صادر شد`);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در صدور فاکتور");
      setPhase("select");
    }
  };

  const shareInvoice = async (inv: SerializedInvoice) => {
    try {
      const res = await fetch(`/api/invoice/${inv.id}/pdf`, { headers: authHeaders(`/api/invoice/${inv.id}/pdf`) });
      const blob = await res.blob();
      const file = new File([blob], `${inv.code}.pdf`, { type: "application/pdf" });
      const nav = navigator as Navigator & {
        canShare?: (d: { files?: File[] }) => boolean;
        share?: (d: { files?: File[]; title?: string; text?: string }) => Promise<void>;
      };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: `فاکتور ${inv.code}`, text: "فاکتور دیجیتال خدمات من از سامانه دکتر ۲۴۷" });
        toast.success("فاکتور به اشتراک گذاشته شد");
      } else {
        toast.info("اشتراک‌گذاری مستقیم در این دستگاه فعال نیست؛ فایل دانلود شد تا خودتان ارسال کنید");
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${inv.code}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      toast.error("خطا در اشتراک‌گذاری فاکتور");
    }
  };

  const hasServices = Boolean(available && available.length > 0);

  return (
    <>
      {/* کارت اصلی فاکتور */}
      <div className="mt-8 overflow-hidden rounded-3xl bg-gradient-to-l from-sky-600 to-indigo-600 p-[1.5px] shadow-lg">
        <div className="rounded-3xl bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-md">
              <ReceiptText className="h-6 w-6" />
            </span>
            <div className="min-w-40 flex-1">
              <h2 className="flex flex-wrap items-center gap-2 text-base font-black">
                فاکتور دیجیتال خدمات
                {invoices && invoices.length > 0 && (
                  <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-black text-sky-600 dark:text-sky-300">
                    {toFaDigits(invoices.length)} فاکتور صادرشده
                  </span>
                )}
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                {hasServices
                  ? `${toFaDigits(available!.length)} خدمت کامل‌شده آماده صدور فاکتور است — بیمه هر خدمت را خودتان انتخاب می‌کنید.`
                  : "پس از کامل شدن هر خدمت (ویزیت، سفارش دارو و…) گزینه صدور فاکتور دیجیتال همین‌جا فعال می‌شود."}
              </p>
            </div>
            <Button
              onClick={openModal}
              disabled={!hasServices}
              className="h-12 rounded-xl bg-gradient-to-l from-sky-600 to-indigo-500 px-6 text-sm font-black text-white shadow-md shadow-sky-500/30 transition-all hover:opacity-95 disabled:opacity-40"
            >
              <ReceiptText className="h-4.5 w-4.5" />
              دریافت فاکتور دیجیتال
            </Button>
          </div>

          {/* فاکتورهای قبلی */}
          {invoices && invoices.length > 0 && (
            <div className="mt-4 space-y-2 border-t pt-4">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center gap-2.5 rounded-xl border bg-secondary/30 px-3.5 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-300">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-32 flex-1">
                    <p className="text-xs font-black" style={{ direction: "ltr" }}>
                      {inv.code}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {timeAgoFa(inv.issuedAt)} • {toFaDigits(inv.items.length)} خدمت
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-black text-emerald-600 dark:text-emerald-300">
                    {faToman(inv.totalPayable)}
                  </span>
                  <a
                    href={`/api/invoice/${inv.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-8 items-center gap-1 rounded-lg bg-primary/10 px-2.5 text-[11px] font-bold text-primary transition-colors hover:bg-primary hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    مشاهده
                  </a>
                  <button
                    onClick={() => shareInvoice(inv)}
                    className="flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    اشتراک
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* مودال صدور فاکتور — پنجره کوچک درون همان پنجره اصلی */}
      <Dialog open={phase !== "closed"} onOpenChange={(v) => !v && setPhase("closed")}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-xl">
          {/* مورد ۱۳: DialogTitle پنهان برای صفحه‌خوان‌ها */}
          <DialogTitle className="sr-only">صدور فاکتور دیجیتال</DialogTitle>
          <AnimatePresence mode="wait">
            {phase === "select" && (
              <motion.div key="select" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4" dir="rtl">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white">
                    <ReceiptText className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-black">صدور فاکتور دیجیتال</p>
                    <p className="text-[11px] text-muted-foreground">خدمات و بیمه هر خدمت را انتخاب و تایید کنید</p>
                  </div>
                </div>

                <div className="max-h-64 space-y-2 overflow-y-auto pl-1">
                  {(available ?? []).map((s) => {
                    const k = keyOf(s);
                    const inSelected = selected.has(k);
                    const canInsure = s.insuranceShare > 0;
                    const inInsured = insured.has(k) && canInsure;
                    const disc = inInsured ? Math.round(s.basePrice * s.insuranceShare) : 0;
                    return (
                      <div
                        key={k}
                        className={cn(
                          "rounded-2xl border-2 p-3.5 transition-all",
                          inSelected ? "border-sky-400/60 bg-sky-500/[0.05]" : "border-border bg-card opacity-60"
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={inSelected}
                            onClick={() => toggle(selected, k, setSelected)}
                            className={cn(
                              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all",
                              inSelected ? "border-sky-500 bg-sky-500 text-white" : "border-slate-400 bg-card"
                            )}
                            aria-label={`شامل کردن ${s.title} در فاکتور`}
                          >
                            {inSelected && <Check className="h-3.5 w-3.5" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-black leading-6">{s.title}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                              <span style={{ direction: "ltr" }}>{s.refCode}</span>
                              <span>•</span>
                              <span>{timeAgoFa(s.date)}</span>
                            </p>

                            {canInsure && (
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={inInsured}
                                disabled={!inSelected}
                                onClick={() => toggle(insured, k, setInsured)}
                                className={cn(
                                  "mt-2 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition-all disabled:opacity-40",
                                  inInsured
                                    ? "border-emerald-400 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                                    : "border-border bg-card text-muted-foreground"
                                )}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                لحاظ شدن بیمه برای این خدمت ({toFaDigits(Math.round(s.insuranceShare * 100))}٪)
                              </button>
                            )}
                          </div>
                          <div className="text-left">
                            <p className="h-4 text-[10px] text-muted-foreground line-through">{inInsured && disc > 0 ? faToman(s.basePrice) : ""}</p>
                            <p className="text-xs font-black text-sky-600 dark:text-sky-300">{faToman(s.basePrice - disc)}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* تغییر ۶: دیگر نیازی به واردکردن کد تخفیف در فاکتور نیست —
                    کدِ تأییدشده در مرحلهٔ پرداخت (گیت کارت‌به‌کارت) به‌صورت خودکار همین‌جا اعمال می‌شود */}
                {discountInput.trim() && matchedDiscount && (
                  <p className="flex items-center gap-1.5 rounded-xl border border-orange-300/60 bg-orange-500/10 px-3 py-2 text-[11px] font-black text-orange-600 dark:text-orange-300">
                    <BadgeCheck className="h-4 w-4" />
                    تخفیف {toFaDigits(matchedDiscount.percent)}٪ از کد وارد‌شده در مرحلهٔ پرداخت، خودکار اعمال شده است
                  </p>
                )}

                {/* جمع‌ها */}
                <div className="rounded-2xl border-2 border-sky-300/60 bg-sky-500/[0.06] p-4">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>جمع خدمات</span>
                    <span>{faToman(totals.base)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-300">
                    <span>سهم بیمه (بخش‌های تیک‌خورده)</span>
                    <span>− {faToman(totals.disc)}</span>
                  </div>
                  {totals.dcAmount > 0 && (
                    <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-orange-600 dark:text-orange-300">
                      <span>تخفیف کد تخفیف</span>
                      <span>− {faToman(totals.dcAmount)}</span>
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between border-t border-dashed pt-2 text-sm font-black">
                    <span>مبلغ قابل پرداخت</span>
                    <span className="text-sky-600 dark:text-sky-300">{faToman(totals.payable)}</span>
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-300">{error}</p>
                )}

                <div className="flex gap-2">
                  <Button onClick={issue} className="btn-med h-12 flex-1 rounded-xl text-sm font-black">
                    <BadgeCheck className="h-4.5 w-4.5" />
                    تایید و صدور فاکتور
                  </Button>
                  <Button variant="outline" onClick={() => setPhase("closed")} className="h-12 rounded-xl">
                    انصراف
                  </Button>
                </div>
                <p className="text-center text-[10px] leading-5 text-muted-foreground">
                  پس از تایید، سامانه طی چند ثانیه فاکتور دیجیتال را با بارکد اعتبارسنجی صادر می‌کند.
                </p>
              </motion.div>
            )}

            {phase === "processing" && (
              <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-14 text-center" dir="rtl">
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-sky-500" />
                <p className="mt-5 text-base font-black">در حال پردازش و صدور فاکتور دیجیتال…</p>
                <p className="mx-auto mt-2 max-w-xs text-xs leading-6 text-muted-foreground">
                  محاسبه سهم بیمه، ثبت سند و تولید فایل رسمی با بارکد اعتبارسنجی
                </p>
                <div className="mx-auto mt-5 flex max-w-[220px] justify-between">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="h-2 w-16 rounded-full bg-sky-500"
                      animate={{ opacity: [0.25, 1, 0.25] }}
                      transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.28 }}
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {phase === "done" && issued && (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4" dir="rtl">
                <div className="rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-500 p-5 text-center text-white">
                  <BadgeCheck className="mx-auto h-10 w-10" />
                  <p className="mt-2 text-base font-black">فاکتور دیجیتال صادر شد</p>
                  <p className="mt-1 text-sm font-bold opacity-90" style={{ direction: "ltr" }}>
                    {issued.code}
                  </p>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <InfoRow label="نام بیمار" value={issued.patientName} />
                  <InfoRow label="کد ملی" value={issued.nationalId ? toFaDigits(issued.nationalId) : "—"} />
                  <InfoRow label="بیمه" value={issued.insurance ?? "—"} />
                  <InfoRow label="تاریخ صدور" value={new Date(issued.issuedAt).toLocaleDateString("fa-IR")} />
                </div>

                <div className="rounded-2xl border p-4">
                  <p className="mb-2 text-xs font-black text-muted-foreground">ریز خدمات فاکتور</p>
                  <div className="space-y-1.5">
                    {issued.items.map((it: InvoiceItem, i: number) => (
                      <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary/40 px-3 py-2">
                        <p className="min-w-32 flex-1 text-[11px] font-bold leading-5">{it.title}</p>
                        {it.insuranceApplied && (
                          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-black text-emerald-600 dark:text-emerald-300">
                            بیمه {faToman(it.insuranceDiscount)}
                          </span>
                        )}
                        <span className="text-[11px] font-black">{faToman(it.payable)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 space-y-1 border-t border-dashed pt-2.5 text-xs font-bold">
                    <p className="flex justify-between"><span>جمع پایه</span><span>{faToman(issued.totalBase)}</span></p>
                    <p className="flex justify-between text-emerald-600 dark:text-emerald-300"><span>سهم بیمه</span><span>− {faToman(issued.totalInsurance)}</span></p>
                    {issued.totalDiscount > 0 && (
                      <p className="flex justify-between text-orange-600 dark:text-orange-300"><span>تخفیف کد تخفیف</span><span>− {faToman(issued.totalDiscount)}</span></p>
                    )}
                    <p className="flex justify-between text-sm font-black"><span>مبلغ قابل پرداخت</span><span>{faToman(issued.totalPayable)}</span></p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/invoice/${issued.id}/pdf?download=1`}
                    className="btn-med flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-black"
                  >
                    <Download className="h-4.5 w-4.5" />
                    دانلود فاکتور (PDF)
                  </a>
                  <Button onClick={() => shareInvoice(issued)} className="h-11 flex-1 rounded-xl bg-sky-600 text-sm font-black text-white hover:bg-sky-700">
                    <Share2 className="h-4.5 w-4.5" />
                    اشتراک‌گذاری
                  </Button>
                </div>
                <Button variant="outline" onClick={() => setPhase("closed")} className="h-10 w-full rounded-xl">
                  <X className="h-4 w-4" />
                  بستن
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>
    </>
  );
}
