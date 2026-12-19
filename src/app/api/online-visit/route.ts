import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor, getSessionPatient } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { createPatientNotification, createDoctorNotification } from "@/lib/notifications";
import { PAY_STATUS, visitPaymentRequired } from "@/lib/visit-pay";
import { notifySiteEvent, notifyDoctorEvent } from "@/lib/notify-all";

/** کد یکتای نشست ویزیت آنلاین */
async function generateSessionCode(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const candidate = `OV-${suffix}`;
    const exists = await db.onlineVisitSession.findUnique({ where: { code: candidate } });
    if (!exists) return candidate;
  }
  return `OV-${Date.now().toString(36).toUpperCase()}`;
}

function serializeSession(s: {
  id: string;
  code: string;
  mode: string;
  phone: string;
  status: string;
  initiator?: string;
  note: string | null;
  createdAt: Date;
  startedAt: Date | null;
  endedAt: Date | null;
  record: { code: string; fullName: string; complaint: string } | null;
  doctor?: { name: string; specialty: string } | null;
}) {
  return {
    id: s.id,
    code: s.code,
    mode: s.mode,
    phone: s.phone,
    status: s.status,
    /* مورد ۱۶: چه کسی روم را ساخت — doctor | patient */
    initiator: s.initiator ?? "patient",
    note: s.note,
    createdAt: s.createdAt.toISOString(),
    startedAt: s.startedAt?.toISOString() ?? null,
    endedAt: s.endedAt?.toISOString() ?? null,
    record: s.record,
    doctor: s.doctor ?? null,
  };
}

/**
 * POST /api/online-visit
 *  - مورد ۱۶: با { initiator: "doctor" } پزشک از داخل پرونده بیمار روم صوتی/تصویری می‌سازد
 *    (بیمار اجازه ساخت روم ندارد — فقط پیوستن) — بیمار با نوتیفیکیشن مطلع می‌شود.
 *  - مسیر قدیمی بیمار (بدون initiator) حفظ شده تا سازگاری نسخه‌های قبل.
 * body: { code (کد ویزیت DRJ), mode: "audio"|"video", initiator?: "doctor", phone?, note? }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const visitCode = String(body.code ?? "").trim().toUpperCase();
    const mode = String(body.mode ?? "video") === "audio" ? "audio" : "video";

    if (!visitCode) {
      return NextResponse.json({ error: "کد ویزیت الزامی است" }, { status: 400 });
    }

    const record = await db.patientRecord.findUnique({ where: { code: visitCode } });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد ویزیت پیدا نشد" }, { status: 404 });
    }

    /* گیت پرداخت حق ویزیت — ساخت نشست آنلاین فقط بعد از تایید فیش واریزی */
    if (record.payStatus !== PAY_STATUS.verified && (await visitPaymentRequired())) {
      return NextResponse.json(
        { error: "پرداخت حق ویزیت این بیمار هنوز تایید نشده است؛ پس از تایید فیش توسط مدیریت، ویزیت آنلاین قابل شروع است." },
        { status: 403 }
      );
    }

    const isDoctorInitiated = String(body.initiator ?? "patient") === "doctor";

    /* یک نشست فعال برای هر پرونده کافی است */
    const active = await db.onlineVisitSession.findFirst({
      where: { recordId: record.id, status: { in: ["requested", "active"] } },
      include: { record: { select: { code: true, fullName: true, complaint: true } } },
    });
    if (active) {
      /* مورد ۱۶: روم از قبل باز است — برای پزشک همان را برمی‌گردانیم (بدون خطا) */
      if (isDoctorInitiated) {
        return NextResponse.json({ session: serializeSession(active) });
      }
      return NextResponse.json(
        { error: "برای این ویزیت یک نشست آنلاین در جریان وجود دارد", session: serializeSession({ ...active, record: null }) },
        { status: 409 }
      );
    }

    const code = await generateSessionCode();

    /* ---------- مسیر پزشک (مورد ۱۶) ---------- */
    if (isDoctorInitiated) {
      const doctor = await getSessionDoctor();
      if (!doctor) {
        return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
      }
      const session = await db.onlineVisitSession.create({
        data: {
          code,
          recordId: record.id,
          patientId: record.patientId ?? null,
          doctorId: doctor.id,
          mode,
          phone: record.phone ?? "",
          note: null,
          status: "requested",
          initiator: "doctor",
        },
        include: { record: { select: { code: true, fullName: true, complaint: true } } },
      });
      await createPatientNotification({
        patientId: session.patientId,
        recordId: record.id,
        kind: "call_invite",
        title: "پزشک تماس را آغاز کرد",
        body: `${doctor.name} یک اتاق ${mode === "audio" ? "تماس تلفنی" : "تماس تصویری"} ساخت؛ برای پیوستن، در صفحه پیگیری پرونده دکمه «پیوستن به تماس» را بزنید.`,
      });
      return NextResponse.json(
        { session: serializeSession({ ...session, record: session.record }) },
        { status: 201 }
      );
    }

    /* ---------- مسیر قدیمی بیمار ---------- */
    const phoneRaw = String(body.phone ?? "").trim();
    const note = String(body.note ?? "").trim() || null;

    /* مورد ۱۴ — ویزیت بدون شماره تماس انجام نمی‌شود */
    const phone = normalizePhone(phoneRaw);
    if (!phone) {
      return NextResponse.json(
        { error: "شماره موبایل ۱۱ رقمی معتبر (۰۹…) برای ویزیت آنلاین الزامی است" },
        { status: 400 }
      );
    }

    const sessionPatient = await getSessionPatient();

    const session = await db.onlineVisitSession.create({
      data: {
        code,
        recordId: record.id,
        patientId: sessionPatient?.id ?? record.patientId ?? null,
        doctorId: record.doctorId,
        mode,
        phone,
        note: note?.slice(0, 300) ?? null,
        status: "requested",
        initiator: "patient",
      },
      include: { record: { select: { code: true, fullName: true, complaint: true } } },
    });

    await createPatientNotification({
      patientId: session.patientId,
      recordId: record.id,
      kind: "visit_requested",
      title: "درخواست ویزیت آنلاین ثبت شد",
      body: `نشست ${mode === "audio" ? "تلفنی" : "تصویری"} با کد ${code} ساخته شد؛ تا پزشک به نشست بپیوندد در همین صفحه منتظر بمانید.`,
    });

    /* اعلان لحظه‌ای پنل پزشک — بیمار درخواست تماس آنلاین ثبت کرد */
    await createDoctorNotification({
      doctorId: record.doctorId,
      kind: "visit_requested",
      title: "درخواست تماس آنلاین جدید",
      body: `${session.record?.fullName ?? "بیمار"} یک نشست ${mode === "audio" ? "تلفنی" : "تصویری"} درخواست داد • کد نشست ${code}`,
    });

    /* پل بله/تلگرام — درخواست ویزیت آنلاین برای مدیر */
    void notifySiteEvent({
      kind: "visit",
      title: mode === "audio" ? "درخواست تماس تلفنی آنلاین" : "درخواست ویزیت تصویری آنلاین",
      lines: [
        `نام: ${session.record?.fullName ?? "بیمار"}`,
        `کد پرونده: ${session.record?.code ?? "—"}`,
        `کد نشست: ${code}`,
      ],
    });

    /* پل بله/تلگرام شخصی پزشک — مورد ۱ کاربر: پیام جداگانه در ربات خودِ پزشک */
    if (record.doctorId) {
      const doctorId = record.doctorId;
      void (async () => {
        try {
          const doc = await db.doctor.findUnique({ where: { id: doctorId }, select: { name: true } });
          await notifyDoctorEvent(doctorId, {
            kind: "visit",
            doctorName: doc?.name ?? "",
            title: mode === "audio" ? "درخواست تماس تلفنی آنلاین" : "درخواست ویزیت تصویری آنلاین",
            lines: [
              `نام بیمار: ${session.record?.fullName ?? "بیمار"}`,
              `کد پرونده: ${session.record?.code ?? "—"}`,
              `کد نشست: ${code}`,
            ],
          });
        } catch {
          /* اعلان پزشک هرگز روند اصلی را نمی‌شکند */
        }
      })();
    }

    return NextResponse.json(
      { session: serializeSession({ ...session, record: session.record }) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/online-visit error:", error);
    return NextResponse.json({ error: "خطا در ثبت درخواست ویزیت آنلاین" }, { status: 500 });
  }
}

/**
 * GET /api/online-visit
 *  - ?record=DRJ-CODE : آخرین نشست این پرونده برای صفحه پیگیری بیمار (مورد ۱۶)
 *  - ?code=OV-XXXX : وضعیت لحظه‌ای یک نشست مشخص
 *  - بدون پارامتر: فهرست نشست‌های پزشک (درخواست‌های باز + امروز)
 */
export async function GET(req: NextRequest) {
  try {
    const recordCode = req.nextUrl.searchParams.get("record")?.trim().toUpperCase();
    const code = req.nextUrl.searchParams.get("code")?.trim().toUpperCase();

    if (recordCode) {
      /* مورد ۱۶: بیمار در صفحه پیگیری وضعیت رومی که پزشک ساخته را می‌بیند */
      const record = await db.patientRecord.findUnique({ where: { code: recordCode } });
      if (!record) {
        return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
      }
      const session = await db.onlineVisitSession.findFirst({
        where: { recordId: record.id },
        orderBy: { createdAt: "desc" },
        include: {
          record: { select: { code: true, fullName: true, complaint: true } },
          doctor: { select: { name: true, specialty: true } },
        },
      });
      return NextResponse.json({ session: session ? serializeSession(session) : null });
    }

    if (code) {
      const session = await db.onlineVisitSession.findUnique({
        where: { code },
        include: {
          record: { select: { code: true, fullName: true, complaint: true } },
          doctor: { select: { name: true, specialty: true } },
        },
      });
      if (!session) {
        return NextResponse.json({ error: "نشستی با این کد پیدا نشد" }, { status: 404 });
      }
      return NextResponse.json({ session: serializeSession(session) });
    }

    /* فهرست پزشک */
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }
    const sessions = await db.onlineVisitSession.findMany({
      where: {
        OR: [{ doctorId: doctor.id }, { doctorId: null }],
        status: { in: ["requested", "active"] },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        record: { select: { code: true, fullName: true, complaint: true } },
        doctor: { select: { name: true, specialty: true } },
      },
    });
    return NextResponse.json({
      sessions: sessions
        .filter((s) => s.doctorId === doctor.id || s.doctorId === null)
        .map((s) => serializeSession(s)),
    });
  } catch (error) {
    console.error("GET /api/online-visit error:", error);
    return NextResponse.json({ error: "خطا در دریافت نشست‌ها" }, { status: 500 });
  }
}

/**
 * PATCH /api/online-visit — اقدام پزشک یا بیمار روی نشست
 * body: { id, action: "accept" | "end" }
 * accept → فقط پزشک؛ end → پزشک یا خودِ بیمار (قطع تماس از هر دو طرف باید نشست را ببندد)
 */
export async function PATCH(req: NextRequest) {
  try {
    const doctor = await getSessionDoctor();
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const action = String(body.action ?? "").trim();
    if (!id || !["accept", "end"].includes(action)) {
      return NextResponse.json({ error: "پارامتر نامعتبر است" }, { status: 400 });
    }

    const session = await db.onlineVisitSession.findUnique({ where: { id } });
    if (!session) {
      return NextResponse.json({ error: "نشست پیدا نشد" }, { status: 404 });
    }

    /* گیت پرداخت حق ویزیت — پذیرش نشست (شروع ویزیت) فقط بعد از تایید فیش */
    const doc = doctor; /* accept فقط برای پزشک مجاز است — پایین‌تر بررسی می‌شود */
    if (action === "accept") {
      if (!doc) {
        return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
      }
      const rec = await db.patientRecord.findUnique({
        where: { id: session.recordId },
        select: { payStatus: true },
      });
      if (rec && rec.payStatus !== PAY_STATUS.verified && (await visitPaymentRequired())) {
        return NextResponse.json(
          { error: "پرداخت حق ویزیت این بیمار هنوز تایید نشده است؛ پس از تایید فیش توسط مدیریت، ویزیت قابل شروع است." },
          { status: 403 }
        );
      }
    }

    if (action === "accept") {
      const updated = await db.onlineVisitSession.update({
        where: { id },
        data: { status: "active", startedAt: new Date(), doctorId: doc!.id },
        include: {
          record: { select: { code: true, fullName: true, complaint: true } },
          doctor: { select: { name: true, specialty: true } },
        },
      });
      await createPatientNotification({
        patientId: updated.patientId,
        recordId: updated.recordId,
        kind: "record_open",
        title: "پزشک به نشست ویزیت آنلاین پیوست",
        body: `${doc!.name} هم‌اکنون در نشست ${updated.code} است؛ میکروفون/دوربین خود را فعال کنید.`,
      });
      return NextResponse.json({ session: serializeSession(updated) });
    }

    /* end — پزشک، یا خودِ بیمارِ همین نشست (مورد ۶ کاربر: هر دو طرف بتوانند قطع کنند) */
    if (!doctor) {
      const patient = await getSessionPatient();
      const allowed = Boolean(patient && (session.patientId === patient.id || session.patientId === null));
      if (!allowed) {
        return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
      }
    }
    const updated = await db.onlineVisitSession.update({
      where: { id },
      data: { status: "ended", endedAt: new Date() },
      include: {
        record: { select: { code: true, fullName: true, complaint: true } },
        doctor: { select: { name: true, specialty: true } },
      },
    });
    await createPatientNotification({
      patientId: updated.patientId,
      recordId: updated.recordId,
      kind: "visit_done",
      title: "ویزیت آنلاین به پایان رسید",
      body: "اگر نسخه‌ای برای شما ثبت شود در حساب کاربری و صفحه پیگیری نمایش داده می‌شود.",
    });
    return NextResponse.json({ session: serializeSession(updated) });
  } catch (error) {
    console.error("PATCH /api/online-visit error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی نشست" }, { status: 500 });
  }
}
