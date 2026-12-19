import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionPatient } from "@/lib/auth";
import {
  serializeMedRequest,
  generateMedRequestCode,
  isValidPrescriptionMime,
  MAX_PRESCRIPTION_FILE_SIZE,
  type MedItem,
} from "@/lib/med-order";
import { createPatientNotification } from "@/lib/notifications";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { notifySiteEvent } from "@/lib/notify-all";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function toLatinDigits(s: string): string {
  return String(s).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
}

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

/**
 * POST /api/med-order — ثبت «سفارش مستقل دارو» بدون ویزیت (multipart)
 * فیلدها: phone, fullName, gender, age, recipientType, recipientName,
 *   recipientNationalId, recipientPhone, recipientGender, recipientInsurance,
 *   hasPrescription, prescriptionType, prescriptionCode, items (JSON),
 *   insuranceName, notes, address, paymentMethod (cash|card) + فایل prescriptionFile (نسخه کاغذی)
 * پرداخت: فقط دو روش — cash (کارتخوان در محل) و card (کارت به کارت + فیش اختصاصی داروخانه)؛
 * فیش کارت به کارت جداگانه در /api/med-order/receipt ارسال می‌شود و ادمین تایید می‌کند.
 */
export async function POST(req: NextRequest) {
    /* مورد ۶ب — محدودسازی نرخ درخواست جلوی حملات brute-force */
    const rl = rateLimit(`med-order:${requestIp(req)}`, 8, 60000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "درخواست‌های بیش از حد؛ کمی بعد دوباره تلاش کنید" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

  try {
    const form = await req.formData();

    /* ---------- سفارش‌دهنده ---------- */
    const phone = toLatinDigits(clean(form.get("phone"), 20));
    const fullName = clean(form.get("fullName"), 80);
    const gender = clean(form.get("gender"), 10);
    const age = Number(toLatinDigits(clean(form.get("age"), 3)));

    if (!/^09\d{9}$/.test(phone)) {
      return NextResponse.json(
        { error: "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود" },
        { status: 400 }
      );
    }
    if (fullName.length < 3) {
      return NextResponse.json({ error: "نام و نام خانوادگی را کامل وارد کنید" }, { status: 400 });
    }
    if (gender !== "مرد" && gender !== "زن") {
      return NextResponse.json({ error: "جنسیت را انتخاب کنید" }, { status: 400 });
    }
    if (!Number.isFinite(age) || age < 1 || age > 120) {
      return NextResponse.json({ error: "سن را بین ۱ تا ۱۲۰ وارد کنید" }, { status: 400 });
    }

    /* ---------- گیرنده سفارش ---------- */
    const recipientType = clean(form.get("recipientType"), 10) === "other" ? "other" : "self";
    let recipientName: string | null = null;
    let recipientNationalId: string | null = null;
    let recipientPhone: string | null = null;
    let recipientGender: string | null = null;
    let recipientInsurance: string | null = null;

    if (recipientType === "other") {
      recipientName = clean(form.get("recipientName"), 80);
      recipientNationalId = toLatinDigits(clean(form.get("recipientNationalId"), 15));
      recipientPhone = toLatinDigits(clean(form.get("recipientPhone"), 20));
      recipientGender = clean(form.get("recipientGender"), 10);
      recipientInsurance = clean(form.get("recipientInsurance"), 40);

      if (recipientName.length < 3) {
        return NextResponse.json({ error: "نام و نام خانوادگی گیرنده را کامل وارد کنید" }, { status: 400 });
      }
      if (!/^\d{10}$/.test(recipientNationalId)) {
        return NextResponse.json({ error: "کد ملی گیرنده باید ۱۰ رقم باشد" }, { status: 400 });
      }
      if (!/^09\d{9}$/.test(recipientPhone)) {
        return NextResponse.json(
          { error: "شماره همراه گیرنده باید ۱۱ رقم و با ۰۹ شروع شود" },
          { status: 400 }
        );
      }
      if (recipientGender !== "مرد" && recipientGender !== "زن") {
        return NextResponse.json({ error: "جنسیت گیرنده را انتخاب کنید" }, { status: 400 });
      }
    }

    /* ---------- نسخه یا لیست دارو ---------- */
    const hasPrescription = clean(form.get("hasPrescription"), 5) === "true";
    let prescriptionType: string | null = null;
    let prescriptionCode: string | null = null;
    let prescriptionFileName: string | null = null;
    let prescriptionFileMime: string | null = null;
    let prescriptionFileSize: number | null = null;
    let prescriptionFileData: Buffer | null = null;
    let items: MedItem[] = [];

    if (hasPrescription) {
      prescriptionType = clean(form.get("prescriptionType"), 12);
      if (prescriptionType !== "electronic" && prescriptionType !== "paper") {
        return NextResponse.json({ error: "نوع نسخه را انتخاب کنید" }, { status: 400 });
      }
      if (prescriptionType === "electronic") {
        prescriptionCode = toLatinDigits(clean(form.get("prescriptionCode"), 8));
        if (!/^\d{5}$/.test(prescriptionCode)) {
          return NextResponse.json(
            { error: "کد رهگیری نسخه الکترونیک دقیقاً ۵ رقم است؛ همان عددی که پزشک روی نسخه نوشته" },
            { status: 400 }
          );
        }
      } else {
        const file = form.get("prescriptionFile");
        if (!(file instanceof File) || file.size === 0) {
          return NextResponse.json({ error: "فایل نسخه کاغذی را بارگذاری کنید" }, { status: 400 });
        }
        if (file.size > MAX_PRESCRIPTION_FILE_SIZE) {
          return NextResponse.json({ error: "حجم فایل نسخه باید کمتر از ۸ مگابایت باشد" }, { status: 400 });
        }
        if (!isValidPrescriptionMime(file.type)) {
          return NextResponse.json(
            { error: "فقط تصویر (JPG/PNG/WebP) یا فایل PDF پذیرفته می‌شود" },
            { status: 400 }
          );
        }
        prescriptionFileName = file.name.slice(0, 160);
        prescriptionFileMime = file.type;
        prescriptionFileSize = file.size;
        prescriptionFileData = Buffer.from(await file.arrayBuffer());
      }
    } else {
      /* بدون نسخه — لیست دستی داروها الزامی است */
      try {
        const parsed = JSON.parse(clean(form.get("items"), 4000) || "[]") as unknown;
        if (Array.isArray(parsed)) {
          items = parsed
            .filter(
              (it): it is MedItem =>
                !!it && typeof (it as MedItem).name === "string" && String((it as MedItem).name).trim().length > 1
            )
            .slice(0, 20)
            .map((it) => ({
              name: String(it.name).trim().slice(0, 120),
              type: String(it.type ?? "").trim().slice(0, 40),
              qty: Math.min(99, Math.max(1, Number(toLatinDigits(String(it.qty))) || 1)),
            }));
        }
      } catch {
        items = [];
      }
      if (items.length === 0) {
        return NextResponse.json(
          { error: "حداقل یک دارو به لیست سفارش اضافه کنید" },
          { status: 400 }
        );
      }
    }

    /* ---------- بیمه، توضیحات و آدرس ---------- */
    const insuranceName = clean(form.get("insuranceName"), 40) || null;
    const notes = clean(form.get("notes"), 300) || null;
    const address = clean(form.get("address"), 400);
    /* روش پرداخت — فقط دو روش مجاز؛ هر مقدار دیگر به «در محل» نگاشت می‌شود */
    const paymentMethod = clean(form.get("paymentMethod"), 6) === "card" ? "card" : "cash";

    if (address.length < 10) {
      return NextResponse.json({ error: "نشانی کامل محل تحویل را وارد کنید" }, { status: 400 });
    }

    /* اتصال به حساب بیمار (برای زنگوله اعلان) — نشست فعال یا حساب با همین موبایل */
    const sessionPatient = await getSessionPatient();
    const linkedPatient =
      sessionPatient ??
      (await db.patient.findUnique({ where: { phone }, select: { id: true } }));

    /* کد رهگیری یکتا */
    const code = await generateMedRequestCode(async (c) =>
      Boolean(await db.medRequest.findUnique({ where: { code: c }, select: { id: true } }))
    );

    const created = await db.medRequest.create({
      data: {
        code,
        phone,
        fullName,
        gender,
        age,
        recipientType,
        recipientName,
        recipientNationalId,
        recipientPhone,
        recipientGender,
        recipientInsurance,
        hasPrescription,
        prescriptionType,
        prescriptionCode,
        prescriptionFileName,
        prescriptionFileMime,
        prescriptionFileSize,
        prescriptionFileData: prescriptionFileData ? new Uint8Array(prescriptionFileData) : null,
        items: JSON.stringify(items),
        insuranceName,
        notes,
        address,
        paymentMethod,
        status: "placed",
        patientId: linkedPatient?.id ?? null,
      },
    });

    /* اعلان زنگوله بیمار — درخواست دارو ثبت شد */
    await createPatientNotification({
      patientId: created.patientId,
      kind: "order_placed",
      title: "درخواست سفارش دارو ثبت شد",
      body: `کد رهگیری مرسوله: ${code} — روند بررسی، آماده‌سازی و ارسال را می‌توانید زنده دنبال کنید.`,
    });

    /* پل بله/تلگرام — سفارش دارو جدید برای مدیر */
    void notifySiteEvent({
      kind: "medOrder",
      title: "سفارش جدید دارو ثبت شد",
      lines: [`نام: ${created.fullName}`, `موبایل: ${created.phone}`, `کد رهگیری: ${created.code}`],
    });

    return NextResponse.json(
      { order: serializeMedRequest(created), paymentMethod: created.paymentMethod },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/med-order error:", error);
    return NextResponse.json({ error: "خطا در ثبت درخواست دارو. دوباره تلاش کنید." }, { status: 500 });
  }
}

/**
 * GET /api/med-order?code=PH-XXXXXX — پیگیری مستقل درخواست دارو با کد رهگیری
 */
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code")?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "کد رهگیری مرسوله را وارد کنید" }, { status: 400 });
    }
    const found = await db.medRequest.findUnique({ where: { code } });
    if (!found) {
      return NextResponse.json({ error: "درخواستی با این کد رهگیری پیدا نشد" }, { status: 404 });
    }
    return NextResponse.json({ order: serializeMedRequest(found) });
  } catch (error) {
    console.error("GET /api/med-order error:", error);
    return NextResponse.json({ error: "خطا در پیگیری درخواست" }, { status: 500 });
  }
}
