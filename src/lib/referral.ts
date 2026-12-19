/* ============================================================
   معرفی‌نامه پزشکی و ارجاع دیجیتال — انواع، اولویت‌ها، وضعیت‌ها و سریالایز
   (این فایل client-safe است؛ تولید PDF در src/lib/doc-pdf.ts و روت‌های API)
   ============================================================ */

import { toFaDigits } from "@/lib/types";

/* ---------- انواع ارجاع ---------- */

export type ReferralType = "specialist_doctor" | "other_doctor" | "clinic" | "hospital";

export const REFERRAL_TYPES: { key: ReferralType; label: string; desc: string }[] = [
  { key: "specialist_doctor", label: "ارجاع به پزشک متخصص", desc: "بررسی تخصصی‌تر موضوع توسط پزشک متخصص" },
  { key: "other_doctor", label: "ارجاع به پزشک دیگر", desc: "ادامه درمان توسط پزشک دیگر (عمومی یا هم‌تخصص)" },
  { key: "clinic", label: "ارجاع به درمانگاه", desc: "مراجعه به درمانگاه برای خدمات تشخیصی/درمانی" },
  { key: "hospital", label: "ارجاع به بیمارستان", desc: "بررسی در سطح بیمارستان یا خدمات تخصصی بیمارستانی" },
];

export function referralTypeLabel(key: string): string {
  return REFERRAL_TYPES.find((t) => t.key === key)?.label ?? key;
}

/* ---------- اولویت ارجاع ---------- */

export type ReferralPriority = "urgent" | "asap" | "routine";

export const REFERRAL_PRIORITIES: { key: ReferralPriority; label: string; note: string }[] = [
  { key: "urgent", label: "فوری", note: "باید در کوتاه‌ترین زمان بررسی شود" },
  { key: "asap", label: "در اولین فرصت", note: "در نخستین نوبت ممکن" },
  { key: "routine", label: "عادی", note: "طبق نوبت‌دهی معمول مرکز مقصد" },
];

export function referralPriorityLabel(key: string): string {
  return REFERRAL_PRIORITIES.find((p) => p.key === key)?.label ?? key;
}

/* ---------- وضعیت معرفی‌نامه ---------- */

export const REFERRAL_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  draft: {
    label: "پیش‌نویس",
    className:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
  },
  issued: {
    label: "صادرشده",
    className:
      "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
  },
  viewed: {
    label: "مشاهده‌شده",
    className:
      "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  cancelled: {
    label: "لغوشده",
    className:
      "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  },
};

/** شماره رسمی معرفی‌نامه: REF-0001 (از عدد ۱ شروع می‌شود) */
export function referralDocNumber(id: number): string {
  return `REF-${String(id).padStart(4, "0")}`;
}

/* ---------- ساختار سریالایزشده ---------- */

export interface ReferralStatusEntry {
  status: string;
  at: string;
  by: string;
  note: string;
}

export interface ReferralPatientInfo {
  fullName: string;
  age: string;
  gender: string;
  nationalId: string;
  insurance: string;
  phone: string;
}

export interface ReferralDoctorInfo {
  name: string;
  specialty: string;
  clinic: string;
}

export interface SerializedReferral {
  id: number;
  docNumber: string;
  recordId: string;
  recordCode: string;
  patientId: string | null;
  type: ReferralType;
  typeLabel: string;
  destinationSpecialty: string | null;
  destinationName: string | null;
  priority: ReferralPriority;
  priorityLabel: string;
  patientInfo: ReferralPatientInfo;
  doctorInfo: ReferralDoctorInfo;
  history: string;
  medicalHistory: string;
  diagnosis: string;
  reason: string;
  neededSpecialty: string;
  actions: string;
  notes: string;
  status: string;
  statusLabel: string;
  statusHistory: ReferralStatusEntry[];
  cancelReason: string | null;
  revisionReason: string | null;
  supersedesId: number | null;
  hasPdf: boolean;
  issuedAt: string | null;
  viewedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

function parseObj<T>(raw: string, fallback: T): T {
  try {
    const v = JSON.parse(raw);
    if (v && typeof v === "object" && !Array.isArray(v)) return { ...fallback, ...v } as T;
  } catch {
    /* ignore */
  }
  return fallback;
}

function parseHistory(raw: string): ReferralStatusEntry[] {
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v as ReferralStatusEntry[];
  } catch {
    /* ignore */
  }
  return [];
}

export function serializeReferral(
  r: {
    id: number;
    recordId: string;
    patientId?: string | null;
    type: string;
    destinationSpecialty?: string | null;
    destinationName?: string | null;
    priority: string;
    patientInfo: string;
    doctorInfo: string;
    history: string;
    medicalHistory: string;
    diagnosis: string;
    reason: string;
    neededSpecialty: string;
    actions: string;
    notes: string;
    status: string;
    statusHistory: string;
    cancelReason?: string | null;
    revisionReason?: string | null;
    supersedesId?: number | null;
    pdfSize?: number | null;
    issuedAt?: Date | null;
    viewedAt?: Date | null;
    cancelledAt?: Date | null;
    createdAt: Date;
    record?: { code: string } | null;
  }
): SerializedReferral {
  const EMPTY_PATIENT: ReferralPatientInfo = { fullName: "", age: "", gender: "", nationalId: "", insurance: "", phone: "" };
  const EMPTY_DOCTOR: ReferralDoctorInfo = { name: "", specialty: "", clinic: "" };
  return {
    id: r.id,
    docNumber: referralDocNumber(r.id),
    recordId: r.recordId,
    recordCode: r.record?.code ?? "",
    patientId: r.patientId ?? null,
    type: r.type as ReferralType,
    typeLabel: referralTypeLabel(r.type),
    destinationSpecialty: r.destinationSpecialty ?? null,
    destinationName: r.destinationName ?? null,
    priority: r.priority as ReferralPriority,
    priorityLabel: referralPriorityLabel(r.priority),
    patientInfo: parseObj(r.patientInfo, EMPTY_PATIENT),
    doctorInfo: parseObj(r.doctorInfo, EMPTY_DOCTOR),
    history: r.history,
    medicalHistory: r.medicalHistory,
    diagnosis: r.diagnosis,
    reason: r.reason,
    neededSpecialty: r.neededSpecialty,
    actions: r.actions,
    notes: r.notes,
    status: REFERRAL_STATUS_META[r.status] ? r.status : "draft",
    statusLabel: REFERRAL_STATUS_META[r.status]?.label ?? r.status,
    statusHistory: parseHistory(r.statusHistory),
    cancelReason: r.cancelReason ?? null,
    revisionReason: r.revisionReason ?? null,
    supersedesId: r.supersedesId ?? null,
    hasPdf: Boolean(r.pdfSize && r.pdfSize > 0),
    issuedAt: r.issuedAt ? r.issuedAt.toISOString() : null,
    viewedAt: r.viewedAt ? r.viewedAt.toISOString() : null,
    cancelledAt: r.cancelledAt ? r.cancelledAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  };
}

/* ---------- دسترسی پزشک به پرونده (همان قاعده پنل پزشک) ---------- */

export interface DoctorLike {
  id: string;
  clinicCode?: string | null;
  isOnShift?: boolean;
}

export interface RecordLike {
  doctorId?: string | null;
  source?: string | null;
  clinicCode?: string | null;
}

/** پزشک منتسب یا هم‌درمانگاه حاضر در شیفت */
export function canDoctorAccessRecord(record: RecordLike, doctor: DoctorLike): boolean {
  if (record.doctorId === doctor.id) return true;
  return record.source === "clinic" && record.clinicCode === doctor.clinicCode && Boolean(doctor.isOnShift);
}

/** تبدیل عدد به فارسی با صفر پرشده — برای شماره سند در UI */
export function faDocNumber(id: number): string {
  return toFaDigits(String(id).padStart(4, "0"));
}
