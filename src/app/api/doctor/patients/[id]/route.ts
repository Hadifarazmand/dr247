import { NextRequest, NextResponse } from "next/server";
import { getSessionDoctor } from "@/lib/auth";
import { db } from "@/lib/db";
import { serializeRecord } from "@/lib/patients";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const { id } = await params;
    const record = await db.patientRecord.findUnique({
      where: { id },
      include: {
        doctor: true,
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
    });

    if (!record) {
      return NextResponse.json({ error: "پرونده پیدا نشد" }, { status: 404 });
    }

    /* Access check: assigned doctor OR same clinic on shift */
    const canAccess =
      record.doctorId === doctor.id ||
      (record.source === "clinic" && record.clinicCode === doctor.clinicCode);
    if (!canAccess) {
      return NextResponse.json({ error: "دسترسی به این پرونده ندارید" }, { status: 403 });
    }

    return NextResponse.json({ record: { ...serializeRecord(record), phone: record.phone } });
  } catch (error) {
    console.error("GET /api/doctor/patients/[id] error:", error);
    return NextResponse.json({ error: "خطا در دریافت پرونده" }, { status: 500 });
  }
}
