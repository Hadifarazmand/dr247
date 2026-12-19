import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { llmChat, TRIAGE_SYSTEM_PROMPT, extractJson } from "@/lib/ai";
import { parseConversation } from "@/lib/patients";
import { retrieveClinicalRAG, buildClinicalContext } from "@/lib/rag/retriever";
import { localTriageReply } from "@/lib/triage-fallback";
import { resolveSuggestions } from "@/lib/question-matcher";

/** خروجی مدل ممکن است JSON باشد؛ reply و suggestions را جدا می‌کنیم */
function parseAssistantOutput(raw: string): { reply: string; suggestions: string[] } {
  const parsed = extractJson<{ reply?: string; suggestions?: string[] }>(raw);
  if (parsed && typeof parsed.reply === "string" && parsed.reply.trim()) {
    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .filter((s) => typeof s === "string")
          .map((s) => s.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 4)
      : [];
    return { reply: parsed.reply.trim(), suggestions };
  }
  return { reply: raw.trim(), suggestions: [] };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code ?? "").trim().toUpperCase();
    const content = String(body.content ?? "").trim();

    if (!code || !content) {
      return NextResponse.json({ error: "کد و پیام الزامی است" }, { status: 400 });
    }

    const record = await db.patientRecord.findUnique({ where: { code } });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }
    if (record.summary) {
      return NextResponse.json({ error: "این پذیرش تکمیل شده است" }, { status: 400 });
    }

    const conversation = parseConversation(record.conversation);
    conversation.push({ role: "user", content, ts: Date.now() });

    /* ---------- RAG بالینی: شکایت اصلی + کل حرف‌های بیمار ----------
       پرس‌وجو با شکایت اصلی بند می‌شود تا بازیابی پروتکل‌ها همیشه حول همان
       موضوع بماند؛ پیام‌های بعدی فقط برای پوشش علائم جدید اضافه می‌شوند. */
    const userMsgs = conversation.filter((m) => m.role === "user");
    const ragQuery = `${record.complaint} ${userMsgs
      .slice(-2)
      .map((m) => m.content)
      .join(" ")}`;
    const clinicalHits = retrieveClinicalRAG(ragQuery, 3);
    const clinicalContext = buildClinicalContext(clinicalHits);

    /* فهرست سؤالاتی که تا کنون پرسیده شده — برای جلوگیری قطعی از تکرار */
    const askedQuestions = conversation
      .filter((m) => m.role === "assistant")
      .map((m) => m.content.trim())
      .filter(Boolean);

    const systemPrompt = clinicalContext
      ? `${TRIAGE_SYSTEM_PROMPT}

【قاعده RAG — خیلی مهم】
تمام سؤالات تو باید از دل «پروتکل پرسشگری» زیر انتخاب شوند؛ این پروتکل از پایگاه دانش بالینی دکتر ۲۴۷ و بر اساس شکایت اصلی بیمار (${record.complaint}) بازیابی شده است. هیچ سؤالی خارج از این پروتکل و خارج از موضوع شکایت اصلی نپرس. اگر تا این لحظه سؤالاتی پرسیده‌ای، آن‌ها را در ادامه فهرست کرده‌ایم — هیچ‌کدام را به شکل دیگری تکرار نکن و سراغ بخش‌های هنوز پوشش‌نشده پروتکل برو.

سؤالاتی که تا کنون پرسیده شده‌اند (تکرارشان مطلقاً ممنوع):
${askedQuestions.map((q, i) => `${i + 1}. ${q.slice(0, 120)}`).join("\n")}

پروتکل پرسشگری مرتبط با این شکایت (چک‌لیست تو برای پوشش کامل شرح‌حال):
${clinicalContext}
از این چک‌لیست فقط برای انتخاب سؤال بعدی و بررسی علامت‌های خطر استفاده کن و سؤال را با زبان طبیعی خودت بپرس. اگر پاسخ چیزی در مکالمه از قبل روشن است، آن سؤال را رد کن.

درباره suggestions: هر پیشنهاد باید مستقیم پاسخ همان سؤال آخرِ reply تو باشد؛ اگر سؤال درباره شدت عددی است فقط بازه عددی بده، اگر درباره محل است فقط گزینه‌های همان محل را بده. حداکثر ۴ پیشنهاد کوتاه (هر کدام حداکثر ۶ کلمه).`
      : `${TRIAGE_SYSTEM_PROMPT}

【یادآوری تمرکز】شکایت اصلی بیمار «${record.complaint}» است. همه سؤالات بعدی فقط درباره همین موضوع و علائم مستقیم آن باشد؛ از تکرار سؤالات قبلی شدیداً پرهیز کن.`;

    const llmMessages = conversation.map((m) => ({ role: m.role, content: m.content }));
    /* شروع پاسخ‌های قبلی دستیار — برای جلوگیری از تکرار به مدل و موتور محلی داده می‌شود */
    const avoidPrefixes = conversation
      .filter((m) => m.role === "assistant")
      .map((m) => m.content.trim().slice(0, 40))
      .filter(Boolean);

    let reply: string;
    let suggestions: string[] = [];
    let kind: string | null = null;
    let finished = false;
    let mode: "ai" | "local" = "ai";
    try {
      const raw = await llmChat(systemPrompt, llmMessages, 1, {
        temperature: 0.85,
        avoidPrefixes,
      });
      const parsed = parseAssistantOutput(raw);
      reply = parsed.reply;
      /* اعتبارسنجی پیشنهادها: فقط پیشنهادهای هم‌خوان با همان سؤال نمایش داده می‌شوند؛
         سؤال شدت → نوار لغزنده؛ پایان شرح‌حال → بدون پیشنهاد */
      const resolved = resolveSuggestions(reply, parsed.suggestions);
      suggestions = resolved.suggestions;
      kind = resolved.kind;
      finished = resolved.finished;
    } catch (err) {
      console.error("triage llmChat failed:", err);
      /* سرویس AI در دسترس نیست → موتور محلی با پاسخ‌های متنوع و غیرتکراری جواب می‌دهد */
      mode = "local";
      reply = localTriageReply(conversation, avoidPrefixes);
      const resolved = resolveSuggestions(reply, []);
      suggestions = resolved.suggestions;
      kind = resolved.kind;
      finished = resolved.finished;
    }

    conversation.push({ role: "assistant", content: reply, ts: Date.now() });

    await db.patientRecord.update({
      where: { id: record.id },
      data: { conversation: JSON.stringify(conversation) },
    });

    return NextResponse.json({ reply, suggestions, mode, questionKind: kind, finished });
  } catch (error) {
    console.error("POST /api/triage/message error:", error);
    return NextResponse.json({ error: "خطا در ارسال پیام. دوباره تلاش کنید." }, { status: 500 });
  }
}
