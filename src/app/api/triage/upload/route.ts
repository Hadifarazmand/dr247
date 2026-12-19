import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

const MAX_FILE_SIZE = 8 * 1024 * 1024; // ۸ مگابایت — هماهنگ با کلاینت
const MAX_FILES = 8;

const ACCEPTED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

/**
 * POST /api/triage/upload
 * دریافت مدارک بیمار (آزمایش، عکس رادیولوژی، ویزینگ و…) و پیوست‌کردن به پرونده با کد ویزیت.
 * FormData:
 *  - code: کد ویزیت DR247-XXXXXX
 *  - files: یک یا چند فایل
 * کلید ویزیت شناسه دسترسی بیمار است؛ فایل‌ها فقط به پرونده همان کد وصل می‌شوند و
 * فقط پزشکِ منتسب، پزشکِ هم‌درمانگاهِ در شیفت یا خود بیمارِ صاحب حساب می‌تواند بخواند (GET /api/files/[id]).
 */
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const code = String(form.get("code") ?? "").trim().toUpperCase();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);

    if (!code) {
      return NextResponse.json({ error: "کد ویزیت الزامی است" }, { status: 400 });
    }
    if (files.length === 0) {
      return NextResponse.json({ error: "فایلی برای پیوست انتخاب نشده است" }, { status: 400 });
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `حداکثر ${MAX_FILES} فایل می‌توانید پیوست کنید` },
        { status: 400 }
      );
    }

    const record = await db.patientRecord.findUnique({ where: { code }, select: { id: true } });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }

    /* جلوگیری از دوبار‌آپلود شدن همان مجموعه فایل‌ها (دکمه «آپلود دوباره») */
    const existingCount = await db.attachment.count({ where: { recordId: record.id } });
    if (existingCount >= MAX_FILES) {
      return NextResponse.json(
        { error: "سقف تعداد مدارک این پرونده پر شده است" },
        { status: 400 }
      );
    }

    let uploaded = 0;
    for (const file of files) {
      if (file.size === 0) continue;
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `حجم «${file.name}» بیشتر از ۸ مگابایت است` },
          { status: 413 }
        );
      }
      const mime = file.type || "application/octet-stream";
      if (!ACCEPTED_MIME.has(mime)) {
        return NextResponse.json(
          { error: `فرمت «${file.name}» پشتیبانی نمی‌شود؛ فقط PDF، عکس، Word یا متن` },
          { status: 415 }
        );
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const kind = mime.startsWith("image/") ? "imaging" : mime === "application/pdf" ? "lab" : "document";
      await db.attachment.create({
        data: {
          recordId: record.id,
          fileName: file.name.slice(0, 180) || "بدون-نام",
          mimeType: mime,
          size: bytes.length,
          data: bytes,
          kind,
          uploadedBy: "patient",
        },
      });
      uploaded += 1;
    }

    if (uploaded === 0) {
      return NextResponse.json({ error: "فایل خالی است" }, { status: 400 });
    }

    return NextResponse.json({ uploaded });
  } catch (error) {
    console.error("POST /api/triage/upload error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری مدارک. دوباره تلاش کنید." }, { status: 500 });
  }
}
