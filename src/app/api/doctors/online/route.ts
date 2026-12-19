import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/* مورد ۹: داده زنده — هرگز کش نشود */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/doctors/online
 * فهرست پزشکان «ویزیت آنلاین» — فقط همین‌ها در بخش ویزیت آنلاین سایت نمایش داده می‌شوند
 * و هیچ‌جای دیگری نیستند. این پزشکان درمانگاه ندارند.
 *
 * خواست صاحب سایت (جدید): بخش ویزیت آنلاین فقط پزشکان «ویزیت آنلاین» را نشان می‌دهد؛
 *  - پزشکان شیفت حضوری (isInPerson=true) هرگز در این فهرست نمی‌آیند — حتی اگر
 *    قبلاً فلگ isOnline برایشان ثبت شده باشد. انتخاب تخصص در ویزیت آنلاین فقط
 *    از بین پزشکان ویزیت آنلاین انجام می‌شود و دو فهرست هیچ‌وقت قاطی نمی‌شوند.
 *  - کلید خاموش/روشن هر پزشک همان فلگ isOnline است که ادمین از پنل
 *    «ویزیت آنلاین» کنترل می‌کند (حذف از لیست = حذف رکورد).
 */
export async function GET() {
  try {
    const doctors = await db.doctor.findMany({
      where: { isOnline: true, isInPerson: false },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        specialty: true,
        bio: true,
        experienceYears: true,
        rating: true,
        /* مورد ۳: نرخ ویزیت برای نمایش در بخش ویزیت آنلاین */
        visitRate: true,
        /* مورد ۴: فلگ وجود عکس پروفایل */
        photo: true,
      },
    });

    return NextResponse.json(
      { doctors: doctors.map(({ photo, ...d }) => ({ ...d, hasPhoto: Boolean(photo) })) },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/doctors/online error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت پزشکان آنلاین" },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
