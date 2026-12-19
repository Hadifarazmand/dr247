import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { createPatientNotification } from "@/lib/notifications";
import {
  RECEIPT_ALLOWED_MIME,
  RECEIPT_MAX_BYTES,
  normalizeTracking,
} from "@/lib/visit-pay";

/**
 * POST /api/payments/receipt — ثبت فیش واریزی حق ویزیت (کارت‌به‌کارت بدون درگاه)
 * دو حالت:
 *  1) گام نخست پذیرش هوشمند — پرونده هنوز ساخته نشده: multipart { receipt, tracking }
 *     رسید در حالت «در انتظار اتصال» (recordId خالی) ذخیره می‌شود و به‌محض تکمیل
 *     پذیرش در triage/start به پرونده وصل می‌شود. توکن رسید (id) به بیمار برگردانده می‌شود.
 *  2) ارسال مجدد رسید برای پرونده رد‌شده — multipart { receipt, tracking, code }
 *     رسید جدید به پرونده وصل می‌شود و payStatus دوباره «submitted» می‌شود.
 * امنیت: عکس و شماره رسید با AES-256-GCM در دیتابیس رمزنگاری می‌شوند (crypto-fields).
 */
export async function POST(req: NextRequest) {
  /* محدودسازی نرخ — هر IP هر دقیقه حداکثر ۶ ثبت رسید */
  const rl = rateLimit(`pay-receipt:${requestIp(req)}`, 6, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "درخواست‌های بیش از حد؛ کمی بعد تلاش کنید" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const form = await req.formData();
    const file = form.get("receipt");
    const trackingRaw = String(form.get("tracking") ?? "").trim();
    const recordCode = String(form.get("code") ?? "").trim().toUpperCase();

    /* --- اعتبارسنجی شماره رسید (اجباری — فقط رقم) --- */
    const tracking = normalizeTracking(trackingRaw);
    if (!tracking) {
      return NextResponse.json(
        { error: "شماره رسید واریز الزامی است؛ فقط رقم و حداقل ۴ رقم وارد کنید" },
        { status: 400 }
      );
    }

    /* --- اعتبارسنجی عکس رسید (اجباری) --- */
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "عکس رسید انتقال وجه را انتخاب کنید" }, { status: 400 });
    }
    if (file.size > RECEIPT_MAX_BYTES) {
      return NextResponse.json({ error: "حجم عکس رسید حداکثر ۸ مگابایت است" }, { status: 400 });
    }
    if (!RECEIPT_ALLOWED_MIME.includes(file.type)) {
      return NextResponse.json(
        { error: "فقط عکس رسید (JPG / PNG / WebP) پذیرفته می‌شود" },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    /* --- حالت ۲: ارسال مجدد برای پرونده مشخص --- */
    if (recordCode) {
      const record = await db.patientRecord.findUnique({ where: { code: recordCode } });
      if (!record) {
        return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
      }
      if (record.payStatus === "verified") {
        return NextResponse.json({ error: "پرداخت این ویزیت قبلاً تایید شده است" }, { status: 400 });
      }
      const receipt = await db.paymentReceipt.create({
        data: {
          recordId: record.id,
          tracking,
          fileName: file.name.slice(0, 160) || "receipt.jpg",
          fileMime: file.type,
          fileSize: file.size,
          fileData: bytes,
          amount: record.payAmount,
          status: "submitted",
        },
      });
      await db.patientRecord.update({
        where: { id: record.id },
        data: { payStatus: "submitted", payRejectNote: null },
      });
      await createPatientNotification({
        patientId: record.patientId,
        recordId: record.id,
        kind: "payment_submitted",
        title: "فیش واریز جدید شما ثبت شد",
        body: "رسید شما برای بررسی به مدیریت ارسال شد؛ به‌زودی نتیجه اعلام می‌شود.",
      });
      return NextResponse.json({ ok: true, receiptId: receipt.id, payStatus: "submitted" }, { status: 201 });
    }

    /* --- حالت ۱: رسید زودتر از پرونده (گام نخست پذیرش هوشمند) --- */
    /* پاکسازی رسیدهای قدیمیِ بدون پرونده — بیش از ۲۴ ساعت بی‌تکمیلی دور ریخته می‌شود */
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await db.paymentReceipt.deleteMany({
      where: { recordId: null, createdAt: { lt: cutoff } },
    }).catch(() => {});

    const receipt = await db.paymentReceipt.create({
      data: {
        recordId: null,
        tracking,
        fileName: file.name.slice(0, 160) || "receipt.jpg",
        fileMime: file.type,
        fileSize: file.size,
        fileData: bytes,
        status: "submitted",
      },
    });

    return NextResponse.json({ ok: true, receiptId: receipt.id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/payments/receipt error:", error);
    return NextResponse.json({ error: "خطا در ثبت فیش واریزی. دوباره تلاش کنید." }, { status: 500 });
  }
}
