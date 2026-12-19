import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setPatientSessionCookie, verifyPassword } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { rateLimit, requestIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
    /* مورد ۶ب — محدودسازی نرخ درخواست جلوی حملات brute-force */
    const rl = rateLimit(`login:patient:${requestIp(req)}`, 10, 60000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "درخواست‌های بیش از حد؛ کمی بعد دوباره تلاش کنید" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

  try {
    const body = await req.json();
    const password = String(body.password ?? "");
    const phone = normalizePhone(String(body.phone ?? ""));

    if (!phone || !password) {
      return NextResponse.json({ error: "شماره موبایل و رمز عبور را وارد کنید" }, { status: 400 });
    }

    const patient = await db.patient.findUnique({ where: { phone } });
    if (!patient || !verifyPassword(password, patient.passwordHash)) {
      return NextResponse.json({ error: "شماره موبایل یا رمز عبور اشتباه است" }, { status: 401 });
    }

    /* Link any previous anonymous records made with the same phone number */
    await db.patientRecord.updateMany({
      where: { phone, patientId: null },
      data: { patientId: patient.id },
    });

    /* ثبت آخرین ورود بیمار — بخش «کاربران سایت» پنل ادمین */
    await db.patient
      .update({ where: { id: patient.id }, data: { lastLoginAt: new Date() } })
      .catch(() => {});

    /* مورد ۱۰: همه چیزهای قبلی با همین موبایل به حساب وصل می‌شود —
       ویزیت حضوری/آنلاین، سفارش دارو و خرید داروخانه */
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
    console.error("POST /api/patient/login error:", error);
    return NextResponse.json({ error: "خطا در ورود. دوباره تلاش کنید." }, { status: 500 });
  }
}
