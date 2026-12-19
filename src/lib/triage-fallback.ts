import type { ChatEntry } from "@/lib/types";
import { retrieveClinicalRAG, normalizeFa } from "@/lib/rag/retriever";
import { resolveSuggestions } from "@/lib/question-matcher";

/* ================================================================
 *  موتور راهنمای هوشمند محلی (قاعده‌محور)
 *  ================================================================
 *  وقتی سرویس هوش مصنوعی در دسترس نیست (مثلاً اجرای لوکال بدون کلید LLM)،
 *  این موتور با منطق پرستاری باتجربه، پاسخ‌های متنوع و غیرتکراری می‌دهد،
 *  علامت‌های خطر را تشخیص می‌دهد و برای پزشک تحلیل قاعده‌محور پرونده می‌سازد.
 * ================================================================ */

type LocalMode = "ai" | "local";

interface EmergencyHit {
  flags: string[];
  severity: "urgent" | "critical";
}

/* ---------- تشخیص علامت خطر ---------- */

const EMERGENCY_RULES: { pattern: RegExp; flag: string; critical?: boolean }[] = [
  { pattern: /قفسه\s*سینه|قفسه‌سینه|درد\s*فشارنده|درد\s*سینه/i, flag: "درد قفسه سینه (نیاز به بررسی فوری اورژانسی)" },
  { pattern: /تنگی\s*نفس|نفس\s*نمی|نفس\s*نکش/i, flag: "تنگی نفس (ارزیابی فوری راه هوایی)", critical: true },
  { pattern: /بی\s*هوش|بی‌هوش|هوشیاری|غش\s*کرد|سکته|فلج|انفارکتوس/i, flag: "اختلال هوشیاری یا عصبی (اورژانس)", critical: true },
  { pattern: /تشنج|تشنگ\s*شد/i, flag: "تشنج (اورژانس)", critical: true },
  { pattern: /خونریزی/i, flag: "خونریزی (بررسی فوری میزان و محل)", critical: true },
  { pattern: /استفراغ\s*خونی|خون\s*در\s*استفراغ/i, flag: "استفراغ خونی (اورژانس گوارشی)" },
  { pattern: /مدفوع\s*خونی|خون\s*در\s*مدفوع/i, flag: "خون در مدفوع (ارزیابی فوری)" },
  { pattern: /درد\s*شدید\s*شکم/i, flag: "درد شدید شکمی (خطر حاد شکم)" },
];

export function detectEmergency(text: string): EmergencyHit | null {
  const flags: string[] = [];
  let critical = false;
  for (const rule of EMERGENCY_RULES) {
    if (rule.pattern.test(text)) {
      flags.push(rule.flag);
      if (rule.critical) critical = true;
    }
  }
  if (flags.length === 0) return null;
  return { flags, severity: critical ? "critical" : "urgent" };
}

/* ---------- پاسخ محلی چت پذیرش هوشمند ----------
 * همه انتخاب‌ها تصادفی و «مبتنی بر پرهیز از تکرار» هستند تا حتی در حالت بدون AI
 * هیچ دو مکالمه‌ای شبیه هم نشود و پاسخ‌ها روحیه پرستار واقعی داشته باشند.
 * قاعده طلایی: هیچ‌وقت تشکر نیست — فقط عبارت‌های تأیید متنوع. */

const ACKS = [
  "مشکلت رو فهمیدم.",
  "متوجه شدم چی می‌گی.",
  "جوابمو گرفتم.",
  "خب پس این‌طوریه.",
  "اوکی، متوجه شدم.",
  "فهمیدم چی می‌گی.",
  "تصویر دارم از وضعیتت.",
  "این همون چیزی بود که لازم داشتم.",
  "خب، داریم به جواب نزدیک می‌شیم.",
  "دقیقاً همینو می‌خواستم بدونم.",
];

interface Topic {
  id: string;
  markers: RegExp[];
  /** اگر جواب این سؤال از قبل در حرف‌های بیمار بود، دیگر پرسیده نشود */
  answerMarkers?: RegExp[];
  variants: string[];
}

const TOPICS: Topic[] = [
  {
    id: "location",
    markers: [/کجای|کدام\s*قسمت|دقیقاً\s*کجا|محل\s*دقیق/],
    answerMarkers: [/کجای\s*(سر|شکم|کمر|سینه|بدن|گلو|دندان|زانو|چشم|مچ)|سمت\s*(راست|چپ)|پشت\s*(سر|کمر)|جلو\s*(سر|سینه)/],
    variants: [
      "دقیقاً کجای بدن این مشکل را حس می‌کنی؟ کدام قسمت بیشتر اذیت‌ات می‌کند؟",
      "میشه دقیق بگویی مشکل کجاست؟ فقط یک نقطه است یا ناحیه بزرگ‌تری درگیر شده؟",
      "محل دقیق مشکل کدام قسمت بدن است؟ جایش هم عوض می‌شود یا همیشه همان‌جاست؟",
      "مشکل را کجای بدن حس می‌کنی؟ اگر بگویی نقطه دقیقش، خیلی کمک می‌کند.",
    ],
  },
  {
    id: "duration",
    markers: [/چه\s*زمانی\s*شروع|از\s*کی|چند\s*روز|چند\s*هفته|چند\s*ماه|شروع\s*شده/],
    answerMarkers: [/(چند\s*)?(ساعت|روز|هفته|ماه|سال)\s*(پیش|گذشته|است)|از\s*(دیروز|بچگی|هفته\s*گذشته|یک\s*هفته|دو\s*هفته)|امروز\s*(صبح|ظهر|شب)/],
    variants: [
      "این مشکل از چه زمانی شروع شده؟ چند روز یا چند هفته پیش؟",
      "از کی متوجه این حالت شدی؟ مدت آن را برایم بگو.",
      "از چه زمانی این مشکل را داری؟ مداوم است یا گاهی می‌آید و گاهی رفع می‌شود؟",
      "بگو ببین این مشکل چقدر پیش آغاز شده؟ یک تقویم زمانی کوچک برایم بگو.",
    ],
  },
  {
    id: "severity",
    markers: [/از\s*۰\s*تا\s*۱۰|از\s*0\s*تا\s*10|شدت|چقدر\s*اذیت/],
    answerMarkers: [/(شدت|از\s*[۰-۹0-9]\s*تا\s*[۰-۹0-9])[^؟]{0,20}[۰-۹0-9]/, /[۰-۹0-9]\s*(از\s*۱۰|از\s*10|از\s*ده)/],
    variants: [
      "شدت این مشکل را از ۰ تا ۱۰ چند می‌دهی؟ (۱۰ یعنی تحمل‌ناپذیر)",
      "اگر بخواهی شدت حالتت را با یک عدد از ۰ تا ۱۰ بگویی، چند است؟",
      "این مشکل الان چقدر اذیت‌ات می‌کند؟ از ۰ تا ۱۰ یک عدد به من بگو.",
      "یک عدد بین ۰ تا ۱۰ بگو که نشان بدهد الان چقدر ناراحتی؛ این عدد برای پزشک خیلی گویاست.",
    ],
  },
  {
    id: "accompanying",
    markers: [/علامت\s*دیگری|علائم\s*همراه|چیز\s*دیگری\s*هم/],
    variants: [
      "همراه این مشکل، علامت دیگری هم داری؟ مثلاً تب، تهوع، سرگیجه یا لرز؟",
      "غیر از این، علائم دیگری هم هست؟ هر چیز کوچکی را هم بگو، مهم است.",
      "چیز دیگری هم اذیت‌ات می‌کند؟ مثلاً بی‌اشتهایی، خستگی یا تعریق؟",
      "در کنار این مشکل، چیز دیگری در بدنت عوض شده؟ هر تغییر کوچکی برای پزشک سرنخ است.",
    ],
  },
  {
    id: "aggravating",
    markers: [/بدتر|تشدید|بهتر\s*می|کاهش\s*می/],
    variants: [
      "آیا چیزی هست که این مشکل را بدتر یا بهتر کند؟ مثلاً حرکت، غذا یا استراحت؟",
      "چه کاری آن را بیشتر می‌کند و چه چیزی آن را آرام‌تر می‌کند؟",
    ],
  },
  {
    id: "history",
    markers: [/بیماری\s*زمینه‌ای|سابقه\s*بیماری|دیابت|فشار\s*خون/],
    variants: [
      "بیماری زمینه‌ای یا سابقه پزشکی داری؟ مثلاً دیابت، فشار خون یا مشکل قلبی؟",
      "سابقه بیماری خاص یا جراحی قبلی داری که پزشک باید بداند؟",
    ],
  },
  {
    id: "meds",
    markers: [/دارویی\s*مصرف|قرص|کپسول|حساسیت\s*دارویی/],
    variants: [
      "الان دارویی مصرف می‌کنی؟ به دارو یا ماده‌ای هم حساسیت داری؟",
      "اگر دارویی مصرف می‌کنی نامش را بگو؛ حساسیت دارویی هم داری؟",
    ],
  },
];

const MAX_QUESTIONS = 6;

/* ---------- مورد ۹: اولویت سؤال‌ها بر اساس حیطه شکایت بیمار ----------
   سؤال عمومی بعدی باید به موضوع گفت‌وگو مرتبط باشد، نه تصادفی؛
   مثلاً برای شکایت گوارشی، سؤال «تشدید با غذا» قبل از «سابقه بیماری» می‌آید. */
const DOMAIN_TOPICS: { domain: RegExp; topics: string[] }[] = [
  { domain: /سردرد|سر\s*درد|میگرن|سرگیجه|گیجی/, topics: ["location", "severity", "duration", "accompanying"] },
  { domain: /شکم|معده|گوارش|تهوع|استفراغ|اسهال|یبوست|روده|کبد|رفلاکس|سوزش\s*سر\s*دل|دل\s*درد/, topics: ["location", "duration", "severity", "aggravating", "accompanying"] },
  { domain: /تب|لرز|سرماخوردگی|گلودرد|سرفه|آنفولانزا|آبله|سرخک/, topics: ["duration", "severity", "accompanying", "meds"] },
  { domain: /کمر|زانو|مفصل|استخوان|گردن|کشیدگی|شکستگی|عضله|دست|پا|آرنج|مچ/, topics: ["location", "duration", "aggravating", "severity"] },
  { domain: /سینه|قلب|فشار\s*خون|ضربان|تپش|آنژین|پالمیتات/, topics: ["severity", "duration", "accompanying", "aggravating"] },
  { domain: /ادرار|کلیه|مثانه|پروستات|سوزش\s*ادرار|دفع|انحراف|بول/, topics: ["accompanying", "duration", "severity", "location"] },
  { domain: /پوست|جوش|خارش|آکنه|الرژی|تورم|قرمزی|سوزش\s*پوست|زگیل|زرد/, topics: ["location", "duration", "aggravating", "meds"] },
  { domain: /خواب|استرس|اضطراب|افسردگی|غم|وحشت|وسواس|عصبی/, topics: ["duration", "severity", "meds", "history"] },
  { domain: /چشم|بینایی|تاری|سوزش\s*چشم|قرمزی\s*چشم|اشک/, topics: ["location", "duration", "severity", "accompanying"] },
  { domain: /گلو|حلق|بینی|گوش|دندان|دهان|لثه|صدا|خشکی\s*گلو/, topics: ["location", "duration", "severity", "accompanying"] },
  { domain: /تنفس|تنگی\s*نفس|خلط|آسم|خس‌خس|خس‌خس/, topics: ["duration", "severity", "aggravating", "accompanying"] },
  { domain: /دیابت|قند|تیروئید|غدد|چاقی|کم‌خونی|آنیسا/, topics: ["history", "meds", "duration", "accompanying"] },
];

/** کلمه‌های توقف برای استخراج کلیدواژه شکایت */
const ECHO_STOPWORDS = new Set([
  "دارد", "دارم", "است", "بود", "شد", "برای", "خیلی", "کمی", "خوب", "جدا", "بدون",
  "از", "به", "که", "این", "آن", "با", "های", "هم", "می", "و", "در", "کنم", "کردم",
  "شده", "کردن", "نمی", "بده", "حالا", "الان", "چند", "روزی", "دوران",
]);

/** استخراج کلیدواژه شکایت برای جمله «درباره‌ی X که گفتی» — سؤال ملموس‌تر می‌شود */
function complaintEcho(conversation: ChatEntry[]): string {
  const first = conversation.find((m) => m.role === "user")?.content ?? "";
  const words = normalizeFa(first)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !ECHO_STOPWORDS.has(w) && !/^[۰-۹0-9]+$/.test(w));
  if (words.length === 0) return "";
  const kw = words.slice(0, 2).join(" ");
  return `درباره‌ی «${kw}» که گفتی،`;
}

/** انتخاب تصادفی از یک فهرست، با پرهیز از آیتم‌هایی که شروعشان قبلاً استفاده شده */
function pickAvoiding(arr: string[], avoidStarts: string[], minLen = 8): string {
  const fresh = arr.filter(
    (v) => !avoidStarts.some((a) => a && a.length >= minLen && v.slice(0, Math.max(a.length, minLen)).startsWith(a.slice(0, Math.min(a.length, 30))))
  );
  const pool = fresh.length > 0 ? fresh : arr;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** پاسخ محلی به پیام بیمار — متنوع، تصادفی و غیرتکراری، با تشخیص خطر */
export function localTriageReply(conversation: ChatEntry[], avoidPrefixes: string[] = []): string {
  const lastUser = [...conversation].reverse().find((m) => m.role === "user");
  const userText = lastUser?.content ?? "";

  /* اولویت اول: علامت خطر */
  const emergency = detectEmergency(userText);
  if (emergency) {
    const urgentVariants = [
      "صبر کن، چیزی که گفتی می‌تواند خطرناک باشد ⚠️ لطفاً همین حالا با اورژانس ۱۱۵ تماس بگیر یا به نزدیک‌ترین اورژانس برو. من هم این علامت را با رنگ خطر در پرونده‌ات ثبت می‌کنم تا پزشک فوراً ببیند.",
      "این علامت را جدی می‌گیرم ⚠️ همین الان با ۱۱۵ تماس بگیر؛ معطل نکن. علامتت را هم با برچسب خطر در پرونده ثبت کردم که پزشک اول از همه ببیند.",
      "⚠️ چیزی که توصیف کردی نشانه‌ای است که نباید منتظر بماند — الان با اورژانس ۱۱۵ تماس بگیر. بقیه مکالمه را هم برای پزشک اورژانس آماده کرده‌ام.",
    ];
    return pickAvoiding(urgentVariants, avoidPrefixes);
  }

  const assistantMessages = conversation.filter((m) => m.role === "assistant");
  const turns = assistantMessages.length;
  const askedIds = new Set(
    TOPICS.filter((t) => assistantMessages.some((m) => t.markers.some((r) => r.test(m.content)))).map((t) => t.id)
  );
  /* سؤالی که جوابش از قبل در حرف‌های بیمار هست را هم دیگر نپرس */
  const allUserText = conversation
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ");
  const answeredIds = new Set(
    TOPICS.filter((t) => t.answerMarkers && t.answerMarkers.some((r) => r.test(allUserText))).map((t) => t.id)
  );
  const remaining = TOPICS.filter((t) => !askedIds.has(t.id) && !answeredIds.has(t.id));

  /* مورد ۹: رتبه‌بندی سؤال‌های باقی‌مانده بر اساس حیطه شکایت — نه انتخاب تصادفی خام */
  let nextTopic: Topic | null = null;
  if (remaining.length > 0) {
    const scored = remaining.map((t) => {
      let score = 0;
      for (const dt of DOMAIN_TOPICS) {
        if (dt.domain.test(normalizeFa(allUserText)) && dt.topics.includes(t.id)) score += 2;
      }
      return { t, score };
    });
    const best = Math.max(...scored.map((s) => s.score));
    const top = scored.filter((s) => s.score === best).map((s) => s.t);
    nextTopic = top[Math.floor(Math.random() * top.length)];
  }

  /* ---------- RAG محلی: پروتکل بالینی مرتبط با شکایت — اولویت اصلی ---------- */
  let protocolQuestion: string | null = null;
  if (turns < MAX_QUESTIONS) {
    const complaint = conversation.find((m) => m.role === "user")?.content ?? "";
    const hit = retrieveClinicalRAG(`${complaint} ${allUserText}`, 1)[0];
    if (hit) {
      const userNorm = normalizeFa(allUserText);
      const alreadyAsked = assistantMessages.map((m) => normalizeFa(m.content));
      const pending = hit.chunk.questions.find((q) => {
        const qNorm = normalizeFa(q);
        /* اگر اصل سؤال یا ترجمه‌اش قبلاً پرسیده شده، رد شو */
        if (alreadyAsked.some((a) => a.includes(qNorm.slice(0, 24)))) return false;
        /* اگر بخش مهمی از سؤال در حرف‌های بیمار جواب داده شده، رد شو */
        const coreWords = qNorm.split(" ").filter((w) => w.length > 3);
        if (coreWords.length === 0) return false;
        const covered = coreWords.filter((w) => userNorm.includes(w)).length / coreWords.length;
        return covered < 0.5;
      });
      if (pending) protocolQuestion = pending;
    }
  }

  /* وقتی اطلاعات کافی شد یا سقف سؤال پر شد */
  if (!nextTopic && !protocolQuestion) {
    return "اطلاعات شما کامل شد ✅ حالا دکمه «دریافت کد ویزیت» را بزنید تا کد یکتای شما صادر شود و پزشک پرونده‌ات را ببیند.";
  }

  const ack = pickAvoiding(ACKS, avoidPrefixes);
  const echo = complaintEcho(conversation);
  if (protocolQuestion && (!nextTopic || Math.random() < 0.7)) {
    /* مورد ۹: سؤال پروتکل بالینی (RAG) متناسب با شکایت — اولویت اصلی */
    return `${ack} ${echo} ${protocolQuestion}`;
  }
  const question = pickAvoiding(nextTopic!.variants, avoidPrefixes);
  return `${ack} ${echo} ${question}`.replace(/\s+/g, " ");
}

/**
 * پاسخ‌های پیشنهادی محلی برای بیمار — به طبقه‌بند مرکزی سؤال سپرده می‌شود
 * تا پیشنهادها همیشه «دقیقاً جواب همان سؤال آخر» باشند و هیچ‌وقت
 * پیشنهاد بی‌ربط (مثل «بله/خیر» برای سؤال زمانی) نشان داده نشود.
 */
export function localSuggestionsFor(aiText: string): string[] {
  return resolveSuggestions(aiText, []).suggestions;
}

/** اولین پیام خوش‌آمد محلی، متناسب با شکایت بیمار */
export function localFirstReply(fullName: string, complaint: string): string {
  const variants = [
    `سلام ${fullName} عزیز، وقتت بخیر 🌿 درباره «${complaint}» با هم گفتگو می‌کنیم تا پزشک تصویر کاملی داشته باشد. اول بگو دقیقاً کجای بدنت این مشکل را حس می‌کنی؟`,
    `سلام ${fullName} جان، خوش آمدی 🌿 برای اینکه پرونده‌ات کامل شود، درباره «${complaint}» چند سؤال کوتاه می‌پرسم. بگو ببین این مشکل دقیقاً کجا اذیت‌ات می‌کند؟`,
    `سلام ${fullName}، خوشحالم که وقت گذاشتی 🌿 موضوع «${complaint}» را با هم بررسی می‌کنیم. اول از همه بگو مشکل دقیقاً کدام قسمت بدنت است؟`,
  ];
  return variants[Math.floor(Math.random() * variants.length)];
}

/* ---------- تحلیل قاعده‌محور برای پزشک (جایگزین تحلیل AI در حالت محلی) ---------- */

export interface LocalFinalizeResult {
  summary: string;
  keyFindings: string[];
  redFlags: string[];
  severity: string;
  specialty: string;
  doctorOpinion: string;
}

const SPECIALTY_RULES: { pattern: RegExp; specialty: string }[] = [
  { pattern: /سر|سردرد|میگرن|سرگیجه|گیجی|بی‌حالی\s*صورت/, specialty: "مغز و اعصاب" },
  { pattern: /قفسه\s*سینه|درد\s*سینه|قلب|تپش/, specialty: "قلب و عروق" },
  { pattern: /شکم|معده|کبد|روده|یبوست|اسهال|ترش\s*کردن|سوء\s*هاضمه/, specialty: "گوارش و کبد" },
  { pattern: /تنگی\s*نفس|سرفه|گلو|خلط|آسم|بینی|خس\s*خس/, specialty: "ریه و تنفس" },
  { pattern: /پوست|جوش|خارش|کهیر|زگیل|آکنه|لکه/, specialty: "پوست" },
  { pattern: /کمر|زانو|گردن|مفصل|استخوان|شانه|مچ|پا\s*درد/, specialty: "ارتوپدی" },
  { pattern: /ادرار|کلیه|مثانه|پروستات|سوزش\s*ادرار/, specialty: "کلیه و مجاری ادراری" },
  { pattern: /چشم|بینایی|تاری\s*دید/, specialty: "چشم‌پزشکی" },
  { pattern: /دندان|لثه/, specialty: "دندان‌پزشکی" },
  { pattern: /باردار|بارداری|قاعدگی|رحم|تخمک/, specialty: "زنان و زایمان" },
  { pattern: /کودک|طفل|نوزاد/, specialty: "اطفال" },
  { pattern: /اضطراب|افسردگی|استرس|بی\s*خوابی|وحشت/, specialty: "روان‌پزشکی" },
  { pattern: /گلو|بلع|صدا|خشونت\s*صدا/, specialty: "گوش، حلق و بینی" },
];

const COMORBIDITY_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /دیابت|قند\s*خون/i, label: "دیابت" },
  { pattern: /فشار\s*خون/i, label: "فشار خون" },
  { pattern: /قلب|انسولین/i, label: "مشکل قلبی" },
  { pattern: /تیروئید/i, label: "بیماری تیروئید" },
  { pattern: /آسم/i, label: "آسم" },
  { pattern: /کلیه/i, label: "بیماری کلیه" },
  { pattern: /کبد/i, label: "بیماری کبد" },
  { pattern: /کم\s*خونی|انمیک|انمی/i, label: "کم‌خونی" },
];

function faToLatin(s: string): string {
  return s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

export function localFinalize(args: {
  fullName: string;
  age: number;
  gender: string;
  complaint: string;
  conversation: ChatEntry[];
}): LocalFinalizeResult {
  const { fullName, age, gender, complaint, conversation } = args;
  const userText = conversation
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ");

  /* تخصص پیشنهادی از دل شکایت + پاسخ‌ها */
  const combined = `${complaint} ${userText}`;
  const specialty = SPECIALTY_RULES.find((r) => r.pattern.test(combined))?.specialty ?? "پزشک داخلی";

  /* علامت خطر */
  const emergency = detectEmergency(userText);
  const redFlags = emergency?.flags ?? [];

  /* مدت علائم */
  const durationMatch = userText.match(
    /(چند\s*ساعت|چند\s*روز|چند\s*هفته|چند\s*ماه|امروز|دیروز|\d+\s*روز|\d+\s*هفته|\d+\s*ماه|یک\s*هفته|دو\s*هفته|از\s*بچگی)/
  );
  const duration = durationMatch ? durationMatch[0].trim() : null;

  /* شدت گزارش‌شده */
  const sevMatch = faToLatin(userText).match(/(?:شدت|از\s*0\s*تا\s*10)[^0-9]{0,24}(\d{1,2})/);
  const sevNum = sevMatch ? Math.min(10, Math.max(0, Number(sevMatch[1]))) : null;

  /* سابقه و دارو */
  const comorbids = COMORBIDITY_PATTERNS.filter((c) => c.pattern.test(userText)).map((c) => c.label);
  const hasMeds = /دارو|قرص|کپسول|انسولین|اسپری/i.test(userText);
  const hasAllergy = /حساسیت/i.test(userText);
  const hasSmoke = /سیگار|قلیان|ویپ/i.test(userText);

  /* سطح فوریت */
  let severity = "moderate";
  if (emergency) {
    severity = emergency.severity === "critical" ? "critical" : "urgent";
  } else if (sevNum !== null) {
    severity = sevNum >= 8 ? "urgent" : sevNum >= 5 ? "moderate" : "low";
  } else if (/(خیلی\s*شدید|طاقت\s*فرسا|تحمل\s*نمی|بی‌قرار)/i.test(userText)) {
    severity = "urgent";
  } else if (/(خفیف|کم\s*کم|سبک|جدی\s*نیست)/i.test(userText)) {
    severity = "low";
  }

  /* یافته‌های کلیدی */
  const keyFindings: string[] = [`شکایت اصلی: ${complaint}`];
  if (duration) keyFindings.push(`مدت علائم: ${duration}`);
  if (sevNum !== null) keyFindings.push(`شدت گزارش‌شده بیمار: ${sevNum} از ۱۰`);
  for (const c of comorbids) keyFindings.push(`سابقه ${c} در شرح‌حال ذکر شده است`);
  if (hasMeds) keyFindings.push("ذکر مصرف دارو در شرح‌حال — فهرست دقیق داروها در ویزیت بررسی شود");
  if (hasAllergy) keyFindings.push("ذکر حساسیت در شرح‌حال — قبل از تجویز بررسی شود");
  if (hasSmoke) keyFindings.push("ذکر مصرف سیگار/قلیان در شرح‌حال");

  /* خلاصه پرونده */
  const summaryParts = [
    `بیمار ${fullName}، ${age} ساله (${gender})، با شکایت اصلی «${complaint}» در پذیرش هوشمند مراجعه کرده است.`,
    duration
      ? `علائم از ${duration} آغاز شده و ${
          /مداوم|همیشه|دائم/i.test(userText) ? "در جریان است" : "بر اساس پاسخ‌های بیمار ثبت شده است"
        }.`
      : "مدت زمان دقیق شروع علائم در مکالمه مشخص نشده و در ویزیت باید پرسیده شود.",
    sevNum !== null
      ? `شدت علائم از دید بیمار ${sevNum} از ۱۰ گزارش شده است.`
      : "شدت علائم به‌صورت عددی ثبت نشده است.",
    comorbids.length
      ? `سابقه ${comorbids.join("، ")} در شرح‌حال مطرح شده است.`
      : "سابقه بیماری زمینه‌ای مشخصی در مکالمه ذکر نشده است.",
  ];
  const summary = summaryParts.join(" ");

  const doctorOpinionParts = [
    `این جمع‌بندی به‌صورت قاعده‌محور (بدون مدل زبانی) از دل پاسخ‌های بیمار استخراج شده است.`,
    `تخصص پیشنهادی برای مراجعه: ${specialty}.`,
    `در معاینه اولیه، بر شکایت اصلی («${complaint}») تمرکز شود و یافته‌های کلیدی بالا به‌ترتیب بررسی شوند.`,
    redFlags.length
      ? `⚠️ علامت خطر ثبت‌شده: ${redFlags.join("؛ ")} — ارزیابی این مورد در اولویت اول باشد.`
      : "علامت خطر صریحی در مکالمه ثبت نشده است؛ با این حال معاینه بالینی جایگزین شرح‌حال نیست.",
    hasMeds
      ? "فهرست کامل داروهای مصرفی و حساسیت دارویی پیش از تجویز دوباره کنترل شود."
      : "در صورت نیاز به تجویز، سابقه حساسیت دارویی پرسیده شود.",
  ];
  const doctorOpinion = doctorOpinionParts.join(" ");

  return { summary, keyFindings: keyFindings.slice(0, 8), redFlags: redFlags.slice(0, 6), severity, specialty, doctorOpinion };
}

export type { LocalMode };
