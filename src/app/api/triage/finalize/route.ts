import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { extractJson, llmChat, TRIAGE_FINALIZE_PROMPT } from "@/lib/ai";
import { parseConversation, serializeRecord } from "@/lib/patients";
import { pickDoctorForSpecialty } from "@/lib/clinics";
import { retrieveClinicalRAG, buildClinicalContext } from "@/lib/rag/retriever";
import { localFinalize } from "@/lib/triage-fallback";

interface FinalizeResult {
  summary?: string;
  keyFindings?: string[];
  redFlags?: string[];
  severity?: string;
  specialty?: string;
  doctorOpinion?: string;
}

const VALID_SEVERITY = ["low", "moderate", "urgent", "critical"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code ?? "").trim().toUpperCase();

    const record = await db.patientRecord.findUnique({
      where: { code },
      include: { doctor: true },
    });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }

    const conversation = parseConversation(record.conversation);
    if (conversation.filter((m) => m.role === "user").length < 2) {
      return NextResponse.json(
        { error: "برای صدور کد، حداقل به ۲ سؤال پاسخ دهید" },
        { status: 400 }
      );
    }

    /* If already finalized, just return the record */
    if (record.summary) {
      return NextResponse.json({ record: serializeRecord(record) });
    }

    const transcript = conversation
      .map((m) => `${m.role === "user" ? "بیمار" : "دستیار"}: ${m.content}`)
      .join("\n");

    /* ---------- RAG بالینی: مستندات پروتکل برای ارزیابی دقیق‌تر ---------- */
    const ragQuery = `${record.complaint} ${conversation
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join(" ")}`;
    const clinicalContext = buildClinicalContext(retrieveClinicalRAG(ragQuery, 2));

    const finalizeInput = `اطلاعات بیمار:
نام: ${record.fullName} | سن: ${record.age} | جنسیت: ${record.gender}
شکایت اصلی: ${record.complaint}

متن کامل مکالمه پذیرش هوشمند:
${transcript}`;

    const systemPrompt = clinicalContext
      ? `${TRIAGE_FINALIZE_PROMPT}

مستندات مرجع بازیابی‌شده از پایگاه دانش دکتر ۲۴۷ (فقط برای کمک به ارزیابی severity، redFlags و differentials):
${clinicalContext}`
      : TRIAGE_FINALIZE_PROMPT;

    let result: FinalizeResult | null = null;
    let mode: "ai" | "local" = "ai";
    try {
      const raw = await llmChat(systemPrompt, [
        { role: "user", content: finalizeInput },
      ], 1, { temperature: 0.25 });
      result = extractJson<FinalizeResult>(raw);
    } catch (err) {
      console.error("finalize LLM error:", err);
    }

    /* اگر سرویس AI در دسترس نبود یا پاسخ نامعتبر بود، تحلیل قاعده‌محور محلی می‌سازیم
       تا پزشک همیشه تحلیل و خلاصه پرونده را داشته باشد */
    if (!result) {
      mode = "local";
      result = localFinalize({
        fullName: record.fullName,
        age: record.age,
        gender: record.gender,
        complaint: record.complaint,
        conversation,
      });
    }

    const severity =
      result?.severity && VALID_SEVERITY.includes(result.severity)
        ? result.severity
        : "moderate";

    /* smart referral: assign the best-matching doctor by specialty + shift */
    let assignedDoctor = record.doctorId
      ? { id: record.doctorId }
      : await pickDoctorForSpecialty(result?.specialty ?? record.complaint);

    const updated = await db.patientRecord.update({
      where: { id: record.id },
      data: {
        summary: result?.summary?.trim() || null,
        keyFindings: JSON.stringify((result?.keyFindings ?? []).slice(0, 8).map(String)),
        redFlags: JSON.stringify((result?.redFlags ?? []).slice(0, 6).map(String)),
        severity,
        aiOpinion: result?.doctorOpinion?.trim() || null,
        specialtySuggested: result?.specialty?.trim() || null,
        doctorId: assignedDoctor?.id ?? record.doctorId,
      },
      include: { doctor: true },
    });

    return NextResponse.json({ record: serializeRecord(updated), mode });
  } catch (error) {
    console.error("POST /api/triage/finalize error:", error);
    return NextResponse.json({ error: "خطا در صدور کد ویزیت. دوباره تلاش کنید." }, { status: 500 });
  }
}
