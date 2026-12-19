import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPatient } from "@/lib/auth";
import { serializeOrder, type OrderItem } from "@/lib/pharmacy";
import { toLatinDigits } from "@/lib/clinics";
import { createPatientNotification } from "@/lib/notifications";
import { getPharmacyPayConfig } from "@/lib/visit-pay";

const MAX_ITEMS = 20;

/** کد یکتای سفارش دارو */
async function generateOrderCode(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const candidate = `RX-${suffix}`;
    const exists = await db.medicineOrder.findUnique({ where: { code: candidate } });
    if (!exists) return candidate;
  }
  return `RX-${Date.now().toString(36).toUpperCase()}`;
}

/**
 * POST /api/pharmacy/orders
 * سفارش آنلاین دارو بر اساس کد ویزیت (نسخه پزشک باید ثبت شده باشد).
 * body: { code, address, phone, paymentMethod: "card"|"cash", note?, otc?: string }
 *  - فقط دو روش پرداخت دارو داریم: «در محل با کارتخوان» و «کارت به کارت + ارسال فیش»
 *    (مقدار قدیمی online هم به کارت به کارت نگاشت می‌شود).
 *  - اقلام دارو از خط‌های نسخه پزشک ساخته می‌شود (هر خط یک قلم) تا چیزی از خود بیمار اضافه نشود.
 *  - بیمار می‌تواند داروهای متفرقه (OTC) هم اضافه کند؛ این اقلام «جدای از نسخه» و با برچسب OTC
 *    در پنل مدیریت نمایش داده می‌شوند تا با داروهای نسخه قاطی نشوند.
 *  - اگر سفارش این ویزیت قبلاً «تحویل شده» باشد، سفارش جدید ممنوع است؛
 *    برای سفارش مجدد، نسخه جدید پزشک لازم است.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code ?? "").trim().toUpperCase();
    const address = String(body.address ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const note = String(body.note ?? "").trim() || null;
    /* مورد ۲: فقط دو روش پرداخت — cash (کارتخوان در محل) و card (کارت به کارت) */
    const paymentMethod = String(body.paymentMethod ?? "cash") === "card" || String(body.paymentMethod ?? "cash") === "online" ? "card" : "cash";
    /* داروهای متفرقه (OTC) — هر خط یک قلم؛ اختیاری */
    const otcRaw = String(body.otc ?? "").trim();

    if (!code) {
      return NextResponse.json({ error: "کد ویزیت الزامی است" }, { status: 400 });
    }
    if (address.length < 10) {
      return NextResponse.json({ error: "نشانی کامل پستی را وارد کنید" }, { status: 400 });
    }
    if (!/^0\d{10}$/.test(phone)) {
      return NextResponse.json({ error: "شماره موبایل باید ۱۱ رقم و با ۰ شروع شود" }, { status: 400 });
    }

    const record = await db.patientRecord.findUnique({ where: { code } });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }
    if (!record.prescription || !record.prescription.trim()) {
      return NextResponse.json(
        { error: "هنوز نسخه پزشک روی این پرونده ثبت نشده است؛ پس از ویزیت و ثبت نسخه می‌توانید دارو سفارش دهید" },
        { status: 400 }
      );
    }

    /* اقلام از نسخه پزشک: هر خط غیرخالی یک قلم دارو.
       اگر پزشک با سازنده نسخه «تعداد: N» نوشته باشد، تعداد هم استخراج می‌شود */
    const items: OrderItem[] = record.prescription
      .split("\n")
      .map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim())
      .filter((l) => l.length > 1)
      .slice(0, MAX_ITEMS)
      .map((name) => {
        const qtyMatch = name.match(/تعداد\s*:?\s*([۰-۹0-9]+)/);
        const qty = qtyMatch ? Math.min(99, Math.max(1, Number(toLatinDigits(qtyMatch[1])) || 1)) : 1;
        return { name: name.slice(0, 120), qty };
      });
    if (items.length === 0) {
      return NextResponse.json(
        { error: "نسخه قابل پردازش نیست؛ از پزشک بخواهید اقلام را در خط‌های جدا ثبت کند" },
        { status: 400 }
      );
    }

    /* اقلام OTC: حداکثر ۸ قلم، هر کدام حداکثر ۱۲۰ کاراکتر */
    const otcItems: OrderItem[] = otcRaw
      .split("\n")
      .map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim())
      .filter((l) => l.length > 1)
      .slice(0, 8)
      .map((name) => ({ name: name.slice(0, 120), qty: 1 }));

    /* جلوگیری از سفارش تکراری فعال برای همان پرونده */
    const openOrder = await db.medicineOrder.findFirst({
      where: {
        recordId: record.id,
        status: { in: ["placed", "reviewing", "packing", "delivering"] },
      },
    });
    if (openOrder) {
      return NextResponse.json(
        { error: "برای این ویزیت یک سفارش در جریان وجود دارد", order: serializeOrder(openOrder) },
        { status: 409 }
      );
    }

    /* مورد ۳: اگر سفارش این ویزیت قبلاً تحویل شده است، سفارش مجدد ممنوع است؛
       برای سفارش دارو دوباره، نسخه جدید پزشک لازم است. */
    const deliveredOrder = await db.medicineOrder.findFirst({
      where: { recordId: record.id, status: "delivered" },
      select: { code: true },
    });
    if (deliveredOrder) {
      return NextResponse.json(
        { error: "سفارش داروی این ویزیت قبلاً تحویل شده است؛ برای سفارش مجدد، ابتدا پزشک باید نسخه جدید صادر کند (ویزیت جدید)." },
        { status: 409 }
      );
    }

    const sessionPatient = await getSessionPatient();
    const orderCode = await generateOrderCode();

    const order = await db.medicineOrder.create({
      data: {
        code: orderCode,
        recordId: record.id,
        patientId: sessionPatient?.id ?? record.patientId ?? null,
        items: JSON.stringify(items),
        otcItems: JSON.stringify(otcItems),
        deliveryAddress: address.slice(0, 400),
        phone,
        note: note?.slice(0, 300) ?? null,
        paymentMethod,
        paymentStatus: "unpaid",
        status: "placed",
      },
    });

    /* اعلان زنگوله بیمار — سفارش ثبت شد */
    await createPatientNotification({
      patientId: order.patientId,
      recordId: record.id,
      kind: "order_placed",
      title: "سفارش دارو با موفقیت ثبت شد",
      body: `کد رهگیری مرسوله: ${orderCode} — روند آماده‌سازی و ارسال را زنده دنبال کنید.`,
    });

    return NextResponse.json({ order: serializeOrder(order) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/pharmacy/orders error:", error);
    return NextResponse.json({ error: "خطا در ثبت سفارش دارو. دوباره تلاش کنید." }, { status: 500 });
  }
}

/**
 * GET /api/pharmacy/orders?code=DR247-XXXXXX
 * فهرست سفارش‌های داروی یک پرونده (با کلید ویزیت — همان کلید پیگیری پرونده)
 * + شماره کارت داروخانه برای روش پرداخت «کارت به کارت» (مورد ۲)
 */
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code")?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "کد ویزیت الزامی است" }, { status: 400 });
    }
    const record = await db.patientRecord.findUnique({
      where: { code },
      include: { medicineOrders: { orderBy: { createdAt: "desc" } } },
    });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }
    /* شماره کارت اختصاصی داروخانه که ادمین در پنل ثبت کرده — برای نمایش به بیمار در روش کارت به کارت
       (کارت داروخانه جدای کارت ویزیت است؛ رمزنگاری‌شده در حالت سکون و این‌جا رمزگشایی می‌شود) */
    const pharmacyPay = await getPharmacyPayConfig();
    return NextResponse.json({
      orders: record.medicineOrders.map((o) => serializeOrder(o)),
      prescription: record.prescription,
      pharmacyCard: pharmacyPay.cardNumber,
      pharmacyCardHolder: pharmacyPay.holderName,
    });
  } catch (error) {
    console.error("GET /api/pharmacy/orders error:", error);
    return NextResponse.json({ error: "خطا در دریافت سفارش‌ها" }, { status: 500 });
  }
}
