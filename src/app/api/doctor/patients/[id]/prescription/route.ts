import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor } from "@/lib/auth";
import { serializeRecord } from "@/lib/patients";
import { notifyRecord } from "@/lib/notifications";

/** Doctor writes / updates the prescription (نسخه) for a patient record. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const { id } = await params;
    const record = await db.patientRecord.findUnique({ where: { id } });
    if (!record) {
      return NextResponse.json({ error: "پرونده پیدا نشد" }, { status: 404 });
    }

    const canAccess =
      record.doctorId === doctor.id ||
      (record.source === "clinic" && record.clinicCode === doctor.clinicCode);
    if (!canAccess) {
      return NextResponse.json({ error: "دسترسی به این پرونده ندارید" }, { status: 403 });
    }

    const body = await req.json();
    const text = String(body.text ?? "").trim();
    if (!text) {
      return NextResponse.json({ error: "متن نسخه خالی است" }, { status: 400 });
    }
    if (text.length > 5000) {
      return NextResponse.json({ error: "متن نسخه بیش از حد طولانی است" }, { status: 400 });
    }

    /* مورد ۷ — گیت شروع ویزیت برای ویزیت دوم به بعد:
       اگر پزشک بخواهد روی پرونده‌ای که قبلاً نسخه/ویزیت ثبت‌شده دارد
       بدون کلیک «شروع ویزیت» تغییری بنویسد، سرور نمی‌پذیرد؛ پزشک باید
       اول دکمه «شروع ویزیت» را بزند تا تغییرات به بیمار هم نمایش داده شود */
    const hadPriorVisit = Boolean(record.prescription?.trim()) || Boolean(record.prescribedAt);
    if (hadPriorVisit && record.status !== "in_visit") {
      return NextResponse.json(
        { error: "برای ثبت نسخه در این پرونده، اول باید «شروع ویزیت» را بزنید تا ویزیت آغاز شود", visitNotStarted: true },
        { status: 409 }
      );
    }

    const updated = await db.patientRecord.update({
      where: { id: record.id },
      data: {
        prescription: text,
        prescribedAt: new Date(),
        prescriptionBy: doctor.name,
      },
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

    /* اعلان زنگوله بیمار — نسخه جدید ثبت شد */
    const hadRx = Boolean(record.prescription);
    await notifyRecord(
      record.id,
      "prescription",
      hadRx ? "نسخه شما به‌روزرسانی شد" : "نسخه جدید برای شما ثبت شد",
      `${doctor.name} نسخه و توصیه‌های درمانی را در پرونده شما ثبت کرد؛ از حساب کاربری یا صفحه پیگیری ببینید.`
    );

    return NextResponse.json({ record: serializeRecord(updated) });
  } catch (error) {
    console.error("POST /api/doctor/patients/[id]/prescription error:", error);
    return NextResponse.json({ error: "خطا در ثبت نسخه" }, { status: 500 });
  }
}
