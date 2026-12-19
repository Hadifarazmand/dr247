import { NextRequest, NextResponse } from "next/server";
import { getSessionDoctor } from "@/lib/auth";
import { db } from "@/lib/db";

const MAX_FILE_SIZE = 8 * 1024 * 1024; // ۸ مگابایت — هماهنگ با کلاینت
const MAX_FILES = 8;

const ACCEPTED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

/**
 * POST /api/doctor/patients/[id]/attachments
 * افزودن مدرک (آزمایش، عکس رادیولوژی، برگه مرجع و…) به پرونده بیمار توسط پزشکِ همان پرونده.
 * FormData: files (یک یا چند فایل)
 */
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

    /* مورد ۷ — گیت شروع ویزیت: پیوست مدرک توسط پزشک روی پرونده ویزیت دومِ شروع‌نشده مجاز نیست */
    const hadPriorVisit = Boolean(record.prescription?.trim()) || Boolean(record.prescribedAt);
    if (hadPriorVisit && record.status !== "in_visit") {
      return NextResponse.json(
        { error: "برای پیوست مدرک، اول باید «شروع ویزیت» را بزنید تا ویزیت آغاز شود", visitNotStarted: true },
        { status: 409 }
      );
    }

    const form = await req.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: "فایلی برای پیوست انتخاب نشده است" }, { status: 400 });
    }

    const existingCount = await db.attachment.count({ where: { recordId: record.id } });
    if (existingCount + files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `حداکثر ${MAX_FILES} مدرک برای هر پرونده مجاز است` },
        { status: 400 }
      );
    }

    let uploaded = 0;
    for (const file of files) {
      if (file.size === 0 || file.size > MAX_FILE_SIZE) continue;
      const mime = file.type || "application/octet-stream";
      if (!ACCEPTED_MIME.has(mime)) continue;
      const bytes = Buffer.from(await file.arrayBuffer());
      await db.attachment.create({
        data: {
          recordId: record.id,
          fileName: file.name.slice(0, 180) || "مدرک پزشک",
          mimeType: mime,
          size: bytes.length,
          data: bytes,
          kind: "lab",
          uploadedBy: "doctor",
        },
      });
      uploaded += 1;
    }

    if (uploaded === 0) {
      return NextResponse.json(
        { error: "هیچ فایلی ذخیره نشد؛ فرمت یا حجم فایل‌ها را بررسی کنید" },
        { status: 400 }
      );
    }

    const attachments = await db.attachment.findMany({
      where: { recordId: record.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fileName: true,
        mimeType: true,
        size: true,
        kind: true,
        uploadedBy: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ uploaded, attachments });
  } catch (error) {
    console.error("POST /api/doctor/patients/[id]/attachments error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری مدارک. دوباره تلاش کنید." }, { status: 500 });
  }
}
