import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPatient } from "@/lib/auth";
import { serializeRecord } from "@/lib/patients";
import { serializeMedRequest } from "@/lib/med-order";

/**
 * All records of the logged-in patient (full archive).
 * مورد ۱۰: پاسخ شامل «همه چیز» است — پرونده ویزیت حضوری/آنلاین،
 * سفارش‌های دارو (MR) و نشست‌های تماس آنلاین — تا داشبورد بیمار کامل باشد.
 */
export async function GET() {
  try {
    const patient = await getSessionPatient();
    if (!patient) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const records = await db.patientRecord.findMany({
      where: { patientId: patient.id },
      include: {
        doctor: { select: { name: true, slug: true } },
        attachments: {
          select: {
            id: true,
            fileName: true,
            mimeType: true,
            size: true,
            kind: true,
            uploadedBy: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    /* مورد ۱۰: سفارش‌های داروی مستقل (سفارش دارو بدون ویزیت) */
    const medRequests = await db.medRequest.findMany({
      where: { patientId: patient.id },
      orderBy: { createdAt: "desc" },
    });

    /* سفارش‌های داروخانه متصل به پرونده‌ها */
    const medicineOrders = await db.medicineOrder.findMany({
      where: { patientId: patient.id },
      include: { record: { select: { code: true, fullName: true } } },
      orderBy: { createdAt: "desc" },
    });

    /* نشست‌های تماس صوتی/تصویری آنلاین */
    const onlineSessions = await db.onlineVisitSession.findMany({
      where: { patientId: patient.id },
      include: {
        doctor: { select: { name: true, specialty: true } },
        record: { select: { code: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      records: records.map((r) => serializeRecord(r)),
      medRequests: medRequests.map(serializeMedRequest),
      medicineOrders: medicineOrders.map((o) => ({
        id: o.id,
        code: o.code,
        recordCode: o.record?.code ?? null,
        items: o.items,
        status: o.status,
        statusNote: o.statusNote,
        paymentStatus: o.paymentStatus,
        createdAt: o.createdAt.toISOString(),
      })),
      onlineSessions: onlineSessions.map((s) => ({
        id: s.id,
        code: s.code,
        mode: s.mode,
        status: s.status,
        phone: s.phone,
        recordCode: s.record?.code ?? null,
        doctorName: s.doctor?.name ?? null,
        createdAt: s.createdAt.toISOString(),
        endedAt: s.endedAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    console.error("GET /api/patient/records error:", error);
    return NextResponse.json({ error: "خطا در دریافت پرونده‌ها" }, { status: 500 });
  }
}
