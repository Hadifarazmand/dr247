import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionDoctor } from "@/lib/auth";
import { doctorIsOnShiftNow } from "@/lib/clinics";
import { createPatientNotification } from "@/lib/notifications";
import { PAY_STATUS, visitPaymentRequired } from "@/lib/visit-pay";

/**
 * POST /api/doctor/visits/auto-start
 * مورد ۱ خواسته کاربر: به‌محض ورود پزشک به داشبورد، ویزیتِ پرونده‌های «در انتظار»
 * خودکار آغاز می‌شود؛ نیازی به کلیک دستی «شروع ویزیت» نیست و بیمار همان لحظه
 * با اعلان «پرونده شما باز شد» مطلع می‌شود.
 * گیت پرداخت: فقط پرونده‌هایی که پرداخت‌شان تایید شده خودکار شروع می‌شوند؛
 * بقیه در انتظار تایید فیش توسط مدیریت می‌مانند.
 * خروجی: تعداد پرونده‌هایی که همین لحظه به «در حال ویزیت» رفتند.
 */
export async function POST() {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    /* مورد ۱۶: پزشک فقط داخل بازهٔ شیفت تعریف‌شدهٔ خودش فعال است */
    const onShift = await doctorIsOnShiftNow(doctor);

    /* گیت پرداخت حق ویزیت — شروع خودکار فقط برای پرداختِ تاییدشده */
    const payFilter = (await visitPaymentRequired()) ? { payStatus: PAY_STATUS.verified } : {};

    /* پرونده‌های در انتظارِ این پزشک + بیماران درمانگاهِ در شیفت */
    const waiting = await db.patientRecord.findMany({
      where: {
        status: "waiting",
        ...payFilter,
        OR: [
          { doctorId: doctor.id },
          ...(onShift ? [{ clinicCode: doctor.clinicCode }] : []),
        ],
      },
      select: { id: true, patientId: true },
      take: 200,
    });

    if (waiting.length === 0) {
      return NextResponse.json({ started: 0 });
    }

    const ids = waiting.map((w) => w.id);
    await db.patientRecord.updateMany({
      where: { id: { in: ids } },
      data: { status: "in_visit" },
    });

    /* اعلان زنده برای هر بیمار دارای حساب کاربری */
    await Promise.all(
      waiting.map((w) =>
        createPatientNotification({
          patientId: w.patientId,
          recordId: w.id,
          kind: "record_open",
          title: "پرونده شما توسط پزشک باز شد",
          body: `${doctor.name} ویزیت شما را شروع کرده است؛ از صفحه پیگیری یا حساب کاربری، روند ویزیت را دنبال کنید.`,
        })
      )
    );

    return NextResponse.json({ started: ids.length });
  } catch (error) {
    console.error("POST /api/doctor/visits/auto-start error:", error);
    return NextResponse.json({ error: "خطا در شروع خودکار ویزیت" }, { status: 500 });
  }
}
