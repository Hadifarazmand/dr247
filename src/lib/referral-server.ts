/* ============================================================
   لایه سرور معرفی‌نامه — اسنپ‌شات پرونده، صدور PDF و سوابق وضعیت
   (فقط برای روت‌های API — از فرانت‌اند ایمپورت نشود)
   ============================================================ */
import { db } from "@/lib/db";
import { renderDocModel, jalaliStamp } from "@/lib/doc-pdf";
import { buildReferralDocModel } from "@/lib/referral-pdf";
import { serializeReferral, type ReferralPatientInfo, type ReferralDoctorInfo } from "@/lib/referral";

export interface StatusEntry {
  status: string;
  at: string;
  by: string;
  note: string;
}

/** افزودن یک رکورد به سوابق وضعیت (JSON) */
export function appendStatusHistory(raw: string, entry: StatusEntry): string {
  let list: StatusEntry[] = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) list = parsed as StatusEntry[];
  } catch {
    /* ignore */
  }
  list.push(entry);
  return JSON.stringify(list);
}

/** اسنپ‌شات مشخصات بیمار از پرونده واقعی (قابل ویرایش توسط پزشک در فرم) */
export function patientInfoFromRecord(record: {
  fullName: string;
  age: number;
  gender: string;
  nationalId?: string | null;
  insurance?: string | null;
  phone?: string | null;
}): ReferralPatientInfo {
  return {
    fullName: record.fullName,
    age: String(record.age),
    gender: record.gender,
    nationalId: record.nationalId ?? "",
    insurance: record.insurance ?? "",
    phone: record.phone ?? "",
  };
}

/** اسنپ‌شات مشخصات پزشک ارجاع‌دهنده */
export function doctorInfoFromDoctor(doctor: {
  name: string;
  specialty: string;
  clinicName?: string | null;
  clinicCode?: string | null;
}): ReferralDoctorInfo {
  return {
    name: doctor.name,
    specialty: doctor.specialty,
    clinic: doctor.clinicName || doctor.clinicCode || "",
  };
}

/**
 * تولید و ذخیره PDF رسمی معرفی‌نامه + ثبت وضعیت صادرشده با شماره یکتا.
 * شماره سند = id خودکار افزایشی (از ۱).
 * در صورت خطای PDF، تراکنش با خطا شکسته می‌شود تا معرفی‌نامه ناقص ثبت نشود.
 */
export async function issueReferralPdf(referralId: number, origin: string): Promise<void> {
  const referral = await db.referral.findUnique({
    where: { id: referralId },
    include: {
      record: { select: { code: true } },
      doctor: { select: { name: true, specialty: true, clinicName: true, clinicCode: true } },
    },
  });
  if (!referral) throw new Error("معرفی‌نامه یافت نشد");

  const serialized = serializeReferral(referral);
  const stampFa = jalaliStamp(new Date());
  const model = buildReferralDocModel(serialized, stampFa);
  model.qrUrl = `${origin}/?view=verify-doc&kind=referral&n=${referralId}`;

  let pdf: Buffer;
  try {
    pdf = await renderDocModel(model);
  } catch (err) {
    console.error("referral PDF render error:", err);
    throw new Error("خطا در تولید فایل PDF معرفی‌نامه؛ صدور انجام نشد");
  }

  const now = new Date();
  await db.referral.update({
    where: { id: referralId },
    data: {
      status: "issued",
      issuedAt: now,
      pdfName: `معرفی‌نامه-${referralDocNumberSafe(referralId)}.pdf`,
      pdfMime: "application/pdf",
      pdfSize: pdf.length,
      pdfData: new Uint8Array(pdf),
      statusHistory: appendStatusHistory(referral.statusHistory, {
        status: "issued",
        at: now.toISOString(),
        by: referral.doctor?.name ?? "پزشک",
        note: "صدور نهایی معرفی‌نامه توسط پزشک",
      }),
    },
  });
}

function referralDocNumberSafe(id: number): string {
  return `REF-${String(id).padStart(4, "0")}`;
}

/** بررسی نهایی محتوا پیش از صدور — بدون اینها سند صادر نمی‌شود */
export function validateForIssue(data: {
  type: string;
  diagnosis: string;
  reason: string;
  history: string;
}): string | null {
  if (!data.type) return "نوع ارجاع را انتخاب کنید";
  if (!data.diagnosis || data.diagnosis.trim().length < 5)
    return "تشخیص اولیه پزشک را کامل بنویسید (حداقل ۵ نویسه)";
  if (!data.reason || data.reason.trim().length < 5)
    return "علت و ضرورت ارجاع را کامل بنویسید (حداقل ۵ نویسه)";
  if (!data.history || data.history.trim().length < 5)
    return "شرح حال و علائم بیمار را کامل بنویسید (حداقل ۵ نویسه)";
  return null;
}
