import { NextRequest, NextResponse } from "next/server";
import { getSessionDoctor } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyRecord } from "@/lib/notifications";
import { PAY_STATUS, visitPaymentRequired } from "@/lib/visit-pay";

const VALID_STATUS = ["waiting", "in_visit", "done"];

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
    const body = await req.json();
    const status = String(body.status ?? "");

    if (!VALID_STATUS.includes(status)) {
      return NextResponse.json({ error: "وضعیت نامعتبر است" }, { status: 400 });
    }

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

    /* گیت پرداخت حق ویزیت — شروع ویزیت فقط بعد از تایید فیش واریزی توسط مدیریت */
    if (status === "in_visit" && record.payStatus !== PAY_STATUS.verified && (await visitPaymentRequired())) {
      return NextResponse.json(
        { error: "پرداخت حق ویزیت این بیمار هنوز تایید نشده است؛ پس از تایید فیش در بخش «تایید پرداخت‌ها» مدیریت، ویزیت قابل شروع است." },
        { status: 403 }
      );
    }

    await db.patientRecord.update({ where: { id }, data: { status } });

    /* اعلان زنگوله بیمار — مورد ۱۷: با هر رخداد جدید بیمار مطلع می‌شود */
    if (status === "in_visit") {
      await notifyRecord(id, "record_open", "پرونده شما توسط پزشک باز شد", `${doctor.name} ویزیت شما را شروع کرده است.`);
    } else if (status === "done") {
      await notifyRecord(id, "visit_done", "ویزیت شما کامل شد", "اگر نسخه‌ای ثبت شود در حساب کاربری و صفحه پیگیری نمایش داده می‌شود.");
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/doctor/patients/[id]/status error:", error);
    return NextResponse.json({ error: "خطا در تغییر وضعیت" }, { status: 500 });
  }
}
