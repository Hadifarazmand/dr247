import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { llmChat, TRIAGE_SYSTEM_PROMPT, extractJson } from "@/lib/ai";
import { generateUniqueCode, parseConversation } from "@/lib/patients";
import { getSessionPatient } from "@/lib/auth";
import { toLatinDigits } from "@/lib/clinics";
import { normalizePhone } from "@/lib/phone";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { retrieveClinicalRAG, buildClinicalContext } from "@/lib/rag/retriever";
import { localFirstReply } from "@/lib/triage-fallback";
import { resolveSuggestions } from "@/lib/question-matcher";
import { CONSENT_REQUIRED_ERROR, CONSENT_VERSION } from "@/lib/consent";
import { createDoctorNotification } from "@/lib/notifications";
import { PAY_STATUS, visitPaymentRequired } from "@/lib/visit-pay";
import { DEFAULT_ONLINE_VISIT_RATE } from "@/lib/payments";
import { createPatientNotification } from "@/lib/notifications";
import { notifySiteEvent, notifyDoctorEvent } from "@/lib/notify-all";

const VALID_INSURANCE = ["تامین اجتماعی", "خدمات درمانی (کارمندان)", "نیروهای مسلح", "فاقد بیمه"];

/** مبلغ ویزیت از نرخ پزشک — بدون وابستگی حلقه‌واردات */
async function resolveVisitAmountFor(doctorId: string | null): Promise<number> {
  if (doctorId) {
    const doc = await db.doctor.findUnique({ where: { id: doctorId }, select: { visitRate: true } });
    if (doc?.visitRate && doc.visitRate > 0) return doc.visitRate;
  }
  return DEFAULT_ONLINE_VISIT_RATE;
}

/** خروجی مدل ممکن است JSON باشد؛ reply و suggestions را جدا می‌کنیم */
function parseAssistantOutput(raw: string): { reply: string; suggestions: string[] } {
  const parsed = extractJson<{ reply?: string; suggestions?: string[] }>(raw);
  if (parsed && typeof parsed.reply === "string" && parsed.reply.trim()) {
    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .filter((s) => typeof s === "string")
          .map((s) => s.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 3)
      : [];
    return { reply: parsed.reply.trim(), suggestions };
  }
  return { reply: raw.trim(), suggestions: [] };
}

export async function POST(req: NextRequest) {
    /* مورد ۶ب — محدودسازی نرخ درخواست جلوی حملات brute-force */
    const rl = rateLimit(`triage:start:${requestIp(req)}`, 12, 60000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "درخواست‌های بیش از حد؛ کمی بعد دوباره تلاش کنید" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

  try {
    const body = await req.json();
    const fullName = String(body.fullName ?? "").trim();
    const age = Number(body.age);
    const gender = String(body.gender ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const complaint = String(body.complaint ?? "").trim();
    const insurance = String(body.insurance ?? "").trim();
    const nationalId = toLatinDigits(String(body.nationalId ?? "").trim());
    const doctorSlug = String(body.doctorSlug ?? "").trim() || null;
    const clinicCode = String(body.clinicCode ?? "").trim().toUpperCase() || null;
    /* مورد ۵ — تفکیک «پیش ویزیت حضوری» از «ویزیت آنلاین غیرحضوری»:
       بیمارِ از لیست پزشکان/صفحه اصلی/پذیرش هوشمند = inperson
       بیمارِ از منوی ویزیت آنلاین = online */
    const rawVisitKind = String(body.visitKind ?? "").trim();
    const visitKind = rawVisitKind === "online" || rawVisitKind === "inperson" ? rawVisitKind : "inperson";

    if (!fullName || fullName.length < 3) {
      return NextResponse.json({ error: "نام و نام خانوادگی را کامل وارد کنید" }, { status: 400 });
    }
    if (!VALID_INSURANCE.includes(insurance)) {
      return NextResponse.json({ error: "بیمه را از فهرست انتخاب کنید" }, { status: 400 });
    }
    if (!/^\d{10}$/.test(nationalId)) {
      return NextResponse.json({ error: "کد ملی باید دقیقاً ۱۰ رقم باشد" }, { status: 400 });
    }
    if (!Number.isFinite(age) || age < 0 || age > 120) {
      return NextResponse.json({ error: "سن معتبر وارد کنید" }, { status: 400 });
    }
    if (gender !== "مرد" && gender !== "زن") {
      return NextResponse.json({ error: "جنسیت فقط مرد یا زن است" }, { status: 400 });
    }
    if (!complaint || complaint.length < 3) {
      return NextResponse.json({ error: "شرح مشکل خود را بنویسید" }, { status: 400 });
    }
    /* رضایت‌نامه آگاهانه — بدون پذیرش صریح، هیچ پرونده ویزیت ساخته نمی‌شود؛
       این الزام سمت سرور است و دور زدن گیت فرانت‌اند را مسدود می‌کند */
    const consentAccepted = body.consentAccepted === true;
    const consentVersion = String(body.consentVersion ?? "").trim() || CONSENT_VERSION;
    if (!consentAccepted) {
      return NextResponse.json({ error: CONSENT_REQUIRED_ERROR }, { status: 400 });
    }

    /* گیت پرداخت حق ویزیت — رسید واریز باید قبل از پذیرش ثبت شده باشد؛
       توکن رسید از گام نخست پذیرش (صفحه پرداخت) می‌آید. بدون رسید هیچ پرونده‌ای ساخته نمی‌شود */
    const paymentReceiptId = String(body.paymentReceiptId ?? "").trim();
    if (await visitPaymentRequired()) {
      if (!paymentReceiptId) {
        return NextResponse.json(
          { error: "برای شروع پذیرش، ابتدا فیش واریز حق ویزیت را در مرحله پرداخت ثبت کنید" },
          { status: 400 }
        );
      }
    }

    /* مورد ۱ — شماره تماس برای همه ویزیت‌ها (آنلاین و حضوری) الزامی است؛
       بدون موبایل معتبر هیچ پرونده‌ای ساخته نمی‌شود (اعتبارسنجی سمت سرور) */
    const normalizedPhone = phone ? normalizePhone(phone) : null;
    if (!normalizedPhone) {
      return NextResponse.json(
        { error: "شماره موبایل ۱۱ رقمی معتبر (۰۹…) برای تکمیل پذیرش الزامی است" },
        { status: 400 }
      );
    }

    /* resolve target doctor / clinic */
    let doctorId: string | null = null;
    let source = "online";
    let finalVisitKind = visitKind;
    let finalClinicCode: string | null = null;

    if (doctorSlug) {
      const doctor = await db.doctor.findUnique({ where: { slug: doctorSlug } });
      if (!doctor) {
        return NextResponse.json({ error: "پزشک مورد نظر یافت نشد" }, { status: 404 });
      }
      doctorId = doctor.id;
      source = "online";
    } else if (clinicCode) {
      const clinic = await db.doctor.findFirst({ where: { clinicCode } });
      if (!clinic) {
        return NextResponse.json({ error: "کد درمانگاه معتبر نیست" }, { status: 404 });
      }
      source = "clinic";
      finalClinicCode = clinicCode;
      doctorId = null;
      /* پذیرش از کد درمانگاه همیشه پیش‌ویزیت حضوری است */
      finalVisitKind = "inperson";
    } else {
      /* پذیرش مستقیم از صفحه اصلی (بدون پزشک و بدون کد درمانگاه) = پیش‌ویزیت حضوری */
      finalVisitKind = "inperson";
    }

    const code = await generateUniqueCode();

    /* Auto-link the record to the logged-in patient account (if any) */
    const sessionPatient = await getSessionPatient();

    /* گیت پرداخت — اعتبارسنجی توکن رسید و محاسبه مبلغ ویزیت از نرخ پزشک */
    let linkedReceiptId: string | null = null;
    let payAmount: number | null = null;
    if (paymentReceiptId) {
      const receipt = await db.paymentReceipt.findUnique({ where: { id: paymentReceiptId } });
      if (!receipt) {
        return NextResponse.json(
          { error: "فیش واریز یافت نشد؛ لطفاً در مرحله پرداخت دوباره رسید را ثبت کنید" },
          { status: 400 }
        );
      }
      if (receipt.recordId) {
        return NextResponse.json(
          { error: "این فیش قبلاً به پرونده‌ای وصل شده است؛ لطفاً رسید جدیدی ثبت کنید" },
          { status: 400 }
        );
      }
      linkedReceiptId = receipt.id;
    }

    const record = await db.patientRecord.create({
      data: {
        code,
        fullName,
        age: Math.round(age),
        gender,
        phone: normalizedPhone,
        insurance,
        nationalId,
        complaint,
        doctorId,
        source,
        visitKind: finalVisitKind,
        clinicCode: finalClinicCode,
        patientId: sessionPatient?.id ?? null,
        status: "waiting",
        severity: "pending",
        conversation: "[]",
        /* ثبت پذیرش رضایت‌نامه آگاهانه همراه با نسخه سند و زمان دقیق */
        consentVersion,
        consentAcceptedAt: new Date(),
        /* گیت پرداخت — پرونده با رسید ثبت‌شده ساخته می‌شود و در انتظار بررسی ادمین است */
        payStatus: linkedReceiptId ? PAY_STATUS.submitted : PAY_STATUS.unpaid,
      },
    });

    /* اعلان لحظه‌ای پنل پزشک — پذیرش جدید با انتخاب همین پزشک ثبت شد */
    if (doctorId) {
      await createDoctorNotification({
        doctorId,
        kind: "record_assigned",
        title: "پذیرش جدید ثبت شد",
        body: `${fullName} • کد پیگیری ${record.code} • شرح‌حال هوشمند آمادهٔ بررسی است`,
      }).catch(() => {});
    }

    /* پل بله/تلگرام — پذیرش جدید برای مدیر */
    void notifySiteEvent({
      kind: "visit",
      title: finalVisitKind === "inperson" ? "پذیرش حضوری جدید ثبت شد" : "درخواست ویزیت آنلاین جدید",
      lines: [
        `نام: ${fullName}`,
        `سن/جنسیت: ${Math.round(age)} سال • ${gender}`,
        `موبایل: ${normalizedPhone}`,
        `کد پیگیری: ${record.code}`,
        `شکایت: ${complaint.slice(0, 90)}`,
      ],
    });

    /* پل بله/تلگرام شخصی پزشک — مورد ۱ کاربر: هر ویزیتی که برای یک پزشک ثبت
       شود، پیام جداگانه در ربات خودِ همان پزشک (بله/تلگرام) فرستاده می‌شود؛
       فقط وقتی پزشک آن را از پنل خودش فعال کرده باشد — fire-and-forget */
    if (doctorId) {
      void (async () => {
        try {
          const doc = await db.doctor.findUnique({
            where: { id: doctorId },
            select: { name: true },
          });
          await notifyDoctorEvent(doctorId, {
            kind: "visit",
            doctorName: doc?.name ?? "",
            title: finalVisitKind === "inperson" ? "پذیرش حضوری جدید ثبت شد" : "درخواست ویزیت آنلاین جدید",
            lines: [
              `نام بیمار: ${fullName}`,
              `سن/جنسیت: ${Math.round(age)} سال • ${gender}`,
              `موبایل: ${normalizedPhone}`,
              `کد پیگیری: ${record.code}`,
              `شکایت: ${complaint.slice(0, 90)}`,
            ],
          });
        } catch {
          /* اعلان پزشک هرگز روند اصلی را نمی‌شکند */
        }
      })();
    }

    /* اتصال رسید ثبت‌شده در گام پرداخت به پرونده + ثبت مبلغ از نرخ پزشک */
    if (linkedReceiptId) {
      payAmount = await resolveVisitAmountFor(doctorId);
      await db.paymentReceipt
        .update({ where: { id: linkedReceiptId }, data: { recordId: record.id, amount: payAmount } })
        .catch(() => {});
      await db.patientRecord
        .update({ where: { id: record.id }, data: { payAmount } })
        .catch(() => {});
      await createPatientNotification({
        patientId: record.patientId,
        recordId: record.id,
        kind: "payment_submitted",
        title: "فیش واریز شما دریافت شد",
        body: "رسید شما برای بررسی به مدیریت ارسال شد؛ به‌زودی نتیجه به شما اعلام می‌شود.",
      });
    }

    /* ---------- RAG بالینی: بازیابی پروتکل شرح‌حال مرتبط با شکایت ---------- */
    const clinicalHits = retrieveClinicalRAG(complaint, 2);
    const clinicalContext = buildClinicalContext(clinicalHits);

    /* First AI message based on the chief complaint */
    const meta = `بیمار تازه وارد شد.
نام: ${fullName}
سن: ${age} | جنسیت: ${gender}
بیمه: ${insurance}
شکایت اصلی بیمار: «${complaint}»

توجه: تمام سؤال‌های شما باید فقط درباره همین شکایت اصلی و علائم مرتبط با آن باشد؛ درباره هیچ موضوع ناهم‌مرتبطی سؤال نپرس.
با توجه به شکایت بالا، اولین و مهم‌ترین سؤال بالینی را از بیمار بپرس. قبل از سؤال یک جمله خوش‌آمد و همدلی کوتاه بگو.`;

    /* پرامپت سیستم این مکالمه = پرامپت پایه + پروتکل بازیابی‌شده از پایگاه دانش */
    const systemPrompt = clinicalContext
      ? `${TRIAGE_SYSTEM_PROMPT}

پروتکل پرسشگری مرتبط با این شکایت (از پایگاه دانش دکتر ۲۴۷ — چک‌لیست تو برای پوشش کامل شرح‌حال):
${clinicalContext}
از این چک‌لیست فقط برای انتخاب سؤال بعدی و بررسی علامت‌های خطر استفاده کن و سؤال را با زبان طبیعی خودت بپرس.`
      : TRIAGE_SYSTEM_PROMPT;

    let firstReply: string;
    let suggestions: string[] = [];
    let kind: string | null = null;
    let finished = false;
    let mode: "ai" | "local" = "ai";
    try {
      const raw = await llmChat(systemPrompt, [{ role: "user", content: meta }], 1, {
        temperature: 0.7,
      });
      const parsed = parseAssistantOutput(raw);
      firstReply = parsed.reply;
      /* اعتبارسنجی پیشنهادها با طبقه‌بند مرکزی — پیشنهاد بی‌ربط حذف می‌شود */
      const resolved = resolveSuggestions(firstReply, parsed.suggestions);
      suggestions = resolved.suggestions;
      kind = resolved.kind;
      finished = resolved.finished;
    } catch {
      /* سرویس AI در دسترس نیست → خوش‌آمد محلی متناسب با شکایت */
      mode = "local";
      firstReply = localFirstReply(fullName, complaint);
      const resolved = resolveSuggestions(firstReply, []);
      suggestions = resolved.suggestions;
      kind = resolved.kind;
      finished = resolved.finished;
    }

    const conversation = [
      { role: "user" as const, content: complaint, ts: Date.now() - 1000 },
      { role: "assistant" as const, content: firstReply, ts: Date.now() },
    ];

    await db.patientRecord.update({
      where: { id: record.id },
      data: { conversation: JSON.stringify(conversation) },
    });

    return NextResponse.json({
      code: record.code,
      messages: parseConversation(JSON.stringify(conversation)),
      suggestions,
      mode,
      questionKind: kind,
      finished,
      payStatus: record.payStatus,
    });
  } catch (error) {
    console.error("POST /api/triage/start error:", error);
    return NextResponse.json(
      { error: "خطا در شروع پذیرش هوشمند. دوباره تلاش کنید." },
      { status: 500 }
    );
  }
}
