/**
 * Dr247 RAG — موتور بازیابی (Retrieval)
 * --------------------------------------
 * بازیابی سبک بدون وکتور‌دیتابیس: امتیازدهی ترکیبی از تطابق کلیدواژه،
 * تطابق عنوان و تقویت نوع آزمایش (BM25-lite). مناسب برای کورپس دستی‌چین
 * و بدون وابستگی به سرویس embedding خارجی؛ اگر بعداً pgvector اضافه شود،
 * این لایه فقط باید امتیاز معنایی اضافه بگیرد و رابط retrieveRAG ثابت می‌ماند.
 */

import { KNOWLEDGE, LAB_TYPE_KEYWORDS, type LabType } from "./corpus";
import { CLINICAL_KB, type ClinicalChunk } from "./clinical";

/* ---------- نرمال‌سازی متن فارسی ---------- */
export function normalizeFa(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064A]/g, "\u06CC") /* ي → ی */
    .replace(/[\u0643]/g, "\u06A9") /* ك → ک */
    .replace(/[\u064B-\u0652\u0670]/g, "") /* اعراب */
    .replace(/[\u200B-\u200F]/g, " ") /* ZWNJ و کنترل‌ها */
    .replace(/[،؛,;:()"'«»\-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text: string): string[] {
  const norm = normalizeFa(text);
  if (!norm) return [];
  return norm.split(" ").filter((t) => t.length > 1);
}

export interface RetrievalHit {
  id: string;
  title: string;
  content: string;
  score: number;
}

/** امتیاز تطابق یک chunk با مجموعه توکن‌های پرس‌وجو */
function scoreChunk(
  tokens: string[],
  chunk: { title: string; content: string; keywords: string[]; labType: string },
  activeType: LabType
): number {
  let score = 0;
  const titleNorm = normalizeFa(chunk.title);
  const contentNorm = normalizeFa(chunk.content);

  for (const kw of chunk.keywords) {
    const kwNorm = normalizeFa(kw);
    if (!kwNorm) continue;
    for (const t of tokens) {
      if (t === kwNorm) {
        score += 3; /* تطابق کامل کلیدواژه */
      } else if (kwNorm.includes(t) && t.length >= 3) {
        score += 1.2; /* تطابق جزئی */
      }
      if (titleNorm.includes(t) && t.length >= 3) score += 0.5;
    }
    if (tokens.length > 0 && tokens.join(" ").includes(kwNorm) && kwNorm.includes(" ")) {
      score += 2; /* کلیدواژه چندکلمه‌ای پشت‌سرهم */
    }
  }

  /* تقویت نوع آزمایش انتخاب‌شده توسط بیمار */
  if (chunk.labType === activeType) score += 4;
  if (chunk.labType === "general") score += 0.8; /* chunks عمومی همیشه کمی در جریان باشند */

  /* تطابق محتوایی سبک: تعداد توکن‌های پرس‌وجو داخل متن */
  const contentTokens = new Set(tokenize(contentNorm));
  for (const t of tokens) if (contentTokens.has(t)) score += 0.35;

  return score;
}

/**
 * بازیابی مرتبط‌ترین chunkها برای یک نوع تحلیل + متن اختیاری (مثلاً نوع سند یا شکایت بیمار)
 * topN پیش‌فرض ۴؛ خروجی مرتب‌شده بر اساس امتیاز نزولی.
 */
export function retrieveRAG(
  labType: LabType,
  queryText = "",
  topN = 4
): RetrievalHit[] {
  const typeKw = LAB_TYPE_KEYWORDS[labType] ?? [];
  const tokens = [...typeKw.map((k) => normalizeFa(k)), ...tokenize(queryText)];

  const hits = KNOWLEDGE.map((chunk) => ({
    id: chunk.id,
    title: chunk.title,
    content: chunk.content,
    score: scoreChunk(tokens, chunk, labType),
  }))
    .filter((h) => h.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);

  /* تضمین: قواعد مسئولانه همیشه جزو زمینه باشد */
  const rules = KNOWLEDGE.find((c) => c.id === "lab-disclaimer-rules");
  if (rules && !hits.some((h) => h.id === rules.id)) {
    hits.push({ id: rules.id, title: rules.title, content: rules.content, score: 0.5 });
  }

  return hits;
}

/** ساخت متن زمینه (Context) برای تزریق در پرامپت LLM */
export function buildRagContext(hits: RetrievalHit[]): string {
  if (hits.length === 0) return "";
  return hits
    .map((h, i) => `【مستند ${i + 1} — ${h.title}】\n${h.content}`)
    .join("\n\n");
}

/* ============================================================
 *  بازیابی بالینی (Clinical RAG) — برای چت پذیرش هوشمند
 * ============================================================
 * ورودی: شکایت اصلی بیمار + متن آخرین پیام.
 * خروجی: مرتبط‌ترین پروتکل‌های شرح‌حال (سؤالات کلیدی، علائم خطر، توصیه‌ها).
 * این همان لایه‌ای است که سؤال‌های دستیار را «طبق پروتکل» و غیرتکراری می‌کند.
 */

export interface ClinicalHit {
  id: string;
  title: string;
  score: number;
  chunk: ClinicalChunk;
}

/** امتیازدهی یک پروتکل بالینی نسبت به توکن‌های پرس‌وجو */
function scoreClinical(tokens: string[], queryNorm: string, chunk: ClinicalChunk): number {
  let score = 0;
  for (const kw of chunk.keywords) {
    const kwNorm = normalizeFa(kw);
    if (!kwNorm) continue;
    /* کلیدواژه چندکلمه‌ای پشت‌سرهم در متن بیمار — قوی‌ترین سیگنال */
    if (queryNorm.includes(kwNorm)) {
      score += kwNorm.includes(" ") ? 4 : 3;
      continue;
    }
    for (const t of tokens) {
      if (t === kwNorm) score += 2.5;
      else if (t.length >= 4 && (kwNorm.includes(t) || t.includes(kwNorm))) score += 1;
    }
  }
  /* تطابق عنوان */
  const titleNorm = normalizeFa(chunk.title);
  for (const t of tokens) {
    if (t.length >= 4 && titleNorm.includes(t)) score += 0.6;
  }
  return score;
}

/**
 * بازیابی پروتکل‌های بالینی مرتبط با شکایت بیمار.
 * query: ترکیب شکایت اصلی + آخرین پیام بیمار (برای پوشش علائم جدید).
 */
export function retrieveClinicalRAG(query: string, topN = 2): ClinicalHit[] {
  const qNorm = normalizeFa(query);
  const tokens = tokenize(query);
  const hits = CLINICAL_KB.filter((c) => c.id !== "protocol-general-safety")
    .map((chunk) => ({
      id: chunk.id,
      title: chunk.title,
      score: scoreClinical(tokens, qNorm, chunk),
      chunk,
    }))
    .filter((h) => h.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
  return hits;
}

/** ساخت بلوک پروتکل برای تزریق در پرامپت سیستم پذیرش هوشمند */
export function buildClinicalContext(hits: ClinicalHit[]): string {
  if (hits.length === 0) return "";
  const parts = hits.map((h) => {
    const c = h.chunk;
    return [
      `【پروتکل: ${c.title}】`,
      `سؤالات کلیدی به ترتیب بالینی:\n${c.questions.map((q, i) => `${i + 1}. ${q}`).join("\n")}`,
      c.redFlags.length ? `علامت‌های خطر که باید فوراً بررسی شوند:\n${c.redFlags.map((r) => `- ${r}`).join("\n")}` : "",
      c.advice.length ? `توصیه‌های عمومی امن (فقط اگر به مرحله توصیه رسیدی):\n${c.advice.map((a) => `- ${a}`).join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });
  return parts.join("\n\n");
}
