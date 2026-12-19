import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPatient } from "@/lib/auth";
import { serializeRecord } from "@/lib/patients";

/** Attach an existing record (by visit code) to the logged-in patient account. */
export async function POST(req: NextRequest) {
  try {
    const patient = await getSessionPatient();
    if (!patient) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const body = await req.json();
    const code = String(body.code ?? "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "کد ویزیت را وارد کنید" }, { status: 400 });
    }

    const record = await db.patientRecord.findUnique({ where: { code } });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }
    if (record.patientId && record.patientId !== patient.id) {
      return NextResponse.json({ error: "این پرونده به حساب دیگری متصل است" }, { status: 403 });
    }

    const updated = await db.patientRecord.update({
      where: { id: record.id },
      data: { patientId: patient.id },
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
    });

    return NextResponse.json({ record: serializeRecord(updated) });
  } catch (error) {
    console.error("POST /api/patient/link error:", error);
    return NextResponse.json({ error: "خطا در اتصال پرونده" }, { status: 500 });
  }
}
