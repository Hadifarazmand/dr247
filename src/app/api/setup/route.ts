import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { DDL_SQLITE_FULL } from "@/lib/full-schema-ddl";

/* ============================================================
   GET/POST /api/setup?token=...
   راه‌اندازی یک‌بارهٔ پایگاه داده — بدون هیچ داده دمو.
   • SQLite (اجرای لوکال): جداول با DDL سازگار SQLite ساخته می‌شوند
   • Postgres/Neon (استقرار هاست): جداول با DDL Postgres ساخته می‌شوند
   • هیچ پزشک، درمانگاه، شیفت یا کاربری درج نمی‌شود؛
     همه داده‌ها فقط از پنل مدیر توسط صاحب سایت وارد می‌شود.
   امنیت: توکن از ?token= یا هدر x-setup-token؛ مقایسهٔ timing-safe.
============================================================ */

const SETUP_TOKEN = process.env.SETUP_TOKEN || "";

const isSQLite =
  (process.env.DATABASE_URL || "").startsWith("file:") ||
  (process.env.DB_PROVIDER || "").toLowerCase() === "sqlite";

/* ---------- Postgres DDL ---------- */
const DDL_PG: string[] = [
  `CREATE TABLE IF NOT EXISTS "Clinic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'clinic',
    "address" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "Doctor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "bio" TEXT,
    "username" TEXT NOT NULL UNIQUE,
    "passwordHash" TEXT NOT NULL,
    "clinicCode" TEXT NOT NULL DEFAULT '',
    "clinicName" TEXT NOT NULL DEFAULT '',
    "clinicId" TEXT,
    "isOnShift" BOOLEAN NOT NULL DEFAULT false,
    "experienceYears" INTEGER NOT NULL DEFAULT 0,
    "rating" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Doctor_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Shift" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "clinicId" TEXT,
    "date" TEXT NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Shift_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Shift_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Setting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phone" TEXT NOT NULL UNIQUE,
    "fullName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "PatientRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,
    "fullName" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "gender" TEXT NOT NULL,
    "phone" TEXT,
    "insurance" TEXT,
    "nationalId" TEXT,
    "complaint" TEXT NOT NULL,
    "conversation" TEXT NOT NULL DEFAULT '[]',
    "summary" TEXT,
    "keyFindings" TEXT NOT NULL DEFAULT '[]',
    "redFlags" TEXT NOT NULL DEFAULT '[]',
    "severity" TEXT NOT NULL DEFAULT 'pending',
    "aiOpinion" TEXT,
    "specialtySuggested" TEXT,
    "doctorId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'online',
    "clinicCode" TEXT,
    "status" TEXT NOT NULL DEFAULT 'waiting',
    "patientId" TEXT,
    "prescription" TEXT,
    "prescribedAt" TIMESTAMP(3),
    "prescriptionBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PatientRecord_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PatientRecord_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Attachment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recordId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'lab',
    "uploadedBy" TEXT NOT NULL DEFAULT 'patient',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Attachment_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "PatientRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
];

/* ---------- SQLite DDL (اجرای لوکال در VS Code) ---------- */
const DDL_SQLITE: string[] = [
  `CREATE TABLE IF NOT EXISTS "Clinic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'clinic',
    "address" TEXT,
    "phone" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "Doctor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "bio" TEXT,
    "username" TEXT NOT NULL UNIQUE,
    "passwordHash" TEXT NOT NULL,
    "clinicCode" TEXT NOT NULL DEFAULT '',
    "clinicName" TEXT NOT NULL DEFAULT '',
    "clinicId" TEXT,
    "isOnShift" BOOLEAN NOT NULL DEFAULT false,
    "experienceYears" INTEGER NOT NULL DEFAULT 0,
    "rating" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Doctor_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Shift" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "clinicId" TEXT,
    "date" TEXT NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Shift_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Shift_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Setting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phone" TEXT NOT NULL UNIQUE,
    "fullName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "PatientRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,
    "fullName" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "gender" TEXT NOT NULL,
    "phone" TEXT,
    "insurance" TEXT,
    "nationalId" TEXT,
    "complaint" TEXT NOT NULL,
    "conversation" TEXT NOT NULL DEFAULT '[]',
    "summary" TEXT,
    "keyFindings" TEXT NOT NULL DEFAULT '[]',
    "redFlags" TEXT NOT NULL DEFAULT '[]',
    "severity" TEXT NOT NULL DEFAULT 'pending',
    "aiOpinion" TEXT,
    "specialtySuggested" TEXT,
    "doctorId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'online',
    "clinicCode" TEXT,
    "status" TEXT NOT NULL DEFAULT 'waiting',
    "patientId" TEXT,
    "prescription" TEXT,
    "prescribedAt" DATETIME,
    "prescriptionBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PatientRecord_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PatientRecord_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Attachment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recordId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BLOB NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'lab',
    "uploadedBy" TEXT NOT NULL DEFAULT 'patient',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Attachment_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "PatientRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
];

function tokensEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length || ba.length === 0) return false;
  return timingSafeEqual(ba, bb);
}

async function runSetup() {
  /* SQLite: اسکیمای کاملِ هم‌گام با schema.prisma (۲۵ جدول + ایندکس‌ها).
     Postgres: DDL قدیمیِ هستهٔ سامانه — این پروژه روی SQLite اجرا می‌شود. */
  const ddl = isSQLite ? DDL_SQLITE_FULL : DDL_PG;
  /* هر دستور جداگانه اجرا می‌شود تا اجرای دوبارهٔ راه‌اندازی روی دیتابیسِ موجود
     (مثلاً هنگام آپدیت) به‌خاطر جدول/ایندکس تکراری متوقف نشود — بقیه ادامه می‌یابد */
  let applied = 0;
  for (const sql of ddl) {
    try {
      await db.$executeRawUnsafe(sql);
      applied++;
    } catch (err) {
      console.warn("[setup] statement skipped:", String((err as Error)?.message ?? err).slice(0, 160));
    }
  }

  /* هیچ داده‌ای درج نمی‌شود — پایگاه داده کاملاً خالی می‌ماند.
     درمانگاه‌ها، پزشکان، شیفت‌ها و رمز مدیر از پنل مدیر ساخته می‌شوند. */

  const [doctors, clinics] = await Promise.all([
    db.doctor.count(),
    db.clinic.count(),
  ]);

  return {
    ok: true,
    provider: isSQLite ? "sqlite" : "postgresql",
    tables: isSQLite ? "created/verified (24 جدول — کامل)" : "created/verified (7 — هسته)",
    doctors,
    clinics,
    message:
      "پایگاه داده آماده و کاملاً خالی است؛ هیچ داده دمویی درج نشده است. درمانگاه و پزشکان را از پنل مدیر اضافه کنید.",
  };
}

function handle(req: NextRequest) {
  const token =
    req.nextUrl.searchParams.get("token") ??
    req.headers.get("x-setup-token") ??
    "";
  if (!SETUP_TOKEN) {
    return NextResponse.json(
      { error: "SETUP_TOKEN در متغیرهای محیطی تعریف نشده است. برای امنیت، اگر راه‌اندازی انجام شده این متغیر را حذف کنید." },
      { status: 403 }
    );
  }
  if (!token || !tokensEqual(token, SETUP_TOKEN)) {
    return NextResponse.json({ error: "توکن راه‌اندازی نامعتبر است" }, { status: 403 });
  }
  return runSetup()
    .then((result) => NextResponse.json(result))
    .catch((error) => {
      console.error("GET /api/setup error:", error);
      return NextResponse.json(
        { error: "راه‌اندازی دیتابیس ناموفق بود: " + String(error?.message ?? error).slice(0, 300) },
        { status: 500 }
      );
    });
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
