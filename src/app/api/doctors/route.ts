import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { publicDoctor } from "@/lib/auth";
import { nowMinutes, tehranDateKey } from "@/lib/clinics";

/* مورد ۹: هرگز کش نشود — واگرا لیست پزشکان تازه باشد، پیام «هنوز پزشکی ثبت نشده» نمی‌بینیم */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public doctors list (پزشکان حضوری + پزشکان ویزیت آنلاین).
 *  - مورد ۱۰: وضعیت شیفت «فقط» بر اساس زمان‌بندی ادمین محاسبه می‌شود —
 *    نمایش «نه زودتر، نه دیرتر»: اگر برای امروز شیفت ثبت شده باشد فقط داخل
 *    بازه‌ها فعال است؛ اگر شیفتِ امروز نداشته باشد خارج از شیفت است.
 *  - قاعدهٔ نهایی (تصمیم مدیر):
 *    ▸ پزشک «حضوری» (شیفت‌محور): با رزرو وقت/اعلام شیفت از سوی ادمین، دقیقاً
 *      در همان بازه‌ها فعال و با پایان آن خودکار خاموش می‌شود — این قاعده
 *      دست‌نخورده باقی می‌ماند.
 *    ▸ پزشکِ «ویزیت آنلاین» (isOnline=true): تایم خاصی ندارد و همیشه آنلاین
 *      است؛ تا زمانی که ادمین خودش در پنل غیرفعالش نکرده، «هیچ‌وقت» و به هیچ
 *      دلیلی (تمام‌شدن شیفت، نداشتن شیفت، خاموش‌کردن کلید دستی پزشک) از
 *      فهرست حذف نمی‌شود. تنها راه خروج او از سایت، غیرفعال‌سازی دستی ادمین
 *      است (PATCH isOnline:false).
 */
export async function GET(_req: NextRequest) {
  try {
    const doctors = await db.doctor.findMany({
      orderBy: [{ isOnShift: "desc" }, { createdAt: "asc" }],
      include: { clinic: { select: { name: true } } },
    });
    const today = tehranDateKey();
    const nm = nowMinutes();
    const shifts = await db.shift.findMany({
      select: { doctorId: true, date: true, startMin: true, endMin: true },
    });

    const out = doctors.map((d) => {
      const pub = publicDoctor({ ...d, clinicName: d.clinic?.name ?? d.clinicName });
      /* بازه‌های شیفت همین پزشک */
      const myShifts = shifts.filter((s) => s.doctorId === d.id);
      const scheduleToday = myShifts.some((s) => s.date === today);
      const activeNow = myShifts.some(
        (s) => s.date === today && s.startMin <= nm && nm < s.endMin
      );
      /* وضعیت شیفتِ حضوری — فقط داخل بازه‌های ادمین (نه زودتر، نه دیرتر).
         کلید دستی پزشک جای زمان‌بندی ادمین را نمی‌گیرد. */
      const inPersonOnShift = scheduleToday ? activeNow : false;
      return {
        ...pub,
        /* وضعیت شیفت حضوری — برای نمایش در لیست حضوری */
        isOnShift: inPersonOnShift,
        /* پزشک آنلاین همیشه در دسترس است — تا وقتی ادمین غیرفعالش نکرده */
        isOnlineNow: Boolean(d.isOnline),
        isOnlineOnly: Boolean(d.isOnline) && !d.isInPerson,
        /* خواست مدیر: اگر برای پزشک اصلاً شیفت ثبت نشده، در لیست پزشکان حضوری نیست —
           حتی خارج از بازهٔ امروز. لیست حضوری = پزشکانی که برایشان شیفت ثبت شده. */
        hasShifts: myShifts.length > 0,
        hasShiftToday: scheduleToday,
      };
    });

    /* قاعدهٔ نمایش در فهرست عمومی:
       - پزشک آنلاین → همیشه (حتی با تمام‌شدن شیفت یا بدون هیچ شیفت یا با کلید
         دستی خاموش — چون ویزیت آنلاین تایم خاصی ندارد)؛
       - پزشک حضوری → فقط اگر برایش شیفت ثبت شده باشد (خواست مدیر). */
    const visible = out.filter((d) => d.isOnlineNow || d.hasShifts);

    return NextResponse.json(
      { doctors: visible },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/doctors error:", error);
    return NextResponse.json({ error: "خطا در دریافت پزشکان" }, { status: 500 });
  }
}
