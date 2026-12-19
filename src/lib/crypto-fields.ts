/* ============================================================
   مورد ۶ب — رمزنگاری داده‌ها در حالت سکون (AES-256-GCM)
   هیچ اطلاعات حساسی به‌صورت خام در دیتابیس ذخیره نمی‌شود:
   - فیلدهای متنی PII/پزشکی: AES-256-GCM با IV تصادفی (شکل «E1:...»)
   - فیلدهای جستجوپذیر (شماره موبایل، کد ملی): نسخه قطعی (deterministic)
     با IV مشتق‌شده از HMAC تا جستجوی تساوی ممکن بماند (شکل «E2:...»)
   - فایل‌های باینری (PDF، اسکن نسخه، مدارک): سرصفحه «DRJENC1» + IV + GCM tag
   کلیدها: env «DATA_ENCRYPTION_KEY» یا تولید خودکار در db/.keys.json
   (اگر داده‌ای بدون پیشوند رمز باشد، همان‌طور خوانده می‌شود — سازگار با دیتای قدیمی)
   فقط سمت سرور ایمپورت شود.
   ============================================================ */
import crypto from "crypto";
import fs from "fs";
import path from "path";

const DB_DIR = path.join(process.cwd(), "db");
const KEYS_FILE = path.join(DB_DIR, ".keys.json");

interface KeyBundle {
  enc: string; // hex 32B — AES key
  det: string; // hex 32B — HMAC key برای IV قطعی
}

let bundle: KeyBundle | null = null;

function loadKeys(): KeyBundle {
  if (bundle) return bundle;
  /* اولویت با متغیر محیطی — برای استقرار سازمانی */
  const envKey = process.env.DATA_ENCRYPTION_KEY;
  if (envKey && /^[0-9a-f]{64,128}$/i.test(envKey.trim())) {
    const material = Buffer.from(envKey.trim(), "hex");
    bundle = {
      enc: material.subarray(0, 32).toString("hex"),
      det: crypto.createHash("sha256").update(Buffer.concat([material, Buffer.from("det")])).digest("hex"),
    };
    return bundle;
  }
  /* تولید/خواندن کلید از فایل کنار دیتابیس */
  try {
    if (fs.existsSync(KEYS_FILE)) {
      bundle = JSON.parse(fs.readFileSync(KEYS_FILE, "utf8")) as KeyBundle;
      return bundle;
    }
  } catch {
    /* read error → regenerate below */
  }
  const generated: KeyBundle = {
    enc: crypto.randomBytes(32).toString("hex"),
    det: crypto.randomBytes(32).toString("hex"),
  };
  try {
    fs.mkdirSync(DB_DIR, { recursive: true });
    fs.writeFileSync(KEYS_FILE, JSON.stringify(generated), { mode: 0o600 });
  } catch {
    /* در محیط فقط-خواندنی، کلید فقط در حافظه می‌ماند */
  }
  bundle = generated;
  return bundle;
}

const PREFIX_RAND = "E1:";
const PREFIX_DET = "E2:";
const BYTES_MAGIC = "DRJENC1";

function aesGcm(keyHex: string, iv: Buffer, plaintext: Buffer): { ct: Buffer; tag: Buffer } {
  const cipher = crypto.createCipheriv("aes-256-gcm", Buffer.from(keyHex, "hex"), iv);
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { ct, tag: cipher.getAuthTag() };
}

function aesGcmDecrypt(keyHex: string, iv: Buffer, tag: Buffer, ct: Buffer): Buffer {
  const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(keyHex, "hex"), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
}

/** رمز قطعی برای فیلدهای جستجوپذیر — خروجی یکتا برای یک ورودی */
function detIv(keyHex: string, plaintext: string): Buffer {
  const mac = crypto.createHmac("sha256", Buffer.from(keyHex, "hex")).update(plaintext).digest();
  return mac.subarray(0, 12);
}

/* ---------------- فیلدهای متنی ---------------- */

export function encField(value: string | null | undefined, opts?: { det?: boolean }): string | null {
  const raw = value === null || value === undefined ? null : String(value);
  if (raw === null || raw === "") return raw === "" ? "" : null;
  if (raw.startsWith(PREFIX_RAND) || raw.startsWith(PREFIX_DET)) return raw; // از قبل رمز شده
  const { enc, det } = loadKeys();
  if (opts?.det) {
    const iv = detIv(det, raw);
    const { ct, tag } = aesGcm(enc, iv, Buffer.from(raw, "utf8"));
    return PREFIX_DET + Buffer.concat([iv, tag, ct]).toString("base64");
  }
  const iv = crypto.randomBytes(12);
  const { ct, tag } = aesGcm(enc, iv, Buffer.from(raw, "utf8"));
  return PREFIX_RAND + Buffer.concat([iv, tag, ct]).toString("base64");
}

export function decField(value: string | null | undefined): string | null {
  const raw = value === null || value === undefined ? null : String(value);
  if (raw === null || raw === "") return raw === "" ? "" : null;
  const { enc } = loadKeys();
  try {
    /* هر دو حالت با کلید اصلی رمزگشایی می‌شوند؛ فقط منبع IV فرق دارد */
    if (raw.startsWith(PREFIX_RAND) || raw.startsWith(PREFIX_DET)) {
      const blob = Buffer.from(raw.slice(3), "base64");
      const iv = blob.subarray(0, 12);
      const tag = blob.subarray(12, 28);
      const ct = blob.subarray(28);
      return aesGcmDecrypt(enc, iv, tag, ct).toString("utf8");
    }
  } catch {
    /* شکست رمزگشایی — مقدار را دست‌نخورده برگردان تا داده از بین نرود */
  }
  return raw; // داده قدیمی بدون رمز
}

/* ---------------- فایل‌های باینری ---------------- */

export function encBytes(buf: Buffer): Buffer {
  if (!buf || buf.length === 0) return buf;
  if (buf.length > BYTES_MAGIC.length && buf.subarray(0, BYTES_MAGIC.length).toString("latin1") === BYTES_MAGIC) {
    return buf; // از قبل رمز شده
  }
  const { enc } = loadKeys();
  const iv = crypto.randomBytes(12);
  const { ct, tag } = aesGcm(enc, iv, buf);
  return Buffer.concat([Buffer.from(BYTES_MAGIC, "latin1"), iv, tag, ct]);
}

export function decBytes(buf: Buffer): Buffer {
  if (!buf || buf.length <= BYTES_MAGIC.length + 28) return buf;
  if (buf.subarray(0, BYTES_MAGIC.length).toString("latin1") !== BYTES_MAGIC) return buf;
  const { enc } = loadKeys();
  const iv = buf.subarray(BYTES_MAGIC.length, BYTES_MAGIC.length + 12);
  const tag = buf.subarray(BYTES_MAGIC.length + 12, BYTES_MAGIC.length + 28);
  const ct = buf.subarray(BYTES_MAGIC.length + 28);
  try {
    return aesGcmDecrypt(enc, iv, tag, ct);
  } catch {
    return buf;
  }
}

/** رمزکردن where شرطی — فقط مقادیر رشته‌ای ساده جستجوپذیر */
export function encWhereValue(value: unknown, searchable: boolean): unknown {
  if (typeof value === "string" && value.length > 0) {
    return encField(value, { det: searchable });
  }
  return value;
}

/* نقشه فیلدهای رمزنگاری‌شده هر مدل — سمت سرور فقط */
export const ENCRYPTED_FIELDS: Record<string, { field: string; det?: boolean }[]> = {
  Patient: [
    { field: "phone", det: true },
    { field: "fullName" },
  ],
  PatientRecord: [
    /* مورد ۶: کد یکتای ویزیت (DR247-…) هم رمزنگاری می‌شود تا در دیتابیس لو نرود؛
       نسخه قطعی (det) تا جستجوی تساوی با کد ممکن بماند */
    { field: "code", det: true },
    { field: "fullName" },
    { field: "phone", det: true },
    { field: "nationalId", det: true },
    { field: "insurance" },
    { field: "complaint" },
    { field: "conversation" },
    { field: "summary" },
    { field: "aiOpinion" },
    { field: "prescription" },
    { field: "specialtySuggested" },
    /* پرداخت حق ویزیت — دلیل رد رسید رمزنگاری می‌شود */
    { field: "payRejectNote" },
  ],
  /* فیش واریزی حق ویزیت — شماره رسید و دلیل رد حساس‌اند */
  PaymentReceipt: [
    { field: "tracking" },
    { field: "rejectNote" },
  ],
  MedRequest: [
    { field: "code", det: true },
    { field: "phone", det: true },
    { field: "fullName" },
    { field: "recipientName" },
    { field: "recipientNationalId", det: true },
    { field: "recipientPhone", det: true },
    { field: "recipientInsurance" },
    { field: "prescriptionCode" },
    { field: "insuranceName" },
    { field: "notes" },
    { field: "address" },
    /* فیش کارت به کارت سفارش مستقل — شماره رسید هم رمزنگاری می‌شود */
    { field: "receiptTracking" },
  ],
  MedicineOrder: [
    { field: "code", det: true },
    { field: "phone", det: true },
    { field: "deliveryAddress" },
    { field: "note" },
    /* اقلام نسخه و داروهای متفرقه — داده پزشکی */
    { field: "items" },
    { field: "otcItems" },
  ],
  OnlineVisitSession: [
    { field: "code", det: true },
    { field: "phone", det: true },
    { field: "note" },
  ],
  Invoice: [
    { field: "code", det: true },
    { field: "patientName" },
    { field: "phone", det: true },
    { field: "nationalId", det: true },
    { field: "insurance" },
    { field: "items" },
  ],
  Referral: [
    { field: "destinationSpecialty" },
    { field: "destinationName" },
    { field: "patientInfo" },
    { field: "doctorInfo" },
    { field: "history" },
    { field: "medicalHistory" },
    { field: "diagnosis" },
    { field: "reason" },
    { field: "neededSpecialty" },
    { field: "actions" },
    { field: "notes" },
    { field: "statusHistory" },
    { field: "cancelReason" },
    { field: "revisionReason" },
  ],
  Feedback: [
    { field: "name" },
    { field: "city" },
    { field: "comment" },
  ],
  /* مورد ۱۲: لاگ ورود/خروج پنل‌های مدیریتی — IP و جزئیات هم رمز می‌شود */
  AuthLog: [
    { field: "ip" },
    { field: "detail" },
  ],
  Notification: [
    { field: "title" },
    { field: "body" },
  ],
  /* مورد ۴: عکس پروفایل پزشک — data URL به‌صورت متن رمزنگاری‌شده */
  Doctor: [
    { field: "photo" },
  ],
  /* مورد ۱۷/۱۸: درخواست خدمات پرستاری در منزل — نام/موبایل/آدرس حساس‌اند */
  NursingRequest: [
    { field: "name" },
    { field: "phone", det: true },
    { field: "address" },
    { field: "note" },
  ],
  /* همکاری پزشکان/درمانگاه‌ها با دکتر ۲۴۷ — همان سطح حساسیت داده تماس */
  PartnerRequest: [
    { field: "name" },
    { field: "phone", det: true },
    { field: "address" },
    { field: "note" },
  ],
  /* فاکتورساز ادمین — نام/کدملی/موبایل بیمار و ردیف خدمات */
  ClinicInvoice: [
    { field: "code", det: true },
    { field: "patientName" },
    { field: "phone", det: true },
    { field: "nationalId", det: true },
    { field: "insurance" },
    { field: "items" },
    { field: "note" },
  ],
};

export const ENCRYPTED_BYTES_FIELDS: Record<string, string[]> = {
  Attachment: ["data"],
  MedRequest: ["prescriptionFileData", "receiptData"],
  Referral: ["pdfData"],
  Invoice: ["pdfData"],
  /* عکس فیش واریزی حق ویزیت — باینری رمزنگاری‌شده */
  PaymentReceipt: ["fileData"],
  /* فیش کارت به کارت سفارش دارو (بعد از ویزیت) */
  MedicineOrder: ["receiptData"],
  /* PDF فاکتور دستی ادمین */
  ClinicInvoice: ["pdfData"],
};
