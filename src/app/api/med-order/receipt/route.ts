import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidPrescriptionMime, MAX_PRESCRIPTION_FILE_SIZE } from "@/lib/med-order";
import { createPatientNotification } from "@/lib/notifications";
import { normalizeTracking } from "@/lib/visit-pay";
import { rateLimit, requestIp } from "@/lib/rate-limit";

/**
 * POST /api/med-order/receipt — فیش کارت به کارتِ «سفارش مستقل دارو» (PH-…)
 * بیمار بعد از واریز مبلغ به کارت اختصاصی داروخانه، عکس رسید + شماره رسید را همین‌جا می‌فرستد؛
 * ادمین در پنل «سفارش دارو» رسید را می‌بیند و تایید می‌کند (paymentStatus = paid).
 * body: multipart { code: PH-XXXXXX, receipt: File, tracking: شماره رسید واریز (فقط رقم) }
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(`med-receipt:${requestIp(req)}`, 8, 60000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "درخواست‌های بیش از حد؛ کمی بعد دوباره تلاش کنید" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const form = await req.formData();
    const code = String(form.get("code") ?? "").trim().toUpperCase();
    const file = form.get("receipt");
    const tracking = normalizeTracking(String(form.get("tracking") ?? ""));

    if (!code) {
      return NextResponse.json({ error: "کد رهگیری سفارش الزامی است" }, { status: 400 });
    }

    const order = await db.medRequest.findUnique({ where: { code } });
    if (!order) {
      return NextResponse.json({ error: "سفارشی با این کد رهگیری پیدا نشد" }, { status: 404 });
    }
    if (order.paymentMethod !== "card") {
      return NextResponse.json(
        { error: "روش پرداخت این سفارش کارت به کارت نیست؛ فیش فقط برای روش کارت به کارت است" },
        { status: 400 }
      );
    }
    if (order.status === "cancelled") {
      return NextResponse.json({ error: "این سفارش لغو شده است" }, { status: 400 });
    }
    if (order.paymentStatus === "paid") {
      return NextResponse.json({ error: "پرداخت این سفارش قبلاً تایید شده است" }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "عکس رسید انتقال وجه را انتخاب کنید" }, { status: 400 });
    }
    if (file.size > MAX_PRESCRIPTION_FILE_SIZE) {
      return NextResponse.json({ error: "حجم عکس رسید حداکثر ۸ مگابایت است" }, { status: 400 });
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return NextResponse.json({ error: "فقط عکس رسید (JPG / PNG / WebP) پذیرفته می‌شود" }, { status: 415 });
    }
    if (!tracking) {
      return NextResponse.json(
        { error: "شماره رسید فیش واریزی الزامی است (حداقل ۴ رقم — فقط عدد)" },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const updated = await db.medRequest.update({
      where: { id: order.id },
      data: {
        receiptStatus: "uploaded",
        receiptTracking: tracking,
        receiptName: file.name.slice(0, 160) || "fish-vardiz",
        receiptMime: file.type,
        receiptSize: file.size,
        receiptData: bytes,
      },
    });

    /* اعلان زنگوله بیمار — فیش سفارش مستقل ثبت شد */
    await createPatientNotification({
      patientId: updated.patientId,
      kind: "order_paid",
      title: "فیش واریز سفارش دارو دریافت شد",
      body: "رسید شما برای بررسی و تایید به مدیریت داروخانه ارسال شد؛ به‌زودی نتیجه اعلام می‌شود.",
    });

    return NextResponse.json({
      ok: true,
      receipt: {
        status: updated.receiptStatus,
        name: updated.receiptName,
        size: updated.receiptSize,
        tracking: updated.receiptTracking,
      },
    });
  } catch (error) {
    console.error("POST /api/med-order/receipt error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری فیش. دوباره تلاش کنید." }, { status: 500 });
  }
}
