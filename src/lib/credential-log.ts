/* ============================================================
   رصد تغییر اطلاعات ورود پنل‌ها (خواست صاحب سایت):
   هر تغییر یوزر/پسوردِ پزشک، روانشناس، حسابدار و مدیر اینجا ثبت
   می‌شود تا ادمین با کلیک روی نام شخص، تاریخچهٔ کامل تغییرات را
   ببیند و یوزر/رمز جدید نمایش داده شود — هر چند بار که اتفاق بیفتد.
   فقط سمت سرور ایمپورت شود.
   ============================================================ */
import { db } from "@/lib/db";
import { requestIp } from "@/lib/rate-limit";
import type { NextRequest } from "next/server";

const MAX_EVENTS = 500;

export interface CredentialEventInput {
  who: "admin" | "accountant" | "doctor" | "psychologist";
  refId: string;
  personName: string;
  oldUsername?: string | null;
  newUsername?: string | null;
  passwordChanged?: boolean;
  newPassword?: string | null;
  by?: "self" | "admin";
  ip?: string | null;
}

export async function logCredentialEvent(input: CredentialEventInput): Promise<void> {
  try {
    const usernameChanged =
      Boolean(input.oldUsername) && Boolean(input.newUsername) && input.oldUsername !== input.newUsername;
    /* اگر واقعاً چیزی عوض نشده باشد رکورد بی‌معنا ثبت نمی‌کنیم */
    if (!usernameChanged && !input.passwordChanged) return;

    await db.credentialEvent.create({
      data: {
        who: input.who,
        refId: input.refId,
        personName: input.personName.slice(0, 120),
        oldUsername: input.oldUsername ?? null,
        newUsername: input.newUsername ?? null,
        passwordChanged: Boolean(input.passwordChanged),
        newPassword: input.newPassword ?? null,
        by: input.by ?? "self",
        ip: input.ip ?? null,
      },
    });

    /* سقف نگهداری — قدیمی‌ترین‌ها حذف می‌شوند تا دیتابیس سبک بماند */
    const count = await db.credentialEvent.count();
    if (count > MAX_EVENTS) {
      const extra = count - MAX_EVENTS;
      const oldest = await db.credentialEvent.findMany({
        orderBy: { at: "asc" },
        take: extra,
        select: { id: true },
      });
      await db.credentialEvent.deleteMany({ where: { id: { in: oldest.map((o) => o.id) } } });
    }
  } catch (error) {
    /* ثبت رخداد هرگز نباید تغییر رمز را بشکند */
    console.error("logCredentialEvent error:", error);
  }
}

/** IP درخواست — در روت‌های تغییر رمز صدا زده می‌شود */
export function credentialIp(req: NextRequest): string | null {
  try {
    return requestIp(req) || null;
  } catch {
    return null;
  }
}
