import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidPrescriptionMime, MAX_PRESCRIPTION_FILE_SIZE } from "@/lib/med-order";
import { createPatientNotification } from "@/lib/notifications";

/**
 * POST /api/pharmacy/orders/receipt — مورد ۲: آپلود فیش کارت به کارت
 * بیمار بعد از تایید داروخانه و واریز مبلغ به شماره کارت اعلامی، فیش را بارگذاری می‌کند.
 * body: multipart { code: RX-XXXXXX, receipt: File }
 *  - فرمت مجاز: JPG / PNG / WebP / PDF — حداکثر ۸ مگابایت
 *  - بعد از آپلود: receiptStatus = "uploaded" و اعلان به بیمار ثبت می‌شود
 */
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const code = String(form.get("code") ?? "").trim().toUpperCase();
    const file = form.get("receipt");

    if (!code) {
      return NextResponse.json({ error: "کد رهگیری سفارش الزامی است" }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "فایل فیش را انتخاب کنید" }, { status: 400 });
    }
    if (file.size > MAX_PRESCRIPTION_FILE_SIZE) {
      return NextResponse.json({ error: "حجم فایل فیش حداکثر ۸ مگابایت است" }, { status: 400 });
    }
    if (!isValidPrescriptionMime(file.type)) {
      return NextResponse.json({ error: "فقط تصویر (JPG/PNG/WebP) یا فایل PDF پذیرفته می‌شود" }, { status: 400 });
    }

    const order = await db.medicineOrder.findUnique({ where: { code } });
    if (!order) {
      return NextResponse.json({ error: "سفارشی با این کد پیدا نشد" }, { status: 404 });
    }
    if (order.paymentMethod !== "card" && order.paymentMethod !== "online") {
      return NextResponse.json({ error: "روش پرداخت این سفارش کارت به کارت نیست؛ فیش فقط برای روش کارت به کارت است" }, { status: 400 });
    }
    if (order.status === "cancelled") {
      return NextResponse.json({ error: "این سفارش لغو شده است" }, { status: 400 });
    }
    if (order.paymentStatus === "paid") {
      return NextResponse.json({ error: "پرداخت این سفارش قبلاً ثبت شده است" }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const updated = await db.medicineOrder.update({
      where: { id: order.id },
      data: {
        receiptStatus: "uploaded",
        receiptName: file.name.slice(0, 160) || "fish-vardiz",
        receiptMime: file.type,
        receiptSize: file.size,
        receiptData: bytes,
      },
    });

    /* اعلان زنگوله بیمار — فیش ثبت شد */
    await createPatientNotification({
      patientId: updated.patientId,
      recordId: updated.recordId,
      kind: "order_paid",
      title: "فیش واریز شما دریافت شد",
      body: "فیش کارت به کارت شما ثبت شد و برای بررسی و تایید داروخانه ارسال گردید.",
    });

    return NextResponse.json({
      ok: true,
      receipt: { status: updated.receiptStatus, name: updated.receiptName, size: updated.receiptSize },
    });
  } catch (error) {
    console.error("POST /api/pharmacy/orders/receipt error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری فیش. دوباره تلاش کنید." }, { status: 500 });
  }
}
