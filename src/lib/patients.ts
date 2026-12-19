import { db } from "@/lib/db";
import type { AttachmentMeta, ChatEntry } from "@/lib/types";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Generate a unique visit code like DR247-7F3K9Q (مورد ۶: پسوند جدید برند) */
export async function generateUniqueCode(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    let suffix = "";
    for (let j = 0; j < 6; j++) {
      suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    const code = `DR247-${suffix}`;
    const exists = await db.patientRecord.findUnique({ where: { code } });
    if (!exists) return code;
  }
  throw new Error("could not generate unique code");
}

export function parseConversation(raw: string): ChatEntry[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as ChatEntry[];
  } catch {
    /* ignore */
  }
  return [];
}

export interface SerializedRecord {
  id: string;
  code: string;
  fullName: string;
  age: number;
  gender: string;
  phone: string | null;
  insurance: string | null;
  nationalId: string | null;
  complaint: string;
  conversation: ChatEntry[];
  summary: string | null;
  keyFindings: string[];
  redFlags: string[];
  severity: string;
  aiOpinion: string | null;
  specialtySuggested: string | null;
  status: string;
  source: string;
  /* مورد ۵: نوع ویزیت — پیش ویزیت حضوری / ویزیت آنلاین غیرحضوری */
  visitKind: "inperson" | "online";
  /* گیت پرداخت حق ویزیت — unpaid | submitted | verified | rejected */
  payStatus?: string;
  payAmount?: number | null;
  payVerifiedAt?: string | null;
  payRejectNote?: string | null;
  doctorName: string | null;
  doctorSlug: string | null;
  prescription: string | null;
  prescribedAt: string | null;
  prescriptionBy: string | null;
  attachments: AttachmentMeta[];
  createdAt: string;
}

export function serializeRecord(
  record: {
    id: string;
    code: string;
    fullName: string;
    age: number;
    gender: string;
    phone?: string | null;
    insurance?: string | null;
    nationalId?: string | null;
    complaint: string;
    conversation: string;
    summary: string | null;
    keyFindings: string;
    redFlags: string;
    severity: string;
    aiOpinion: string | null;
    specialtySuggested: string | null;
    status: string;
    source: string;
    visitKind?: string | null;
    payStatus?: string | null;
    payAmount?: number | null;
    payVerifiedAt?: Date | null;
    payRejectNote?: string | null;
    prescription?: string | null;
    prescribedAt?: Date | null;
    prescriptionBy?: string | null;
    createdAt: Date;
    doctor?: { name: string; slug: string } | null;
    attachments?: {
      id: string;
      fileName: string;
      mimeType: string;
      size: number;
      kind: string;
      uploadedBy: string;
      createdAt: Date;
    }[];
  },
  includeConversation = true
): SerializedRecord {
  const parseArr = (s: string): string[] => {
    try {
      const v = JSON.parse(s);
      return Array.isArray(v) ? v.map(String) : [];
    } catch {
      return [];
    }
  };
  return {
    id: record.id,
    code: record.code,
    fullName: record.fullName,
    age: record.age,
    gender: record.gender,
    phone: record.phone ?? null,
    insurance: record.insurance ?? null,
    nationalId: record.nationalId ?? null,
    complaint: record.complaint,
    conversation: includeConversation ? parseConversation(record.conversation) : [],
    summary: record.summary,
    keyFindings: parseArr(record.keyFindings),
    redFlags: parseArr(record.redFlags),
    severity: record.severity,
    aiOpinion: record.aiOpinion,
    specialtySuggested: record.specialtySuggested,
    status: record.status,
    source: record.source,
    visitKind: record.visitKind === "online" ? "online" : "inperson",
    payStatus: record.payStatus ?? "unpaid",
    payAmount: record.payAmount ?? null,
    payVerifiedAt: record.payVerifiedAt ? record.payVerifiedAt.toISOString() : null,
    payRejectNote: record.payRejectNote ?? null,
    doctorName: record.doctor?.name ?? null,
    doctorSlug: record.doctor?.slug ?? null,
    prescription: record.prescription ?? null,
    prescribedAt: record.prescribedAt ? record.prescribedAt.toISOString() : null,
    prescriptionBy: record.prescriptionBy ?? null,
    attachments: (record.attachments ?? []).map((a) => ({
      id: a.id,
      fileName: a.fileName,
      mimeType: a.mimeType,
      size: a.size,
      kind: a.kind,
      uploadedBy: a.uploadedBy,
      createdAt: a.createdAt.toISOString(),
    })),
    createdAt: record.createdAt.toISOString(),
  };
}
