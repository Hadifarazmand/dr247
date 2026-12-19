import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor, getSessionPatient, isAdmin } from "@/lib/auth";
import { serializeReferral, canDoctorAccessRecord, REFERRAL_TYPES, REFERRAL_PRIORITIES } from "@/lib/referral";
import { appendStatusHistory, issueReferralPdf, validateForIssue } from "@/lib/referral-server";

const VALID_TYPES = REFERRAL_TYPES.map((t) => t.key);
const VALID_PRIORITIES = REFERRAL_PRIORITIES.map((p) => p.key);

function str(v: unknown, max = 4000): string {
  return String(v ?? "").trim().slice(0, max);
}

/** دسترسی: پزشکِ صادرکننده یا دارای دسترسی پرونده، بیمارِ صاحب سند، یا مدیر */
async function loadWithAccess(id: number) {
  const referral = await db.referral.findUnique({
    where: { id },
    include: { record: { select: { code: true } } },
  });
  if (!referral) return { error: "معرفی‌نامه پیدا نشد" as const, status: 404 as const };

  const doctor = await getSessionDoctor();
  if (doctor) {
    if (referral.doctorId === doctor.id) return { referral };
    const record = await db.patientRecord.findUnique({ where: { id: referral.recordId } });
    if (record && canDoctorAccessRecord(record, doctor)) return { referral };
    return { error: "دسترسی به این معرفی‌نامه ندارید" as const, status: 403 as const };
  }

  const patient = await getSessionPatient();
  if (patient && referral.patientId === patient.id) return { referral };

  if (await isAdmin()) return { referral };

  return { error: "وارد نشده‌اید" as const, status: 401 as const };
}

/**
 * GET /api/referrals/[id]
 * - پزشک: مشاهده کامل (پیش‌نویس/صادرشده/…)
 * - بیمار صاحب سند: مشاهده؛ اگر وضعیت «صادرشده» بود → «مشاهده‌شده» ثبت می‌شود
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر" }, { status: 400 });
    }

    const res = await loadWithAccess(numeric);
    if ("error" in res) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }

    let referral = res.referral;

    /* ثبت مشاهده توسط بیمار — فقط یک‌بار از صادرشده به مشاهده‌شده */
    const patient = await getSessionPatient();
    if (patient && referral.patientId === patient.id && referral.status === "issued") {
      const now = new Date();
      referral = await db.referral.update({
        where: { id: referral.id },
        data: {
          status: "viewed",
          viewedAt: now,
          statusHistory: appendStatusHistory(referral.statusHistory, {
            status: "viewed",
            at: now.toISOString(),
            by: "بیمار",
            note: "بیمار معرفی‌نامه را در پنل خود مشاهده کرد",
          }),
        },
        include: { record: { select: { code: true } } },
      });
    }

    return NextResponse.json({ referral: serializeReferral(referral) });
  } catch (error) {
    console.error("GET /api/referrals/[id] error:", error);
    return NextResponse.json({ error: "خطا در دریافت معرفی‌نامه" }, { status: 500 });
  }
}

/**
 * PATCH /api/referrals/[id] — فقط پزشک
 * action=update  : ویرایش پیش‌نویس (فقط پیش‌نویس)
 * action=issue   : صدور نهایی پیش‌نویس (تولید PDF + شماره یکتا)
 * action=cancel  : لغو معرفی‌نامه با ثبت علت (پیش‌نویس/صادرشده/مشاهده‌شده)
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "فقط پزشک مجاز به تغییر معرفی‌نامه است" }, { status: 401 });
    }

    const { id } = await params;
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر" }, { status: 400 });
    }

    const referral = await db.referral.findUnique({ where: { id: numeric } });
    if (!referral) return NextResponse.json({ error: "معرفی‌نامه پیدا نشد" }, { status: 404 });

    const record = await db.patientRecord.findUnique({ where: { id: referral.recordId } });
    if (!record || (!canDoctorAccessRecord(record, doctor) && referral.doctorId !== doctor.id)) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = str(body.action, 16);

    if (action === "update" || action === "issue") {
      if (referral.status !== "draft") {
        return NextResponse.json(
          { error: "پس از صدور نهایی، محتوای معرفی‌نامه قابل ویرایش مستقیم نیست؛ نسخه اصلاحی صادر کنید" },
          { status: 400 }
        );
      }
      const data = {
        type: str(body.type, 32) || referral.type,
        priority: str(body.priority, 32) || referral.priority,
        destinationSpecialty: body.destinationSpecialty !== undefined ? str(body.destinationSpecialty, 200) || null : referral.destinationSpecialty,
        destinationName: body.destinationName !== undefined ? str(body.destinationName, 200) || null : referral.destinationName,
        history: str(body.history) || referral.history,
        medicalHistory: str(body.medicalHistory) || referral.medicalHistory,
        diagnosis: str(body.diagnosis) || referral.diagnosis,
        reason: str(body.reason) || referral.reason,
        neededSpecialty: body.neededSpecialty !== undefined ? str(body.neededSpecialty, 200) : referral.neededSpecialty,
        actions: str(body.actions) || referral.actions,
        notes: body.notes !== undefined ? str(body.notes) : referral.notes,
      };
      if (!VALID_TYPES.includes(data.type as never)) {
        return NextResponse.json({ error: "نوع ارجاع نامعتبر است" }, { status: 400 });
      }
      if (!VALID_PRIORITIES.includes(data.priority as never)) {
        return NextResponse.json({ error: "اولویت ارجاع نامعتبر است" }, { status: 400 });
      }

      const issue = action === "issue";
      if (issue) {
        const err = validateForIssue(data);
        if (err) return NextResponse.json({ error: err }, { status: 400 });
        await db.referral.update({
          where: { id: referral.id },
          data: { ...data, statusHistory: appendStatusHistory(referral.statusHistory, {
            status: "issued",
            at: new Date().toISOString(),
            by: doctor.name,
            note: "صدور نهایی معرفی‌نامه توسط پزشک",
          }) },
        });
        try {
          await issueReferralPdf(referral.id, req.nextUrl.origin);
        } catch (e) {
          /* برگرداندن به پیش‌نویس — معرفی‌نامه ناقص باقی نمی‌ماند */
          await db.referral.update({ where: { id: referral.id }, data: { status: "draft" } }).catch(() => {});
          return NextResponse.json(
            { error: e instanceof Error ? e.message : "خطا در صدور معرفی‌نامه" },
            { status: 500 }
          );
        }
      } else {
        await db.referral.update({ where: { id: referral.id }, data });
      }

      const fresh = await db.referral.findUnique({
        where: { id: referral.id },
        include: { record: { select: { code: true } } },
      });
      return NextResponse.json({ referral: serializeReferral(fresh!) });
    }

    if (action === "cancel") {
      if (referral.status === "cancelled") {
        return NextResponse.json({ error: "این معرفی‌نامه قبلاً لغو شده است" }, { status: 400 });
      }
      const cancelReason = str(body.cancelReason, 500);
      if (!cancelReason) {
        return NextResponse.json({ error: "ثبت علت لغو الزامی است" }, { status: 400 });
      }
      const now = new Date();
      await db.referral.update({
        where: { id: referral.id },
        data: {
          status: "cancelled",
          cancelledAt: now,
          cancelReason,
          statusHistory: appendStatusHistory(referral.statusHistory, {
            status: "cancelled",
            at: now.toISOString(),
            by: doctor.name,
            note: `لغو معرفی‌نامه — علت: ${cancelReason}`,
          }),
        },
      });
      const fresh = await db.referral.findUnique({
        where: { id: referral.id },
        include: { record: { select: { code: true } } },
      });
      return NextResponse.json({ referral: serializeReferral(fresh!) });
    }

    return NextResponse.json({ error: "عملیات نامعتبر" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/referrals/[id] error:", error);
    return NextResponse.json({ error: "خطا در تغییر معرفی‌نامه" }, { status: 500 });
  }
}
