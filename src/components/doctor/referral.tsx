"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  Download,
  Eye,
  FileSignature,
  Landmark,
  Loader2,
  Pencil,
  RefreshCcw,
  Send,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  REFERRAL_PRIORITIES,
  REFERRAL_STATUS_META,
  REFERRAL_TYPES,
  faDocNumber,
  type ReferralPatientInfo,
  type SerializedReferral,
} from "@/lib/referral";
import { publicFetch, postJSON } from "@/lib/api-client";
import { playDone, unlockAudio } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { timeAgoFa, toFaDigits } from "@/lib/types";

/* ============================================================
   قابلیت «صدور معرفی‌نامه و ارجاع بیمار» — پنل پزشک
   گام‌ها: ۱) نوع/مقصد/اولویت  ۲) فرم رسمی (پرشده از پرونده + ورودی پزشک)
   ۳) پیش‌نمایش و تایید نهایی  ۴) صدور PDF رسمی با شماره یکتا و QR
   فقط پزشک صادر می‌کند؛ بیمار فقط مشاهده/دانلود دارد.
   ============================================================ */

export interface ReferralRecordData {
  id: string;
  fullName: string;
  age: number;
  gender: string;
  nationalId: string | null;
  insurance: string | null;
  phone: string | null;
  complaint: string;
  summary: string | null;
  keyFindings: string[];
  prescription: string | null;
  code: string;
}

interface ReferralForm {
  type: string;
  destinationSpecialty: string;
  destinationName: string;
  priority: string;
  patientInfo: ReferralPatientInfo;
  history: string;
  medicalHistory: string;
  diagnosis: string;
  reason: string;
  neededSpecialty: string;
  actions: string;
  notes: string;
}

const EMPTY_PATIENT: ReferralPatientInfo = {
  fullName: "",
  age: "",
  gender: "",
  nationalId: "",
  insurance: "",
  phone: "",
};

function formFromRecord(record: ReferralRecordData, prev?: SerializedReferral): ReferralForm {
  const base: ReferralForm = {
    type: "specialist_doctor",
    destinationSpecialty: "",
    destinationName: "",
    priority: "routine",
    patientInfo: {
      fullName: record.fullName,
      age: String(record.age),
      gender: record.gender,
      nationalId: record.nationalId ?? "",
      insurance: record.insurance ?? "",
      phone: record.phone ?? "",
    },
    /* شرح‌حال و سوابق خودکار از پرونده — اطلاعات خوداظهاری از تشخیص پزشک جدا است */
    history: record.summary || record.complaint,
    medicalHistory: record.keyFindings.join("؛ "),
    diagnosis: "",
    reason: "",
    neededSpecialty: "",
    actions: record.prescription ?? "",
    notes: "",
  };
  if (prev) {
    return {
      type: prev.type,
      destinationSpecialty: prev.destinationSpecialty ?? "",
      destinationName: prev.destinationName ?? "",
      priority: prev.priority,
      patientInfo: prev.patientInfo,
      history: prev.history,
      medicalHistory: prev.medicalHistory,
      diagnosis: prev.diagnosis,
      reason: prev.reason,
      neededSpecialty: prev.neededSpecialty,
      actions: prev.actions,
      notes: prev.notes,
    };
  }
  return base;
}

export function ReferralSection({
  record,
  doctorName,
}: {
  record: ReferralRecordData;
  doctorName: string;
}) {
  const [list, setList] = useState<SerializedReferral[] | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editing, setEditing] = useState<SerializedReferral | null>(null);
  const [cancelling, setCancelling] = useState<SerializedReferral | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingBusy, setCancellingBusy] = useState(false);

  const load = useCallback(() => {
    publicFetch<{ referrals: SerializedReferral[] }>(`/api/referrals?recordId=${encodeURIComponent(record.id)}`)
      .then((r) => setList(r.referrals))
      .catch(() => setList([]));
  }, [record.id]);

  useEffect(() => {
    load();
  }, [load]);

  const openWizard = (prev?: SerializedReferral) => {
    setEditing(prev ?? null);
    setWizardOpen(true);
  };

  const doCancel = async () => {
    if (!cancelling || !cancelReason.trim()) return;
    setCancellingBusy(true);
    try {
      await postJSON(`/api/referrals/${cancelling.id}`, { action: "cancel", cancelReason });
      toast.success("معرفی‌نامه با ثبت علت لغو شد؛ سوابق حفظ گردید");
      setCancelling(null);
      setCancelReason("");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در لغو معرفی‌نامه");
    } finally {
      setCancellingBusy(false);
    }
  };

  return (
    <>
      {/* کارت اختصاصی معرفی‌نامه — رنگ متمایز (بنفش/ارغوانی) */}
      <div className="rounded-3xl border-2 border-violet-400/60 bg-gradient-to-l from-violet-600 to-fuchsia-600 p-[1.5px] shadow-lg">
        <div className="rounded-3xl bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-black">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
                <Landmark className="h-5 w-5" />
              </span>
              صدور معرفی‌نامه و ارجاع بیمار
            </h3>
            <Button
              onClick={() => openWizard()}
              className="rounded-xl bg-gradient-to-l from-violet-600 to-fuchsia-500 text-sm font-black text-white shadow-md shadow-violet-500/30 hover:opacity-95"
            >
              <FileSignature className="h-4.5 w-4.5" />
              صدور معرفی‌نامه جدید
            </Button>
          </div>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            در صورت نیاز بیمار به بررسی تخصصی‌تر، ادامه درمان توسط پزشک دیگر یا مراجعه به درمانگاه/بیمارستان،
            معرفی‌نامه رسمی دیجیتال صادر کنید؛ اطلاعات از پرونده بیمار به‌صورت خودکار در فرم قرار می‌گیرد.
          </p>

          {/* سوابق معرفی‌نامه‌های قبلی */}
          {list === null ? (
            <div className="mt-4 flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
            </div>
          ) : list.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-black text-violet-600 dark:text-violet-300">
                سوابق معرفی‌نامه‌های این پرونده ({toFaDigits(list.length)} مورد)
              </p>
              {list.map((r) => {
                const meta = REFERRAL_STATUS_META[r.status] ?? REFERRAL_STATUS_META.draft;
                return (
                  <div key={r.id} className="flex flex-wrap items-center gap-2.5 rounded-2xl border bg-secondary/30 px-3.5 py-3">
                    <span className="rounded-full bg-violet-500/10 px-2.5 py-1 text-[10px] font-black text-violet-600 dark:text-violet-300" style={{ direction: "ltr" }}>
                      {r.docNumber}
                    </span>
                    <div className="min-w-36 flex-1">
                      <p className="text-xs font-bold">{r.typeLabel}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {r.destinationName ? `${r.destinationName} • ` : ""}
                        {r.issuedAt ? timeAgoFa(r.issuedAt) : timeAgoFa(r.createdAt)}
                        {r.revisionReason ? " • نسخه اصلاحی" : ""}
                        {r.supersedesId ? ` • اصلاح نسخه REF-${faDocNumber(r.supersedesId)}` : ""}
                      </p>
                    </div>
                    <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", meta.className)}>
                      {r.statusLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {r.hasPdf && (
                        <a
                          href={`/api/referrals/${r.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          title="مشاهده PDF"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {r.hasPdf && (
                        <a
                          href={`/api/referrals/${r.id}/pdf?download=1`}
                          title="دانلود PDF"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {(r.status === "issued" || r.status === "viewed") && (
                        <>
                          <button
                            title="صدور نسخه اصلاحی با ثبت علت"
                            onClick={() => openWizard(r)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border text-amber-600 transition-colors hover:bg-amber-500/10 dark:text-amber-400"
                          >
                            <RefreshCcw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="لغو معرفی‌نامه با ثبت علت"
                            onClick={() => {
                              setCancelling(r);
                              setCancelReason("");
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {r.status === "draft" && (
                        <button
                          title="ادامه پیش‌نویس و صدور"
                          onClick={() => openWizard(r)}
                          className="flex h-8 items-center gap-1 rounded-lg bg-violet-500/10 px-2.5 text-[11px] font-bold text-violet-600 transition-colors hover:bg-violet-500 hover:text-white dark:text-violet-300"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          ادامه
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-violet-400/40 bg-violet-500/[0.04] p-3.5 text-center text-xs text-muted-foreground">
              هنوز معرفی‌نامه‌ای برای این پرونده صادر نشده است.
            </p>
          )}
        </div>
      </div>

      {/* ویزارد صدور */}
      <ReferralWizard
        open={wizardOpen}
        record={record}
        doctorName={doctorName}
        editing={editing}
        onClose={() => {
          setWizardOpen(false);
          setEditing(null);
        }}
        onIssued={() => {
          load();
        }}
      />

      {/* لغو با ثبت علت */}
      <Dialog open={Boolean(cancelling)} onOpenChange={(v) => !v && setCancelling(null)}>
        <DialogContent className="rounded-3xl sm:max-w-md" dir="rtl">
          <div className="space-y-4">
            {/* مورد ۱۳: DialogTitle الزامی — برای سازگاری با صفحه‌خوان‌ها */}
            <DialogTitle className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300">
                <Ban className="h-5 w-5" />
              </span>
              <span className="text-sm font-black">لغو معرفی‌نامه {cancelling?.docNumber}</span>
            </DialogTitle>
            <p className="-mt-3 text-[11px] text-muted-foreground">سند لغوشده در سوابق باقی می‌ماند و فقط غیرفعال می‌شود</p>
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason">علت لغو (الزامی)</Label>
              <Textarea
                id="cancel-reason"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="مثلاً: بیمار قبل از مراجعه به مرکز مقصد، درمان را در همین سامانه ادامه داد"
                className="resize-none rounded-xl"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={doCancel}
                disabled={cancellingBusy || !cancelReason.trim()}
                className="h-11 flex-1 rounded-xl bg-rose-600 font-black text-white hover:bg-rose-700"
              >
                {cancellingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
                ثبت لغو
              </Button>
              <Button variant="outline" onClick={() => setCancelling(null)} className="h-11 rounded-xl">
                انصراف
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ============================================================
   ویزارد صدور معرفی‌نامه — ۴ گام
============================================================ */

function ReferralWizard({
  open,
  record,
  doctorName,
  editing,
  onClose,
  onIssued,
}: {
  open: boolean;
  record: ReferralRecordData;
  doctorName: string;
  editing: SerializedReferral | null;
  onClose: () => void;
  onIssued: () => void;
}) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ReferralForm>(() => formFromRecord(record, editing ?? undefined));
  const [revisionReason, setRevisionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [issuedReferral, setIssuedReferral] = useState<SerializedReferral | null>(null);
  const [formError, setFormError] = useState("");

  /* وقتی ویزارد باز می‌شود، فرم تازه از پرونده (یا نسخه قبلی برای اصلاح) پر می‌شود.
     فقط روی «گذار بسته→باز» ریست می‌کنیم؛ اگر والد (داشبورد پزشک) هر ۴ ثانیه
     رفرش کند و پرونده جدید بسازد، فرم و گامِ وسط کار نباید پاک شود —
     این همان باگ «رفرش شدن پنل در هر مرحله» بود. */
  const prevOpen = useRef(false);
  useEffect(() => {
    if (open && !prevOpen.current) {
      setForm(formFromRecord(record, editing ?? undefined));
      setRevisionReason("");
      setIssuedReferral(null);
      setFormError("");
      setStep(0);
    }
    prevOpen.current = open;
  }, [open, record, editing]);

  const set = <K extends keyof ReferralForm>(key: K, value: ReferralForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  /* اعتبارسنجی هر گام */
  const stepValid = useMemo(() => {
    if (step === 0) {
      if (editing && revisionReason.trim().length < 5) return false;
      return Boolean(form.type && form.priority);
    }
    if (step === 1) {
      return (
        form.history.trim().length >= 5 &&
        form.diagnosis.trim().length >= 5 &&
        form.reason.trim().length >= 5 &&
        form.patientInfo.fullName.trim().length >= 3
      );
    }
    return true;
  }, [step, form, editing, revisionReason]);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setFormError("");
    unlockAudio();
    try {
      const payload: Record<string, unknown> = {
        recordId: record.id,
        ...form,
        issue: true,
      };
      if (editing) {
        payload.supersedesId = editing.id;
        payload.revisionReason = revisionReason;
      }
      const res = await postJSON<{ referral: SerializedReferral }>("/api/referrals", payload);
      setIssuedReferral(res.referral);
      setStep(3);
      playDone();
      toast.success(`معرفی‌نامه ${res.referral.docNumber} صادر شد`);
      onIssued();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "خطا در صدور معرفی‌نامه");
    } finally {
      setBusy(false);
    }
  };

  const typeMeta = REFERRAL_TYPES.find((t) => t.key === form.type);
  const priorityMeta = REFERRAL_PRIORITIES.find((p) => p.key === form.priority);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[94vh] overflow-y-auto rounded-3xl sm:max-w-2xl" dir="rtl">
        {/* مورد ۱۳: DialogTitle پنهان برای صفحه‌خوان‌ها — طراحی اصلی دست‌نخورده می‌ماند */}
        <DialogTitle className="sr-only">
          {editing ? `صدور نسخه اصلاحی از ${editing.docNumber}` : "صدور معرفی‌نامه و ارجاع بیمار"}
        </DialogTitle>
        <AnimatePresence mode="wait">
          {/* ---------- گام ۱: نوع ارجاع، مقصد و اولویت ---------- */}
          {step === 0 && (
            <motion.div key="s0" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-4">
              <WizardHeader
                title={editing ? `صدور نسخه اصلاحی از ${editing.docNumber}` : "صدور معرفی‌نامه و ارجاع بیمار"}
                sub={`پرونده ${record.code} — ${record.fullName}`}
                step={0}
              />

              {editing && (
                <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-300">
                    <RefreshCcw className="h-3.5 w-3.5" />
                    صدور نسخه اصلاحی — سوابق نسخه قبلی حفظ می‌شود
                  </p>
                  <Textarea
                    rows={2}
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    placeholder="علت اصلاح را بنویسید (الزامی — حداقل ۵ نویسه)"
                    className="resize-none rounded-xl bg-white/70 dark:bg-amber-500/5"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>نوع ارجاع</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {REFERRAL_TYPES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => set("type", t.key)}
                      className={cn(
                        "seg-btn rounded-2xl border-2 p-3.5 text-right transition-all",
                        form.type === t.key ? "border-violet-500 bg-violet-500/10 shadow-md" : "border-border bg-card hover:border-violet-400/50 hover:bg-violet-500/5"
                      )}
                    >
                      <p className="flex items-center justify-between text-sm font-black">
                        {t.label}
                        {form.type === t.key && <Check className="h-4 w-4 text-violet-500" />}
                      </p>
                      <p className="mt-1 text-[10px] leading-5 text-muted-foreground">{t.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ref-specialty">تخصص موردنیاز (در صورت مشخص بودن)</Label>
                  <Input
                    id="ref-specialty"
                    value={form.destinationSpecialty}
                    onChange={(e) => set("destinationSpecialty", e.target.value)}
                    placeholder="مثلاً گوارش، ارتوپدی، قلب…"
                    className="h-11 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ref-dest">نام پزشک یا مرکز درمانی مقصد</Label>
                  <Input
                    id="ref-dest"
                    value={form.destinationName}
                    onChange={(e) => set("destinationName", e.target.value)}
                    placeholder="مثلاً دکتر احمدی / بیمارستان میلاد"
                    className="h-11 rounded-xl"
                  />
                </div>
              </div>
              <p className="rounded-xl bg-secondary/60 px-3.5 py-2 text-[10px] leading-5 text-muted-foreground">
                اگر مقصد را نمی‌دانید، این دو فیلد را خالی بگذارید؛ بیمار خودش مرکز را انتخاب می‌کند.
              </p>

              <div className="space-y-1.5">
                <Label>اولویت ارجاع</Label>
                <div className="grid grid-cols-3 gap-2">
                  {REFERRAL_PRIORITIES.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => set("priority", p.key)}
                      className={cn(
                        "seg-btn rounded-2xl border-2 p-3 text-center transition-all",
                        form.priority === p.key ? "border-violet-500 bg-violet-500/10 shadow-md" : "border-border bg-card hover:border-violet-400/50"
                      )}
                    >
                      <p className={cn(
                        "text-sm font-black",
                        p.key === "urgent" && "text-rose-600 dark:text-rose-300",
                        p.key === "asap" && "text-amber-600 dark:text-amber-300"
                      )}>
                        {p.label}
                      </p>
                      <p className="mt-1 text-[9px] leading-4 text-muted-foreground">{p.note}</p>
                    </button>
                  ))}
                </div>
              </div>

              {formError && <ErrorBox text={formError} />}
              <WizardNav
                onNext={() => setStep(1)}
                nextLabel="تکمیل فرم معرفی‌نامه"
                nextDisabled={!stepValid}
                onCancel={onClose}
              />
            </motion.div>
          )}

          {/* ---------- گام ۲: فرم رسمی معرفی‌نامه ---------- */}
          {step === 1 && (
            <motion.div key="s1" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-4">
              <WizardHeader title="فرم معرفی‌نامه پزشکی" sub="اطلاعات از پرونده به‌صورت خودکار پر شده و قابل ویرایش است" step={1} />

              {/* مشخصات بیمار — قابل ویرایش توسط پزشک */}
              <fieldset className="rounded-2xl border border-violet-300/60 bg-violet-500/[0.04] p-4">
                <legend className="flex items-center gap-1.5 px-2 text-xs font-black text-violet-700 dark:text-violet-300">
                  <UserRound className="h-3.5 w-3.5" />
                  مشخصات بیمار (از پرونده — قابل ویرایش)
                </legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Field label="نام و نام خانوادگی" value={form.patientInfo.fullName} onChange={(v) => set("patientInfo", { ...form.patientInfo, fullName: v })} />
                  <Field label="سن" value={form.patientInfo.age} onChange={(v) => set("patientInfo", { ...form.patientInfo, age: v.replace(/\D/g, "").slice(0, 3) })} />
                  <Field label="جنسیت" value={form.patientInfo.gender} onChange={(v) => set("patientInfo", { ...form.patientInfo, gender: v })} />
                  <Field label="کد ملی" value={form.patientInfo.nationalId} onChange={(v) => set("patientInfo", { ...form.patientInfo, nationalId: v.replace(/\D/g, "").slice(0, 10) })} ltr />
                  <Field label="بیمه" value={form.patientInfo.insurance} onChange={(v) => set("patientInfo", { ...form.patientInfo, insurance: v })} />
                  <Field label="شماره تماس" value={form.patientInfo.phone} onChange={(v) => set("patientInfo", { ...form.patientInfo, phone: v })} ltr />
                </div>
              </fieldset>

              {/* شرح حال — خودکار از پرونده */}
              <AutoField
                label="شرح حال و علائم بیمار (الزامی)"
                sourceBadge={record.summary || record.complaint ? "از پرونده" : "واردشده توسط پزشک"}
                value={form.history}
                onChange={(v) => set("history", v)}
                rows={4}
                placeholder="شرح حال، سیر علائم و یافته‌های مهم گفتگو…"
              />

              <AutoField
                label="سوابق پزشکی مرتبط"
                sourceBadge={record.keyFindings.length > 0 ? "از پرونده" : "واردشده توسط پزشک"}
                value={form.medicalHistory}
                onChange={(v) => set("medicalHistory", v)}
                rows={3}
                placeholder="سابقه بیماری‌ها، داروها، حساسیت‌ها و یافته‌های کلیدی…"
              />

              <AutoField
                label="تشخیص اولیه پزشک (الزامی)"
                sourceBadge="واردشده توسط پزشک"
                value={form.diagnosis}
                onChange={(v) => set("diagnosis", v)}
                rows={3}
                placeholder="تشخیص اولیه شما به‌عنوان پزشک ارجاع‌دهنده…"
                required
              />

              <AutoField
                label="علت و ضرورت ارجاع (الزامی)"
                sourceBadge="واردشده توسط پزشک"
                value={form.reason}
                onChange={(v) => set("reason", v)}
                rows={3}
                placeholder="چرا این بیمار باید به مرکز مقصد ارجاع شود؛ چه یافته‌هایی نیاز به بررسی بیشتر دارد…"
                required
              />

              <Field
                label="تخصص یا بخش موردنیاز"
                value={form.neededSpecialty}
                onChange={(v) => set("neededSpecialty", v)}
                placeholder="مثلاً بخش گوارش — اگر در گام قبل نوشته‌اید، اینجا دقیق‌تر کنید"
              />

              <AutoField
                label="اقدامات و توصیه‌های انجام‌شده تا این لحظه"
                sourceBadge={record.prescription ? "از پرونده (نسخه)" : "واردشده توسط پزشک"}
                value={form.actions}
                onChange={(v) => set("actions", v)}
                rows={3}
                placeholder="درمان‌ها، نسخه‌ها و توصیه‌های ارائه‌شده…"
              />

              <AutoField
                label="توضیحات تکمیلی پزشک"
                sourceBadge="واردشده توسط پزشک"
                value={form.notes}
                onChange={(v) => set("notes", v)}
                rows={2}
                placeholder="نکات اضافی برای پزشک یا مرکز مقصد (اختیاری)"
              />

              {formError && <ErrorBox text={formError} />}
              <WizardNav
                onBack={() => setStep(0)}
                onNext={() => setStep(2)}
                nextLabel="مشاهده پیش‌نمایش"
                nextDisabled={!stepValid}
              />
            </motion.div>
          )}

          {/* ---------- گام ۳: پیش‌نمایش رسمی و تایید نهایی ---------- */}
          {step === 2 && (
            <motion.div key="s2" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-4">
              <WizardHeader title="بازبینی و تأیید نهایی" sub="این پیش‌نمایش دقیقاً همان سند رسمی است که صادر می‌شود" step={2} />

              {/* پیش‌نمایش سند با سبک سربرگ */}
              <div className="overflow-hidden rounded-2xl border-2 border-teal-500/50">
                <div className="flex items-center justify-between bg-gradient-to-l from-teal-600 to-emerald-500 px-4 py-3 text-white">
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-lg font-black">+</span>
                    <div>
                      <p className="text-sm font-black">سامانه پزشکی دکتر ۲۴۷</p>
                      <p className="text-[9px] opacity-90">معرفی‌نامه پزشکی و ارجاع بیمار</p>
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-[9px] opacity-90">شماره سند</p>
                    <p className="text-sm font-black" style={{ direction: "ltr" }}>REF-••••</p>
                  </div>
                </div>
                <div className="space-y-3 p-4 text-[12px] leading-7">
                  <PreviewRow title="مشخصات بیمار" lines={[
                    `${form.patientInfo.fullName} — ${form.patientInfo.age ? `${toFaDigits(form.patientInfo.age)} ساله` : ""} ${form.patientInfo.gender}`,
                    form.patientInfo.nationalId ? `کد ملی: ${toFaDigits(form.patientInfo.nationalId)}` : "",
                    `بیمه: ${form.patientInfo.insurance || "—"} | تماس: ${toFaDigits(form.patientInfo.phone || "—")}`,
                  ].filter(Boolean)} />
                  <PreviewRow title="نوع و اولویت ارجاع" lines={[
                    typeMeta?.label ?? form.type,
                    `اولویت: ${priorityMeta?.label ?? form.priority}`,
                    [form.destinationSpecialty && `تخصص/بخش: ${form.destinationSpecialty}`, form.destinationName && `مقصد: ${form.destinationName}`].filter(Boolean).join(" | ") || "مقصد: انتخاب بیمار",
                    `پزشک ارجاع‌دهنده: ${doctorName}`,
                  ]} />
                  <PreviewRow title="شرح حال و علائم" lines={[form.history]} />
                  {form.medicalHistory && <PreviewRow title="سوابق پزشکی مرتبط" lines={[form.medicalHistory]} />}
                  <PreviewRow title="تشخیص اولیه پزشک" lines={[form.diagnosis]} />
                  <PreviewRow title="علت و ضرورت ارجاع" lines={[form.reason]} />
                  {form.neededSpecialty && <PreviewRow title="تخصص یا بخش موردنیاز" lines={[form.neededSpecialty]} />}
                  {form.actions && <PreviewRow title="اقدامات و توصیه‌های انجام‌شده" lines={[form.actions]} />}
                  {form.notes && <PreviewRow title="توضیحات تکمیلی" lines={[form.notes]} />}
                  <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-[10px] font-bold leading-5 text-amber-700 dark:text-amber-300">
                    پس از صدور، سند PDF رسمی با سربرگ، شماره یکتا، QR اعتبارسنجی و محل امضا و مهر تولید می‌شود و هم‌زمان در پرونده بیمار و پنل او ثبت می‌گردد. سند صادرشده قابل ویرایش مستقیم نیست؛ اصلاح فقط با نسخه جدید و ثبت علت.
                  </p>
                </div>
              </div>

              {formError && <ErrorBox text={formError} />}
              <WizardNav
                onBack={() => setStep(1)}
                onNext={submit}
                nextLabel={busy ? "در حال صدور…" : editing ? "تایید نهایی و صدور نسخه اصلاحی" : "تایید نهایی و صدور معرفی‌نامه"}
                nextDisabled={busy || !stepValid}
                nextIcon={busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Send className="h-4.5 w-4.5" />}
                nextClass="bg-gradient-to-l from-violet-600 to-fuchsia-500"
              />
            </motion.div>
          )}

          {/* ---------- گام ۴: صدور موفق ---------- */}
          {step === 3 && issuedReferral && (
            <motion.div key="s3" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4 text-center">
              <div className="rounded-3xl bg-gradient-to-l from-violet-600 to-fuchsia-500 p-6 text-white">
                <FileSignature className="mx-auto h-11 w-11" />
                <p className="mt-3 text-lg font-black">معرفی‌نامه به‌صورت رسمی صادر شد</p>
                <p className="mt-1 text-sm font-bold opacity-90" style={{ direction: "ltr" }}>
                  {issuedReferral.docNumber}
                </p>
              </div>
              <p className="mx-auto max-w-md text-xs leading-6 text-muted-foreground">
                سند PDF رسمی با سربرگ دکتر ۲۴۷، شماره یکتا، تاریخ و ساعت صدور و بارکد اعتبارسنجی تولید شد؛
                هم‌زمان در پرونده بیمار، پنل پزشک و بخش «معرفی‌نامه‌ها و ارجاعات» پنل بیمار ثبت گردید.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {issuedReferral.hasPdf && (
                  <a
                    href={`/api/referrals/${issuedReferral.id}/pdf?download=1`}
                    className="btn-med flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-black"
                  >
                    <Download className="h-4.5 w-4.5" />
                    دانلود PDF معرفی‌نامه
                  </a>
                )}
                <Button variant="outline" onClick={onClose} className="h-11 rounded-xl px-6">
                  بستن
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- اجزای کوچک ویزارد ---------- */

function WizardHeader({ title, sub, step }: { title: string; sub: string; step: number }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-black">{title}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>
        </div>
        <div className="flex items-center gap-1" aria-label={`گام ${toFaDigits(step + 1)} از ۳`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn("h-1.5 rounded-full transition-all", i < step ? "w-6 bg-violet-500" : i === step ? "w-8 bg-violet-600" : "w-3 bg-violet-500/25")} />
          ))}
        </div>
      </div>
    </div>
  );
}

function WizardNav({
  onBack,
  onNext,
  nextLabel,
  nextDisabled,
  onCancel,
  nextIcon,
  nextClass,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel: string;
  nextDisabled?: boolean;
  onCancel?: () => void;
  nextIcon?: React.ReactNode;
  nextClass?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {onBack && (
        <Button variant="outline" onClick={onBack} className="h-11 rounded-xl border-primary/30 hover:bg-primary/10">
          <ArrowRight className="h-4 w-4" />
          قبلی
        </Button>
      )}
      {onCancel && (
        <Button variant="outline" onClick={onCancel} className="h-11 rounded-xl">
          انصراف
        </Button>
      )}
      <Button
        onClick={onNext}
        disabled={nextDisabled}
        className={cn(
          "h-11 flex-1 rounded-xl font-black text-white hover:opacity-95 disabled:opacity-40",
          nextClass ?? "bg-violet-600 hover:bg-violet-700"
        )}
      >
        {nextIcon ?? <ArrowLeft className="h-4.5 w-4.5" />}
        {nextLabel}
      </Button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  ltr,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  ltr?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px]">{label}</Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 rounded-xl"
        style={ltr ? { direction: "ltr" } : undefined}
      />
    </div>
  );
}

/** فیلد با نشان منبع: «از پرونده» یا «واردشده توسط پزشک» */
function AutoField({
  label,
  sourceBadge,
  value,
  onChange,
  rows = 3,
  placeholder,
  required,
}: {
  label: string;
  sourceBadge: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
  required?: boolean;
}) {
  const fromRecord = sourceBadge === "از پرونده" || sourceBadge === "از پرونده (نسخه)";
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <Label className="text-[11px]">
          {label}
          {required && <span className="text-rose-500"> *</span>}
        </Label>
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[9px] font-black",
            fromRecord
              ? "border-teal-300 bg-teal-500/10 text-teal-700 dark:border-teal-500/40 dark:text-teal-300"
              : "border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-500/40 dark:text-amber-300"
          )}
        >
          {sourceBadge}
        </span>
      </div>
      <Textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="resize-none rounded-xl" />
    </div>
  );
}

function PreviewRow({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-xl border bg-secondary/30 p-3">
      <p className="mb-1 text-[10px] font-black text-violet-700 dark:text-violet-300">{title}</p>
      {lines.map((l, i) => (
        <p key={i} className="whitespace-pre-wrap text-[11px] leading-6 text-muted-foreground">{l}</p>
      ))}
    </div>
  );
}

function ErrorBox({ text }: { text: string }) {
  return (
    <p className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-300">{text}</p>
  );
}
