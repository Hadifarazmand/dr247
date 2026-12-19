import { NextRequest, NextResponse } from "next/server";
import { getSessionDoctor } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseConversation } from "@/lib/patients";
import { DOCTOR_CHAT_ANALYSIS_PROMPT, extractJson, llmChat } from "@/lib/ai";
import { retrieveClinicalRAG, buildClinicalContext } from "@/lib/rag/retriever";
import { localFinalize } from "@/lib/triage-fallback";

export interface DoctorChatAnalysis {
  patientProfile: string;
  conversationSummary: string;
  patientCommunication: string;
  possibleDifferentials: string[];
  recommendedQuestions: string[];
  recommendedExams: string[];
  warnings: string[];
  trustNote: string;
}

/** تحلیل قاعده‌محور محلی — وقتی سرویس AI در دسترس نیست */
function localChatAnalysis(args: {
  fullName: string;
  complaint: string;
  conversation: ReturnType<typeof parseConversation>;
}): DoctorChatAnalysis {
  const local = localFinalize({
    fullName: args.fullName,
    age: 0,
    gender: "",
    complaint: args.complaint,
    conversation: args.conversation,
  });
  const userTurns = args.conversation.filter((m) => m.role === "user").length;
  return {
    patientProfile: "تحلیل قاعده‌محور: مشخصات سنی/جنسیتی به‌صورت خودکار در نظر گرفته نشده است؛ معاینه حضوری مبناست.",
    conversationSummary: local.summary,
    patientCommunication: `بیمار در ${userTurns} نوبت پاسخ‌گویی، شرح‌حال خود را ارائه کرده است.`,
    possibleDifferentials: [local.specialty + " — به‌عنوان مسیر ارجاع پیشنهادی"],
    recommendedQuestions: [
      "بیماری زمینه‌ای یا داروی مصرفی دیگری که در گفتگو نیامده؟",
      "از زمان شروع علائم تا به‌حال چه تغییری در شدت یا الگوی آنها بوده است؟",
      "علامتی که بیش از همه نگرانی بیمار را ایجاد می‌کند کدام است؟",
    ],
    recommendedExams: ["معاینه بالینی عمومی (فشار خون، نبض، وزن)", "در صورت نیاز، آزمایش CBC به‌عنوان نقطه شروع"],
    warnings: local.redFlags,
    trustNote: "این تحلیل به‌صورت قاعده‌محور (بدون مدل زبانی) ساخته شده است؛ مبنای تصمیم، معاینه حضوری شماست.",
  };
}

/**
 * POST /api/doctor/patients/[id]/analysis
 * تحلیل هوشمند مکالمه پذیرش برای پزشک — در هر لحظه قابل اجرا است.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    const { id } = await params;
    const record = await db.patientRecord.findUnique({ where: { id } });
    if (!record) {
      return NextResponse.json({ error: "پرونده پیدا نشد" }, { status: 404 });
    }

    const canAccess =
      record.doctorId === doctor.id ||
      (record.source === "clinic" && record.clinicCode === doctor.clinicCode);
    if (!canAccess) {
      return NextResponse.json({ error: "دسترسی به این پرونده ندارید" }, { status: 403 });
    }

    const conversation = parseConversation(record.conversation);
    const userTurns = conversation.filter((m) => m.role === "user").length;
    if (userTurns < 1) {
      return NextResponse.json({ error: "مکالمه‌ای برای تحلیل وجود ندارد" }, { status: 400 });
    }

    const transcript = conversation
      .map((m) => `${m.role === "user" ? "بیمار" : "دستیار"}: ${m.content}`)
      .join("\n");

    const input = `اطلاعات بیمار:
نام: ${record.fullName} | سن: ${record.age} | جنسیت: ${record.gender}
بیمه: ${record.insurance ?? "نامشخص"}
شکایت اصلی: ${record.complaint}
وضعیت پرونده: ${record.status}

متن کامل مکالمه پذیرش هوشمند:
${transcript}`;

    /* ---------- RAG بالینی: مستندات پروتکل برای differentials و سؤال‌های پیشنهادی ---------- */
    const ragQuery = `${record.complaint} ${conversation
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join(" ")}`;
    const clinicalContext = buildClinicalContext(retrieveClinicalRAG(ragQuery, 2));
    const systemPrompt = clinicalContext
      ? `${DOCTOR_CHAT_ANALYSIS_PROMPT}

مستندات مرجع بازیابی‌شده از پایگاه دانش دکتر ۲۴۷ (برای غنی‌تر‌کردن differentials و سؤال‌های پیشنهادی؛ مبنای نهایی همان مکالمه و معاینه شماست):
${clinicalContext}`
      : DOCTOR_CHAT_ANALYSIS_PROMPT;

    let analysis: DoctorChatAnalysis | null = null;
    let mode: "ai" | "local" = "ai";
    try {
      /* مورد ۱۱: retries=1 — تحلیل سریع‌تر؛ تعمیر JSON ناقص هم نرخ موفقیت را بالا می‌برد */
      const raw = await llmChat(systemPrompt, [
        { role: "user", content: input },
      ], 1, { temperature: 0.4 });
      const parsed = extractJson<Partial<DoctorChatAnalysis>>(raw);
      if (parsed && (parsed.conversationSummary || parsed.possibleDifferentials)) {
        analysis = {
          patientProfile: String(parsed.patientProfile ?? "").slice(0, 400),
          conversationSummary: String(parsed.conversationSummary ?? "").slice(0, 900),
          patientCommunication: String(parsed.patientCommunication ?? "").slice(0, 400),
          possibleDifferentials: (parsed.possibleDifferentials ?? []).slice(0, 6).map((v) => String(v).slice(0, 200)),
          recommendedQuestions: (parsed.recommendedQuestions ?? []).slice(0, 8).map((v) => String(v).slice(0, 250)),
          recommendedExams: (parsed.recommendedExams ?? []).slice(0, 6).map((v) => String(v).slice(0, 200)),
          warnings: (parsed.warnings ?? []).slice(0, 5).map((v) => String(v).slice(0, 250)),
          trustNote: String(parsed.trustNote ?? "").slice(0, 300),
        };
      }
    } catch (err) {
      console.error("doctor chat analysis LLM error:", err);
    }

    if (!analysis) {
      mode = "local";
      analysis = localChatAnalysis({
        fullName: record.fullName,
        complaint: record.complaint,
        conversation,
      });
    }

    return NextResponse.json({ analysis, mode });
  } catch (error) {
    console.error("POST /api/doctor/patients/[id]/analysis error:", error);
    return NextResponse.json({ error: "خطا در تحلیل مکالمه. دوباره تلاش کنید." }, { status: 500 });
  }
}
