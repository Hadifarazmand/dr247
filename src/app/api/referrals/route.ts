import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor, getSessionPatient, isAdmin } from "@/lib/auth";
import { serializeReferral, canDoctorAccessRecord, REFERRAL_TYPES, REFERRAL_PRIORITIES } from "@/lib/referral";
import {
  appendStatusHistory,
  issueReferralPdf,
  patientInfoFromRecord,
  doctorInfoFromDoctor,
  validateForIssue,
} from "@/lib/referral-server";

/**
 * GET /api/referrals
 * - پزشک واردشده: ?recordId= سوابق معرفی‌نامه یک پرونده؛ بدون فیلتر: همه معرفی‌نامه‌های صادرشده توسط خودش
 * - بیمار واردشده: همه معرفی‌نامه‌های حساب خودش
 */
export async function GET(req: NextRequest) {
  try {
    const doctor = await getSessionDoctor();
    const patient = doctor ? null : await getSessionPatient();
    if (!doctor && !patient && !(await isAdmin())) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    if (doctor) {
      const recordId = req.nextUrl.searchParams.get("recordId");
      if (recordId) {
        const record = await db.patientRecord.findUnique({ where: { id: recordId } });
        if (!record) return NextResponse.json({ error: "پرونده پیدا نشد" }, { status: 404 });
        if (!canDoctorAccessRecord(record, doctor)) {
          return NextResponse.json({ error: "دسترسی به این پرونده ندارید" }, { status: 403 });
        }
      }
      const referrals = await db.referral.findMany({
        where: {
          recordId: recordId ?? undefined,
          OR: [{ doctorId: doctor.id }, ...(recordId ? [{ recordId }] : [])],
        },
        include: { record: { select: { code: true } } },
        orderBy: { id: "desc" },
      });
      return NextResponse.json({ referrals: referrals.map(serializeReferral) });
    }

    /* بیمار — فقط معرفی‌نامه‌های حساب خودش */
    const referrals = await db.referral.findMany({
      where: { patientId: patient!.id },
      include: {
        record: { select: { code: true } },
        doctor: { select: { name: true, specialty: true } },
      },
      orderBy: { id: "desc" },
    });
    return NextResponse.json({
      referrals: referrals.map((r) => ({
        ...serializeReferral(r),
        doctorName: r.doctor?.name ?? "",
        doctorSpecialty: r.doctor?.specialty ?? "",
      })),
    });
  } catch (error) {
    console.error("GET /api/referrals error:", error);
    return NextResponse.json({ error: "خطا در دریافت معرفی‌نامه‌ها" }, { status: 500 });
  }
}

const VALID_TYPES = REFERRAL_TYPES.map((t) => t.key);
const VALID_PRIORITIES = REFERRAL_PRIORITIES.map((p) => p.key);

function str(v: unknown, max = 4000): string {
  return String(v ?? "").trim().slice(0, max);
}

/**
 * POST /api/referrals — فقط پزشک
 * body: { recordId, type, priority, destinationSpecialty?, destinationName?, history, medicalHistory,
 *         diagnosis, reason, neededSpecialty, actions, notes, issue: boolean,
 *         supersedesId?, revisionReason? (اصلاح به‌صورت نسخه جدید با حفظ سابقه) }
 */
export async function POST(req: NextRequest) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "فقط پزشک مجاز به صدور معرفی‌نامه است" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const recordId = str(body.recordId, 64);
    if (!recordId) return NextResponse.json({ error: "پرونده بیمار مشخص نیست" }, { status: 400 });

    const record = await db.patientRecord.findUnique({ where: { id: recordId } });
    if (!record) return NextResponse.json({ error: "پرونده پیدا نشد" }, { status: 404 });
    if (!canDoctorAccessRecord(record, doctor)) {
      return NextResponse.json({ error: "دسترسی به این پرونده ندارید" }, { status: 403 });
    }

    const type = str(body.type, 32);
    const priority = str(body.priority, 32) || "routine";
    if (!VALID_TYPES.includes(type as never)) {
      return NextResponse.json({ error: "نوع ارجاع را از فهرست انتخاب کنید" }, { status: 400 });
    }
    if (!VALID_PRIORITIES.includes(priority as never)) {
      return NextResponse.json({ error: "اولویت ارجاع را از فهرست انتخاب کنید" }, { status: 400 });
    }

    const issue = body.issue === true;
    const data = {
      type,
      priority,
      destinationSpecialty: str(body.destinationSpecialty, 200) || null,
      destinationName: str(body.destinationName, 200) || null,
      /* شرح‌حال و سوابق از پرونده واقعی بیمار به‌صورت خودکار پر می‌شوند؛
         پزشک می‌تواند ویرایش کند — اطلاعات خوداظهاری از تشخیص پزشک جدا است */
      history: str(body.history) || record.summary || record.complaint,
      medicalHistory: str(body.medicalHistory) || (JSON.parse(record.keyFindings || "[]") || []).join("؛ "),
      diagnosis: str(body.diagnosis),
      reason: str(body.reason),
      neededSpecialty: str(body.neededSpecialty, 200),
      actions: str(body.actions) || record.prescription || "",
      notes: str(body.notes),
    };

    if (issue) {
      const err = validateForIssue(data);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
    }

    const supersedesId = Number(body.supersedesId) > 0 ? Number(body.supersedesId) : null;
    const revisionReason = str(body.revisionReason, 500) || null;
    if (supersedesId) {
      const previous = await db.referral.findUnique({ where: { id: supersedesId } });
      if (!previous || previous.recordId !== recordId) {
        return NextResponse.json({ error: "نسخه قبلی معرفی‌نامه یافت نشد" }, { status: 400 });
      }
      if (issue && !revisionReason) {
        return NextResponse.json(
          { error: "برای صدور نسخه اصلاحی، ثبت علت اصلاح الزامی است" },
          { status: 400 }
        );
      }
    }

    const now = new Date();
    const referral = await db.referral.create({
      data: {
        recordId,
        patientId: record.patientId,
        doctorId: doctor.id,
        type: data.type,
        priority: data.priority,
        destinationSpecialty: data.destinationSpecialty,
        destinationName: data.destinationName,
        patientInfo: JSON.stringify(patientInfoFromRecord(record)),
        doctorInfo: JSON.stringify(doctorInfoFromDoctor(doctor)),
        history: data.history,
        medicalHistory: data.medicalHistory,
        diagnosis: data.diagnosis,
        reason: data.reason,
        neededSpecialty: data.neededSpecialty,
        actions: data.actions,
        notes: data.notes,
        status: issue ? "issued" : "draft",
        statusHistory: appendStatusHistory("[]", {
          status: issue ? "issued" : "draft",
          at: now.toISOString(),
          by: doctor.name,
          note: issue ? "صدور نهایی معرفی‌نامه توسط پزشک" : "ایجاد پیش‌نویس معرفی‌نامه",
        }),
        cancelReason: null,
        revisionReason,
        supersedesId,
        issuedAt: issue ? now : null,
      },
    });

    /* صدور نهایی: تولید PDF — خطا یعنی صدور نشده و رکورد معیوب نمی‌ماند */
    if (issue) {
      try {
        await issueReferralPdf(referral.id, req.nextUrl.origin);
      } catch (e) {
        /* رکورد ناقص حذف می‌شود تا معرفی‌نامه بدون PDF باقی نماند */
        await db.referral.delete({ where: { id: referral.id } }).catch(() => {});
        return NextResponse.json(
          { error: e instanceof Error ? e.message : "خطا در صدور معرفی‌نامه" },
          { status: 500 }
        );
      }
    }

    const fresh = await db.referral.findUnique({
      where: { id: referral.id },
      include: { record: { select: { code: true } } },
    });
    return NextResponse.json({ referral: serializeReferral(fresh!) });
  } catch (error) {
    console.error("POST /api/referrals error:", error);
    return NextResponse.json({ error: "خطا در ثبت معرفی‌نامه" }, { status: 500 });
  }
}
