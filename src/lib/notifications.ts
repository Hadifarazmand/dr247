import { db } from "@/lib/db";
// ثابت‌های نمایشی به src/lib/notification-meta.ts منتقل شدند (باندل امن مرورگر)

/** انواع رخداد اعلان بیمار */
export type NotificationKind =
  | "record_open"
  | "prescription"
  | "visit_done"
  | "order_placed"
  | "order_reviewing"
  | "order_packing"
  | "order_delivering"
  | "order_delivered"
  | "order_cancelled"
  | "order_paid"
  | "visit_requested"
  /* مورد ۱۶: پزشک از داخل پرونده روم تماس ساخت */
  | "call_invite"
  /* پرداخت حق ویزیت — ثبت/تایید/رد فیش واریزی */
  | "payment_submitted"
  | "payment_verified"
  | "payment_rejected"
  | "info";

interface NotifyInput {
  patientId?: string | null;
  recordId?: string | null;
  kind: NotificationKind;
  title: string;
  body?: string;
}

/**
 * ساخت اعلان برای بیمار — اگر بیمار حساب کاربری نداشته باشد (patientId خالی)
 * بی‌صدا رد می‌شود تا هیچ خطایی روند اصلی را نشکند.
 */
export async function createPatientNotification(input: NotifyInput): Promise<void> {
  try {
    if (!input.patientId) return;
    await db.notification.create({
      data: {
        patientId: input.patientId,
        recordId: input.recordId ?? null,
        kind: input.kind,
        title: input.title.slice(0, 160),
        body: (input.body ?? "").slice(0, 400),
      },
    });
  } catch (error) {
    /* اعلان هرگز نباید روند اصلی (ویزیت/نسخه/سفارش) را قطع کند */
    console.error("createPatientNotification error:", error);
  }
}

/** اعلان بر اساس پرونده — patientId خودش از پرونده خوانده می‌شود */
export async function notifyRecord(
  recordId: string,
  kind: NotificationKind,
  title: string,
  body?: string
): Promise<void> {
  try {
    const record = await db.patientRecord.findUnique({
      where: { id: recordId },
      select: { patientId: true },
    });
    await createPatientNotification({
      patientId: record?.patientId ?? null,
      recordId,
      kind,
      title,
      body,
    });
  } catch (error) {
    console.error("notifyRecord error:", error);
  }
}

/* ============================================================
   اعلان‌های لحظه‌ای پنل پزشک — زنگوله داشبورد پزشک
   هر رخدادِ مربوط به خودِ پزشک (درخواست تماس، پذیرش جدیدِ این پزشک،
   تایید پرداخت حق ویزیت) یک ردیف DoctorNotification می‌سازد؛
   پنل پزشک با long-poll همان لحظه با زنگ کوچک خبر می‌شود.
   ============================================================ */

export type DoctorNotificationKind =
  | "visit_requested"
  | "record_assigned"
  | "payment_verified"
  | "call_invite"
  | "info";

/** ساخت اعلان برای پزشک — خطای اعلان هرگز روند اصلی را نمی‌شکند */
export async function createDoctorNotification(input: {
  doctorId?: string | null;
  kind: DoctorNotificationKind;
  title: string;
  body?: string;
}): Promise<void> {
  try {
    if (!input.doctorId) return;
    await db.doctorNotification.create({
      data: {
        doctorId: input.doctorId,
        kind: input.kind,
        title: input.title.slice(0, 160),
        body: (input.body ?? "").slice(0, 400),
      },
    });
  } catch (error) {
    console.error("createDoctorNotification error:", error);
  }
}
