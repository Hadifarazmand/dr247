import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'
import {
  ENCRYPTED_BYTES_FIELDS,
  ENCRYPTED_FIELDS,
  decBytes,
  decField,
  encBytes,
  encField,
  encWhereValue,
} from './crypto-fields'

/* ---------- مسیر دیتابیس — ضدخطا (دو لایه) ----------
 * لایه ۱ — بدون .env: اگر DATABASE_URL تنظیم نشده باشد، Prisma روی اولین کوئری
 * با پیام مبهم «Environment variable not found» می‌شکند و عملاً ورود به پنل
 * ادمین/حسابدار و همه امکانات سایت خراب می‌شود. پیش‌فرض مطلق db/custom.db استفاده می‌شود.
 * لایه ۲ — URL نسبی: Next.js در خروجی standalone فایل .env را داخل همان پوشه کپی
 * می‌کند و موتور SQLite مسیر نسبی «file:./db/…» را نسبت به پوشهٔ اسکیما حل می‌کند که
 * آنجا وجود ندارد («Unable to open the database file»). پس URL نسبی به مطلق تبدیل
 * می‌شود: اول نسبت به پوشهٔ اجرا (cwd)، اگر فایل نبود تا ۳ سطح والد بالا می‌رویم
 * (بازسازی مسیر از .next/standalone به ریشهٔ پروژه). URL مطلق و غیر-SQLite دست‌نخورده. */
function resolveDatabaseUrl(): string {
  const fromEnv = process.env.DATABASE_URL?.trim()
  if (fromEnv && !fromEnv.startsWith('file:')) return fromEnv

  /* مسیر نسبی داخل URL (پیش‌فرض: db/custom.db کنار ریشه پروژه) */
  const rel = fromEnv && fromEnv.length > 5 ? fromEnv.slice(5).replace(/^"|"$/g, '') : path.join('db', 'custom.db')

  if (path.isAbsolute(rel)) return `file:${rel}`

  let dir = process.cwd()
  for (let level = 0; level < 4; level++) {
    const candidate = path.join(dir, rel)
    try {
      if (fs.existsSync(candidate)) return `file:${candidate}`
    } catch { /* دسترسی نبود — سطح بعدی */ }
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  /* فایل واقعی پیدا نشد — همان مسیر نسبی مطلقِ‌شده نسبت به cwd استفاده می‌شود
     (SQLite خودش فایل می‌سازد؛ prisma db push هم اسکیما را می‌سازد) */
  return `file:${path.resolve(process.cwd(), rel)}`
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

/* ---------- helper های رمزنگاری فیلد (مورد ۶ب) ---------- */

/** رمزکردن فیلدهای mapped در داده‌های نوشتن */
function encryptDataObject(model: string, data: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!data || typeof data !== "object") return data;
  const fieldMap = ENCRYPTED_FIELDS[model];
  const bytesMap = ENCRYPTED_BYTES_FIELDS[model];
  if (!fieldMap && !bytesMap) return data;
  const out: Record<string, unknown> = { ...data };
  if (fieldMap) {
    for (const { field, det } of fieldMap) {
      const v = out[field];
      if (v === undefined || v === null) continue;
      if (typeof v === "string") {
        out[field] = encField(v, { det });
      } else if (
        typeof v === "object" &&
        v !== null &&
        "set" in (v as Record<string, unknown>) &&
        typeof (v as { set?: unknown }).set === "string"
      ) {
        /* عملیات set Prisma */
        out[field] = { set: encField((v as { set: string }).set, { det }) };
      }
    }
  }
  if (bytesMap) {
    for (const field of bytesMap) {
      const v = out[field];
      if (v === undefined || v === null) continue;
      const asBuf = (x: unknown): Buffer | null =>
        x instanceof Uint8Array ? Buffer.from(x.buffer, x.byteOffset, x.byteLength) : null;
      const buf = asBuf(v);
      if (buf) {
        out[field] = encBytes(buf);
      } else if (typeof v === "object" && v !== null && "set" in (v as Record<string, unknown>)) {
        const sv = (v as { set: unknown }).set;
        const sb = asBuf(sv);
        if (sb) out[field] = { set: encBytes(sb) };
      }
    }
  }
  return out;
}

/** رمزکردن داده‌های نوشتن (create/update/updateMany/upsert/createMany) */
function encryptWriteArgs(model: string, operation: string, args: Record<string, unknown>): Record<string, unknown> {
  if (operation === "create" || operation === "update" || operation === "updateMany" || operation === "createMany") {
    const next = { ...args };
    next.data = encryptDataObject(model, next.data as Record<string, unknown>);
    return next;
  }
  if (operation === "upsert") {
    const next = { ...args };
    next.create = encryptDataObject(model, next.create as Record<string, unknown>);
    next.update = encryptDataObject(model, next.update as Record<string, unknown>);
    return next;
  }
  return args;
}

/** فیلدهای جستجوپذیر قطعی — بازنویسی where برای جستجوی تساوی روی مقدار رمز قطعی */
const SEARCHABLE_WHERE_FIELDS: Record<string, string[]> = {
  Patient: ["phone"],
  /* مورد ۶: کدهای رهگیری هم رمزنگاری قطعی می‌شوند و جستجوی تساوی با آن‌ها کار می‌کند */
  PatientRecord: ["code", "phone", "nationalId"],
  MedRequest: ["code", "phone", "recipientNationalId"],
  MedicineOrder: ["code", "phone"],
  OnlineVisitSession: ["code", "phone"],
  Invoice: ["code", "phone", "nationalId"],
  ClinicInvoice: ["code", "phone", "nationalId"],
};

function encryptWhere(model: string, where: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!where || typeof where !== "object") return where;
  const searchable = SEARCHABLE_WHERE_FIELDS[model];
  if (!searchable) return where;
  const out = { ...where };
  for (const field of searchable) {
    const v = out[field];
    if (typeof v === "string") {
      out[field] = encWhereValue(v, true);
    } else if (
      v &&
      typeof v === "object" &&
      "equals" in (v as Record<string, unknown>) &&
      typeof (v as { equals?: unknown }).equals === "string"
    ) {
      out[field] = { equals: encWhereValue((v as { equals: string }).equals, true) };
    }
  }
  if (Array.isArray(out.OR)) {
    out.OR = (out.OR as Record<string, unknown>[]).map((branch) => encryptWhere(model, branch));
  }
  return out;
}

function encryptWhereArgs(model: string, operation: string, args: Record<string, unknown>): Record<string, unknown> {
  if (!["findUnique", "findFirst", "findMany", "count", "update", "updateMany", "delete", "deleteMany", "upsert"].includes(operation)) {
    return args;
  }
  if ("where" in args) {
    const next = { ...args };
    next.where = encryptWhere(model, next.where as Record<string, unknown> | undefined);
    return next;
  }
  return args;
}

/* ---------- رمزگشایی نتایج (شفاف برای کل کد برنامه) ---------- */

/** مجموعه نام فیلدهای رمزنگاری‌شده — رمزگشایی با نام فیلد؛ داده‌های بدون
 *  پیشوند رمز دست‌نخورده می‌مانند پس این پیمایش برای همه مدل‌ها امن است */
const DECRYPTABLE_TEXT_FIELDS = new Set<string>(
  Object.values(ENCRYPTED_FIELDS).flatMap((fields) => fields.map((f) => f.field))
);
const DECRYPTABLE_BYTES_FIELDS = new Set<string>(
  Object.values(ENCRYPTED_BYTES_FIELDS).flat()
);

function decryptWalk(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((v) => decryptWalk(v, depth + 1));
  }
  if (value instanceof Date) return value;
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (DECRYPTABLE_TEXT_FIELDS.has(k) && typeof v === "string") {
        out[k] = decField(v);
      } else if (DECRYPTABLE_BYTES_FIELDS.has(k) && v instanceof Uint8Array) {
        out[k] = decBytes(Buffer.from(v.buffer, v.byteOffset, v.byteLength));
      } else {
        out[k] = decryptWalk(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function decryptResult(value: unknown): unknown {
  /* عملیات‌های بدون رکورد (count → number، updateMany → {count}) دست‌نخورده */
  return decryptWalk(value);
}

const RESULTS_ARE_RECORDS = new Set([
  "findUnique", "findFirst", "findMany", "create", "update", "upsert",
]);

/* ---------- پایگاه داده با لایه رمزنگاری شفاف ---------- */

const rawDb =
  globalForPrisma.prisma ??
  new PrismaClient({
    /* بدون لاگ کوئری: پیام‌های بیماران نباید در لاگ‌ها ریخته شود */
    datasourceUrl: resolveDatabaseUrl(),
  })

/* لایه رمزنگاری داده — نوشتن رمز می‌شود، خواندن شفاف رمزگشایی می‌شود؛
   کد کل برنامه بدون تغییر از مقادیرِ plaintext استفاده می‌کند */
export const db = rawDb.$extends({
  query: {
    $allModels: {
      $allOperations({ model, operation, args, query }) {
        const m = (model ?? "") as string;
        let nextArgs = args as Record<string, unknown>;
        nextArgs = encryptWhereArgs(m, operation, nextArgs);
        nextArgs = encryptWriteArgs(m, operation, nextArgs);
        return query(nextArgs as never).then((res: unknown) => {
          if (RESULTS_ARE_RECORDS.has(operation)) {
            return decryptResult(res);
          }
          /* updateMany/deleteMany/createMany — اگر رکورد برگردانند رمزگشایی شود */
          if (res && typeof res === "object") {
            return decryptResult(res);
          }
          return res;
        });
      },
    },
  },
}) as unknown as PrismaClient

/* --- بهینه‌سازی SQLite (ضدلگ پایگاه داده) ---
 * حالت WAL خواندن و نوشتن هم‌زمان را ممکن می‌کند و از خطای «database is locked»
 * و مکث‌های لحظه‌ای جلوگیری می‌کند. این تنظیم یک‌بار روی خود فایل دیتابیس ثبت می‌شود. */
void rawDb.$queryRawUnsafe("PRAGMA journal_mode=WAL;").catch(() => {})
void rawDb.$executeRawUnsafe("PRAGMA busy_timeout=5000;").catch(() => {})

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = rawDb
