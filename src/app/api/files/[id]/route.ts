import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor, getSessionPatient, isAdmin } from "@/lib/auth";
import { accessDeniedResponse } from "@/lib/file-access";

/** Serve an attachment (view inline or download) with access control. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const attachment = await db.attachment.findUnique({
      where: { id },
      include: {
        record: { select: { id: true, code: true, patientId: true, doctorId: true, source: true, clinicCode: true } },
      },
    });
    if (!attachment) {
      return NextResponse.json({ error: "فایل پیدا نشد" }, { status: 404 });
    }

    /* Access check:
       ۱) کد پیگیری ویزیت — بیمار بدون حساب از «پیگیری پرونده» مدارک خودش را باز می‌کند؛
          کد ویزیت کلید اختصاصی همان پرونده است (مثل کد رهگیری) و فقط صاحبش آن را دارد.
       ۲) پزشکِ پرونده یا هم‌درمانگاه — همان قاعدهٔ آپلود مدرک در پنل پزشک.
       ۳) بیمارِ صاحب حساب کاربری.
       ۴) مدیر سامانه. */
    let allowed = false;

    const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
    if (code && code === attachment.record.code) {
      allowed = true;
    }

    if (!allowed) {
      const doctor = await getSessionDoctor();
      if (doctor) {
        allowed =
          attachment.record.doctorId === doctor.id ||
          (attachment.record.source === "clinic" && attachment.record.clinicCode === doctor.clinicCode);
      }
    }

    if (!allowed) {
      const patient = await getSessionPatient();
      if (patient && attachment.record.patientId === patient.id) {
        allowed = true;
      }
    }

    if (!allowed && (await isAdmin())) {
      allowed = true;
    }

    if (!allowed) {
      return accessDeniedResponse(req, "دسترسی به این فایل ندارید");
    }

    const download = req.nextUrl.searchParams.get("download") === "1";
    const disposition = download ? "attachment" : "inline";
    const asciiName = attachment.fileName.replace(/[^\x20-\x7E]/g, "_");
    const bytes = new Uint8Array(attachment.data);

    return new NextResponse(bytes, {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Length": String(attachment.size),
        "Content-Disposition": `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("GET /api/files/[id] error:", error);
    return NextResponse.json({ error: "خطا در دریافت فایل" }, { status: 500 });
  }
}
