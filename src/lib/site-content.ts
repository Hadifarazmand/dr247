/**
 * هلپر سمت‌سرور برای خواندن محتوای سایت (مورد ۱۱ب).
 *
 * قرارداد fail-open: اگر جدول SiteContent خالی باشد یا حتی کوئری دیتابیس خطا بدهد،
 * نقشهٔ پیش‌فرضِ کد برگردانده می‌شود — هیچ مسیری از اینجا به صفحهٔ عمومی خطا نمی‌فرستد.
 * پیش‌فرض‌ها اول ریخته می‌شوند و رکوردهای دیتابیس روی آن‌ها سوار می‌شوند (DB برنده است).
 */
import { db } from "@/lib/db";
import {
  SITE_CONTENT_DEFAULTS,
  type SiteContentDef,
} from "@/lib/site-content-defaults";

/** نقشهٔ کلید → مقدار نهایی محتوای سایت */
export type SiteContentMap = Record<string, string>;

/** شکل یک ردیف فهرستِ پنل ادمین: تعریف + مقدار فعلی + وضعیت «دست‌کاری‌شده» */
export interface SiteContentListRow extends SiteContentDef {
  /** مقدار فعلی (override دیتابیس اگر هست، وگرنه پیش‌فرض رجیستری) */
  value: string;
  /** true یعنی مقدار ذخیره‌شده در دیتابیس با پیش‌فرض کد فرق دارد */
  isOverridden: boolean;
}

/** ساخت نقشهٔ پیش‌فرض از رجیستری — بدون هیچ دسترسی به دیتابیس */
function defaultsMap(): SiteContentMap {
  const map: SiteContentMap = {};
  for (const def of SITE_CONTENT_DEFAULTS) map[def.key] = def.value;
  return map;
}

/**
 * نقشهٔ نهایی محتوای سایت برای کلاینت: پیش‌فرض‌ها + override های دیتابیس.
 * خطای دیتابیس = فقط پیش‌فرض‌ها (log می‌شود ولی throw نمی‌شود).
 */
export async function getSiteContentMap(): Promise<SiteContentMap> {
  const map = defaultsMap();
  try {
    const rows = await db.siteContent.findMany();
    for (const row of rows) {
      /* فقط کلیدهای شناخته‌شدهٔ رجیستری پذیرفته می‌شوند؛ رکورد ناشناخته نادیده گرفته می‌شود */
      if (row.key in map && typeof row.value === "string") {
        map[row.key] = row.value;
      }
    }
  } catch (error) {
    console.error(
      "site-content: خواندن جدول SiteContent ناموفق بود — مقادیر پیش‌فرضِ کد استفاده می‌شود:",
      error
    );
  }
  return map;
}

/**
 * فهرست کامل کلیدها برای API پنل ادمین: هر ردیف شامل تعریف، مقدار فعلی و
 * پرچم isOverridden (رکورد دیتابیس موجود و متفاوت با پیش‌فرض).
 */
export async function getSiteContentList(): Promise<SiteContentListRow[]> {
  const overrides: Record<string, string> = {};
  try {
    const rows = await db.siteContent.findMany();
    for (const row of rows) {
      if (typeof row.value === "string") overrides[row.key] = row.value;
    }
  } catch (error) {
    console.error(
      "site-content: خواندن جدول SiteContent ناموفق بود — فهرست فقط با پیش‌فرض‌ها ساخته می‌شود:",
      error
    );
  }
  return SITE_CONTENT_DEFAULTS.map((def) => {
    const override = overrides[def.key];
    return {
      ...def,
      value: override ?? def.value,
      isOverridden: override !== undefined && override !== def.value,
    };
  });
}
