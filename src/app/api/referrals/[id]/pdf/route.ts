import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor, getSessionPatient, isAdmin } from "@/lib/auth";
import { canDoctorAccessRecord } from "@/lib/referral";
import { accessDeniedResponse } from "@/lib/file-access";

/**
 * GET /api/referrals/[id]/pdf — دانلود فایل PDF رسمی معرفی‌نامه
 * دسترسی: پزشکِ صادرکننده یا دارای دسترسی پرونده، بیمارِ صاحب سند، یا مدیر.
 * فایل از قبل در لحظه صدور تولید و در دیتابیس ذخیره شده است (download=1 → ذخیره با نام رسمی).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر" }, { status: 400 });
    }

    const referral = await db.referral.findUnique({
      where: { id: numeric },
      include: { record: { select: { code: true } } },
    });
    if (!referral) {
      return NextResponse.json({ error: "معرفی‌نامه پیدا نشد" }, { status: 404 });
    }

    /* --- کنترل دسترسی --- */
    let allowed = false;
    let fileName = `معرفی‌نامه-REF-${String(referral.id).padStart(4, "0")}.pdf`;

    /* کد پیگیری ویزیت — بیمار بدون حساب، سند را از «پیگیری پرونده» باز می‌کند.
       کد ویزیت کلید اختصاصی پرونده است؛ فقط صاحب پرونده آن را دارد. */
    const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
    if (code && code === referral.record?.code) allowed = true;

    const doctor = await getSessionDoctor();
    if (doctor) {
      if (referral.doctorId === doctor.id) allowed = true;
      else {
        const record = await db.patientRecord.findUnique({ where: { id: referral.recordId } });
        if (record && canDoctorAccessRecord(record, doctor)) allowed = true;
      }
    }
    if (!allowed) {
      const patient = await getSessionPatient();
      if (patient && referral.patientId === patient.id) {
        allowed = true;
        fileName = `معرفی‌نامه-${String(referral.id).padStart(4, "0")}.pdf`;
      }
    }
    if (!allowed && (await isAdmin())) allowed = true;
    if (!allowed) {
      return accessDeniedResponse(req, "دسترسی به این سند ندارید");
    }

    if (!referral.pdfData || referral.status === "draft") {
      return NextResponse.json({ error: "برای پیش‌نویس، فایل PDF هنوز صادر نشده است" }, { status: 404 });
    }

    const download = req.nextUrl.searchParams.get("download") === "1";
    const bytes = Buffer.from(referral.pdfData);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(bytes.length),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/referrals/[id]/pdf error:", error);
    return NextResponse.json({ error: "خطا در دریافت فایل معرفی‌نامه" }, { status: 500 });
  }
}
