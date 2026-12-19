import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, setPatientSessionCookie } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { notifySiteEvent } from "@/lib/notify-all";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName ?? "").trim();
    const password = String(body.password ?? "");
    const phone = normalizePhone(String(body.phone ?? ""));

    if (!fullName || fullName.length < 3) {
      return NextResponse.json({ error: "نام و نام خانوادگی را کامل وارد کنید" }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json(
        { error: "شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹)" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "رمز عبور باید حداقل ۶ کاراکتر باشد" }, { status: 400 });
    }

    const exists = await db.patient.findUnique({ where: { phone } });
    if (exists) {
      return NextResponse.json(
        { error: "با این شماره قبلاً حساب ساخته شده است. وارد شوید." },
        { status: 409 }
      );
    }

    const patient = await db.patient.create({
      data: { fullName, phone, passwordHash: hashPassword(password) },
    });

    /* Link any previous anonymous records made with the same phone number */
    await db.patientRecord.updateMany({
      where: { phone, patientId: null },
      data: { patientId: patient.id },
    });

    /* مورد ۱۰: سفارش‌های دارو و نشست‌های ویزیت آنلاین قبلی هم با همین موبایل وصل می‌شوند */
    await db.medRequest.updateMany({
      where: { phone, patientId: null },
      data: { patientId: patient.id },
    });
    await db.medicineOrder.updateMany({
      where: { phone, patientId: null },
      data: { patientId: patient.id },
    });
    await db.onlineVisitSession.updateMany({
      where: { phone, patientId: null },
      data: { patientId: patient.id },
    });

    const token = await setPatientSessionCookie(patient.id);

    /* پل بله/تلگرام — ثبت‌نام جدید برای مدیر (fire-and-forget، هرگز روند اصلی را نمی‌شکند) */
    void notifySiteEvent({
      kind: "register",
      title: "ثبت‌نام کاربر جدید در سایت",
      lines: [`نام: ${fullName}`, `موبایل: ${phone}`],
    });

    return NextResponse.json({
      /* token: کانال دوم برای محیط‌هایی که کوکی در iframe رد می‌شود */
      token,
      patient: {
        id: patient.id,
        fullName: patient.fullName,
        phone: patient.phone,
        createdAt: patient.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("POST /api/patient/register error:", error);
    return NextResponse.json({ error: "خطا در ساخت حساب کاربری. دوباره تلاش کنید." }, { status: 500 });
  }
}
