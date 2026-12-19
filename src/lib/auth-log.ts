/* ============================================================
   لاگ ورود/خروج پنل‌های مدیریتی و تخصصی
   پنل‌ها: ادمین، حسابدار، پزشک، روانشناس/مشاور
   فقط سمت سرور ایمپورت شود.
   - هر ورود موفق/ناموفق و هر خروج ثبت می‌شود
   - سقف نگهداری: ۳۰۰ رکورد آخر (قدیمی‌ها خودکار حذف می‌شوند)
   - خواندن فقط از /api/admin/logs با احراز ادمین
   ============================================================ */
import { db } from "@/lib/db";
import { requestIp } from "@/lib/rate-limit";
import type { NextRequest } from "next/server";

const MAX_LOGS = 300;

export interface AuthLogInput {
  who: "admin" | "accountant" | "doctor" | "psychologist";
  action: "login" | "logout" | "failed" | "change";
  ip?: string | null;
  detail?: string | null;
}

export async function logAuthEvent(input: AuthLogInput): Promise<void> {
  try {
    await db.authLog.create({
      data: {
        who: input.who,
        action: input.action,
        ip: input.ip ?? null,
        detail: input.detail?.slice(0, 200) ?? null,
      },
    });
    /* سقف ۳۰۰ رکورد — قدیمی‌ترین‌ها حذف می‌شوند */
    const count = await db.authLog.count();
    if (count > MAX_LOGS) {
      const extra = count - MAX_LOGS;
      const oldest = await db.authLog.findMany({
        orderBy: { id: "asc" },
        take: extra,
        select: { id: true },
      });
      await db.authLog.deleteMany({ where: { id: { in: oldest.map((o) => o.id) } } });
    }
  } catch (error) {
    /* لاگ هرگز نباید ورود را بشکند */
    console.error("logAuthEvent error:", error);
  }
}

/** IP درخواست — در روت‌های login قبل از پاسخ صدا زده می‌شود */
export function authLogIp(req: NextRequest): string | null {
  try {
    return requestIp(req) || null;
  } catch {
    return null;
  }
}
