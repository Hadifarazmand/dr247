/**
 * API مدیریت محتوای سایت (مورد ۱۱ب) — فقط ادمین.
 *
 * GET → { items } فهرست کامل کلیدهای رجیستری با مقدار فعلی و پرچم isOverridden.
 * PUT → بدنه { key, value } — ثبت/به‌روزرسانی یک کلید؛ پاسخ { ok, items } (فهرست تازه).
 *
 * اعتبارسنجی: کلید باید در SITE_CONTENT_DEFAULTS تعریف شده باشد؛ مقدار toggle
 * به on/off نرمال می‌شود؛ برای متن حداکثر ۴۰۰۰ کاراکتر مجاز است.
 */
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { findSiteContentDef } from "@/lib/site-content-defaults";
import { getSiteContentList } from "@/lib/site-content";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/* سقف طول مقدار برای کلیدهای متنی — جلوگیری از پرکردن دیتابیس با متن نامعقول */
const MAX_VALUE_LENGTH = 4000;

/** مقدار ورودی کلید toggle را به on/off نرمال می‌کند (هر چیز ناشناخته = off) */
function normalizeToggleValue(raw: string): string {
  const v = raw.trim().toLowerCase();
  return v === "on" || v === "true" || v === "1" ? "on" : "off";
}

/**
 * GET /api/admin/content — فهرست کامل محتوای سایت برای ویرایشگر پنل ادمین.
 */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const items = await getSiteContentList();
    return NextResponse.json(
      { items },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/content error:", error);
    return NextResponse.json(
      { error: "خطا در خواندن فهرست محتوای سایت" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/content — ذخیرهٔ یک کلید.
 * بدنه: { key: string, value: string }
 * کلید نامعتبر → ۴۰۰ | مقدار بیش از حد طولانی → ۴۰۰ | خطای دیتابیس → ۵۰۰
 */
export async function PUT(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const key = typeof body.key === "string" ? body.key.trim() : "";
    const rawValue = typeof body.value === "string" ? body.value : "";

    /* کلید باید در رجیستری تعریف شده باشد — کلیدهای ساختگی ذخیره نمی‌شوند */
    const def = findSiteContentDef(key);
    if (!def) {
      return NextResponse.json(
        { error: "کلید نامعتبر است — این کلید در رجیستری محتوای سایت تعریف نشده" },
        { status: 400 }
      );
    }
    if (rawValue.length > MAX_VALUE_LENGTH) {
      return NextResponse.json(
        { error: "مقدار طولانی‌تر از حد مجاز است (حداکثر ۴۰۰۰ کاراکتر)" },
        { status: 400 }
      );
    }

    /* مقدار نهایی: toggle نرمال می‌شود، بقیه همان رشتهٔ دریافتی */
    const value = def.kind === "toggle" ? normalizeToggleValue(rawValue) : rawValue;

    /* upsert — رکورد قبلی به‌روزرسانی یا رکورد تازه ساخته می‌شود.
       kind/section/label هم از رجیستری همگام می‌شوند تا دیتابیس با کد همیشه یکی بماند */
    await db.siteContent.upsert({
      where: { key },
      update: { value, kind: def.kind, section: def.section, label: def.label },
      create: { key, value, kind: def.kind, section: def.section, label: def.label },
    });

    /* فهرست تازه برمی‌گردد تا پنل بدون درخواست اضافه همگام بماند */
    const items = await getSiteContentList();
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    console.error("PUT /api/admin/content error:", error);
    return NextResponse.json(
      { error: "خطا در ذخیرهٔ محتوا — دوباره تلاش کنید" },
      { status: 500 }
    );
  }
}
