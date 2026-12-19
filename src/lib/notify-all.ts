import {
  notifySiteEvent as botsSiteEvent,
  notifyDoctorEvent as botsDoctorEvent,
  notifyPsychologistEvent as botsPsychologistEvent,
  type BotEventInput,
} from "@/lib/bots-notify";
import {
  notifyEmailEvent,
  notifyDoctorEmailEvent,
  notifyPsychologistEmailEvent,
  type EmailEventInput,
} from "@/lib/email-notify";

/* ============================================================
   هستهٔ یکپارچهٔ اطلاع‌رسانی دکتر۲۴۷ — بله + تلگرام + ایمیل
   (مورد ۱ و ۲ کاربر)
   مسیرهای API فقط این ماژول را صدا می‌زنند؛ هر رویداد هم به
   پیام‌رسان‌ها می‌رود و هم (اگر SMTP تنظیم شده باشد) به ایمیلِ
   مدیر و پزشک/مشاورِ مربوط. هر دو fire-and-forget هستند و
   هیچ‌وقت روند اصلی سایت را کند یا نمی‌شکنند.
   ============================================================ */

export type NotifyEventInput = BotEventInput & Partial<EmailEventInput>;

/** رویداد عمومی سایت → پیام به مدیر در بله/تلگرام + ایمیل مدیر */
export async function notifySiteEvent(input: NotifyEventInput): Promise<void> {
  await botsSiteEvent({
    kind: input.kind,
    title: input.title,
    lines: input.lines,
  });
  await notifyEmailEvent({
    kind: input.kind,
    title: input.title,
    lines: input.lines,
  });
}

/** رویداد شخصی پزشک → ربات خودش در بله/تلگرام + ایمیل خودش */
export async function notifyDoctorEvent(
  doctorId: string,
  input: NotifyEventInput & { doctorName?: string }
): Promise<void> {
  await botsDoctorEvent(doctorId, {
    kind: input.kind,
    title: input.title,
    lines: input.lines,
    doctorName: input.doctorName,
  });
  await notifyDoctorEmailEvent(doctorId, {
    kind: input.kind,
    title: input.title,
    lines: input.lines,
    doctorName: input.doctorName,
  });
}

/** رویداد شخصی مشاور/روانشناس → ربات خودش + ایمیل خودش */
export async function notifyPsychologistEvent(
  psychologistId: string,
  input: { title: string; lines?: string[]; psychologistName?: string }
): Promise<void> {
  await botsPsychologistEvent(psychologistId, input);
  await notifyPsychologistEmailEvent(psychologistId, {
    kind: "counseling",
    title: input.title,
    lines: input.lines,
    psychologistName: input.psychologistName,
  });
}
