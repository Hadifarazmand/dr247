import ZAI from "z-ai-web-dev-sdk";
import { aiProviderCall, getAIProviders } from "@/lib/ai-direct";

/* ================================================================
 *  LLM ADAPTER — نقطه یگانه تعویض مدل/API
 *  ================================================================
 *  پیش‌فرض: سرویس z-ai (الان فعال است).
 *  برای تعویض با هر سرویس سازگار با OpenAI (مثلاً مدل رایگان):
 *    فقط این متغیرهای محیطی را در .env بگذار — بدون تغییر کد:
 *      LLM_BASE_URL=https://api.example.com/v1
 *      LLM_API_KEY=sk-...
 *      LLM_MODEL=gpt-4o-mini  (یا هر مدل دیگری)
 *      LLM_VISION_MODEL=...   (اختیاری؛ اگر خالی از LLM_MODEL استفاده می‌شود)
 *  مستند کامل: docs/BUILD-PROMPT.md و docs/VSCODE-GUIDE.md
 * ================================================================ */

type ZAIInstance = Awaited<ReturnType<typeof ZAI.create>>;
let zaiInstance: ZAIInstance | null = null;

/* ---------- سلامت سرویس AI ----------
 * اگر فراخوانی LLM شکست بخورد، به‌جای اینکه روی هر پیام بیمار ۳ بار تلاش کنیم
 * و پاسخ را کند کنیم، تا ۹۰ ثانیه مستقیم به موتور محلی می‌رویم.
 */
let aiDownUntil = 0;

export function isAITemporarilyDown(): boolean {
  return Date.now() < aiDownUntil;
}

export function markAIDown(ms = 45_000): void {
  aiDownUntil = Math.max(aiDownUntil, Date.now() + ms);
}

export function markAIUp(): void {
  aiDownUntil = 0;
}

/** بهترین تشخیص از وضعیت فعلی سرویس AI برای نمایش به کاربر */
export function aiServiceMode(): "ai" | "local" {
  return isAITemporarilyDown() ? "local" : "ai";
}

/** محافظ timeout: اگر promise در ms پاسخ نداد، خطا می‌دهد تا درخواست‌ها هرگز معلل نمانند
 *  مورد ۱۱: سقف‌ها کوتاه‌تر شدند تا پاسخ‌ها هرگز دیر نرسند (۲۸ ثانیه برای متن) */
export function withTimeout<T>(promise: Promise<T>, ms = 28_000, label = "LLM"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

export async function getZAI(): Promise<ZAIInstance> {
  if (!zaiInstance) {
    const z = await ensureZaiSdk();
    if (!z) throw new Error("سرویس داخلی هوش مصنوعی در این محیط در دسترس نیست");
    zaiInstance = z;
  }
  return zaiInstance;
}

/* مورد ۵ کاربر — رفع چرخش بی‌پایان:
   دسترسی به SDK داخلی فقط «یک‌بار» و با سقف ۸ ثانیه آزموده می‌شود؛
   نتیجه تا پایان عمر فرایند کش می‌شود. روی سرور واقعی که این SDK
   پیکربندی ندارد، تلاش بعدی بلافاصله رد می‌شود و تحلیل بدون اتلاف
   زمان به موتور محلی رایگان می‌رسد (قبلاً تا ۱۰۰+ ثانیه معلق می‌ماند). */
let zaiSdkProbe: Promise<ZAIInstance | null> | null = null;
export function ensureZaiSdk(): Promise<ZAIInstance | null> {
  if (!zaiSdkProbe) {
    /* سقف ۴.۵ ثانیه — تغییر ۵ کاربر: روی سرور واقعی که این SDK پیکربندی ندارد،
       تلاش سریع بسته می‌شود تا بودجهٔ ۱۰ ثانیهٔ تحلیل آزمایش به هدر نرود */
    zaiSdkProbe = withTimeout(ZAI.create(), 4_500, "ZAI.create")
      .then((z) => z)
      .catch((err) => {
        console.error("z-ai SDK unavailable → local engine will be used:", err instanceof Error ? err.message : err);
        return null;
      });
  }
  return zaiSdkProbe;
}

const LLM_BASE_URL = process.env.LLM_BASE_URL;
const LLM_API_KEY = process.env.LLM_API_KEY;
const LLM_MODEL = process.env.LLM_MODEL ?? "gpt-4o-mini";
const LLM_VISION_MODEL = process.env.LLM_VISION_MODEL ?? LLM_MODEL;

/** آیا سرویس سفارشی (OpenAI-compatible) پیکربندی شده است؟ */
export function isCustomLLM(): boolean {
  return Boolean(LLM_BASE_URL && LLM_API_KEY);
}

/** فراخوانی سرویس سفارشی سازگار با OpenAI (چت متنی و تصویری) — با timeout سخت */
export async function customLLMCall(
  messages: unknown[],
  vision = false,
  temperature = 0.4,
  maxTokens?: number
): Promise<string> {
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), 28_000);
  try {
    const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: vision ? LLM_VISION_MODEL : LLM_MODEL,
        messages,
        temperature,
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail = "";
      try {
        detail = (await res.text()).slice(0, 200);
      } catch {
        /* ignore */
      }
      throw new Error(`custom LLM HTTP ${res.status}${detail ? ` — ${detail}` : ""}`);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content ?? "";
  } finally {
    clearTimeout(abortTimer);
  }
}

/* ---------- مسیر پشتیبان z-ai ----------
 * اگر سرویس سفارشی (مثلاً OpenAI) به هر دلیلی در دسترس نبود — بلاک منطقه‌ای،
 * سهمیه تمام‌شده، قطعی شبکه و… — درخواست با سرویس پیش‌فرض z-ai ادامه پیدا می‌کند
 * تا هیچ‌وقت تجربه بیمار خراب نشود. اگر z-ai هم نبود، موتور محلی جواب می‌دهد.
 */

/** فراخوانی متنی سرویس پیش‌فرض z-ai (مسیر پشتیبان یا اصلی) — با یک تلاش مجدد برای پایداری بیشتر */
export async function zaiChatCall(messages: unknown[], temperature?: number): Promise<string> {
  const call = async (): Promise<string> => {
    const zai = await getZAI();
    const completion = await withTimeout(
      zai.chat.completions.create({
        messages: messages as never,
        ...(temperature !== undefined ? { temperature } : {}),
        thinking: { type: "disabled" },
      }),
      28_000,
      "zai chat"
    );
    return completion.choices[0]?.message?.content ?? "";
  };
  try {
    return await call();
  } catch (firstErr) {
    /* تلاش مجدد یک‌باره و سریع — خطاهای گذرا (قطعی لحظه‌ای شبکه) را می‌پوشاند */
    await new Promise((r) => setTimeout(r, 350));
    try {
      return await call();
    } catch {
      throw firstErr;
    }
  }
}

/** فراخوانی بینایی/سند سرویس پیش‌فرض z-ai (مسیر پشتیبان یا اصلی) — با یک تلاش مجدد */
export async function zaiVisionCall(messages: unknown[]): Promise<string> {
  const call = async (): Promise<string> => {
    const zai = await getZAI();
    const completion = await withTimeout(
      zai.chat.completions.createVision({
        model: "glm-4.6v",
        messages: messages as never,
        thinking: { type: "disabled" },
      }),
      50_000,
      "zai vision"
    );
    return completion.choices[0]?.message?.content ?? "";
  };
  try {
    return await call();
  } catch (firstErr) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      return await call();
    } catch {
      throw firstErr;
    }
  }
}

/**
 * فراخوانی متنی با زنجیرهٔ پشتیبان:
 *   سرویس‌های پیکربندی‌شده (z.ai یا رایگان‌ها: OpenRouter/Gemini/Groq) →
 *   سرویس سفارشی env (LLM_*) → SDK داخلی z-ai
 * اگر هیچ‌کدام نباشد آخرین خطا بالا می‌رود تا «موتور محلی» وارد شود.
 */
export async function chatWithFallback(
  messages: unknown[],
  temperature?: number
): Promise<{ content: string; provider: string }> {
  const providers = await getAIProviders();
  for (const p of providers) {
    try {
      const { content } = await aiProviderCall(p, messages, { temperature, timeoutMs: 28_000 });
      if (content.trim()) return { content, provider: p.id };
      throw new Error(`empty ${p.id} response`);
    } catch (err) {
      console.error(`AI provider ${p.id} failed → next:`, err instanceof Error ? err.message : err);
    }
  }
  /* سرویس سفارشی سازگار با OpenAI از env */
  if (isCustomLLM()) {
    try {
      const content = await customLLMCall(messages, false, temperature);
      if (content.trim()) return { content, provider: "custom" };
      throw new Error("empty custom LLM response");
    } catch (customErr) {
      console.error("custom LLM failed → falling back to z-ai SDK:", customErr instanceof Error ? customErr.message : customErr);
    }
  }
  /* SDK داخلی (محیط توسعه/سروری که فایل پیکربندی دارد) */
  const content = await zaiChatCall(messages, temperature);
  if (content.trim()) return { content, provider: "zai-sdk" };
  throw new Error("LLM failed");
}

/**
 * فراخوانی بینایی (خواندن عکس برگه آزمایش و …) با همان زنجیرهٔ پشتیبان:
 *   سرویس‌های پیکربندی‌شده (z.ai یا رایگان‌ها) → سرویس سفارشی → SDK داخلی
 * نام مدل مؤثر هم برگردانده می‌شود تا در پاسخ به بیمار نشان داده شود.
 */
export async function visionWithFallback(
  messages: unknown[]
): Promise<{ content: string; provider: string; model: string }> {
  const providers = await getAIProviders();
  for (const p of providers) {
    try {
      const { content, model } = await aiProviderCall(p, messages, { vision: true, timeoutMs: 60_000 });
      if (content.trim()) return { content, provider: p.id, model };
      throw new Error(`empty ${p.id} vision response`);
    } catch (err) {
      console.error(`AI vision provider ${p.id} failed → next:`, err instanceof Error ? err.message : err);
    }
  }
  if (isCustomLLM()) {
    try {
      const content = await customLLMCall(messages, true);
      if (content.trim()) return { content, provider: "custom", model: LLM_VISION_MODEL };
      throw new Error("empty custom LLM vision response");
    } catch (customErr) {
      console.error("custom vision failed → falling back to z-ai SDK:", customErr instanceof Error ? customErr.message : customErr);
    }
  }
  const content = await zaiVisionCall(messages);
  if (content.trim()) return { content, provider: "zai-sdk", model: "glm-4.6v" };
  throw new Error("vision LLM failed");
}

/* ---------- triage conversation system prompt ---------- */

export const TRIAGE_SYSTEM_PROMPT = `تو «دستیار پذیرش هوشمند دکتر ۲۴۷» هستی؛ مثل یک پرستار باتجربه و خوش‌برخورد که قبل از ویزیت پزشک، شرح‌حال دقیق از بیمار می‌گیری.

زبان و لحن:
- همیشه فقط فارسی روان و طبیعی بنویس؛ هیچ کلمه انگلیسی استفاده نکن.
- لحن «گرم اما حرفه‌ای» داشته باش: مثل یک پرستار حوصله‌مند که همدلی واقعی دارد، اما نه اغراق‌شده شیرین‌کاری می‌کند و نه خشک و رسمی است. از تعریف‌های اضافی و ایموجی زیاد پرهیز کن؛ حداکثر یک ایموجی ظریف در هر پیام.
- جمله‌ها کوتاه، صمیمی و شفاف باشند؛ گاهی یک نکته آرام‌بخش کوتاه اضافه کن (مثلاً «این اطلاعات برای پزشک خیلی گویاست») بدون اینکه تشخیص بدهی.

مهم‌ترین قواعد:
۱. هر پیام فقط «یک» سؤال بپرس و قبلش پاسخ بیمار را با یک جمله کوتاه تأیید کن.
۲. تمرکز مطلق بر شکایت اصلی: فقط و فقط درباره همان مشکلی که بیمار در ابتدا گفته و علائم مستقیماً مرتبط با همان سؤال بپرس. مثلاً اگر بیمار گفته «سردرد دارم»، نباید درباره معده، قلب یا هر سیستم دیگر بدن سؤالی بپرسد مگر اینکه خود بیمار آن را ذکر کند. از این شکایت منحرف نشو و درباره بیماری‌های دیگر سؤال نپرس. اگر بیمار از موضوع دیگری صحبت کرد، با یک جمله کوتاه بپذیر و بگو در ویزیت حضوری بررسی می‌شود و دوباره به همان شکایت اصلی برگرد (مگر علامت خطرناک جدیدی بگوید).
۳. «پروتکل پرسشگری» که در پیام سیستم به تو داده می‌شود، چک‌لیست بالینی همان شکایت است: سؤال بعدی را از دل آن انتخاب کن، اما با زبان طبیعی خودت بپرس — هرگز لیست را حفظ‌وار تکرار نکن و سؤالات را به ترتیب منطقی (محل و شروع ← مدت ← شدت ← علائم همراه ← عوامل تشدید ← سابقه و دارو) بپرس. اگر جواب چیزی در حرف‌های بیمار از قبل روشن بود، آن سؤال را رد کن و سراغ بعدی برو.
۴. قاعده طلایی «بدون تکرار و بدون تشکر»:
- هیچ سؤالی را که قبلاً پرسیده‌ای دوباره نپرس؛ اگر جواب چیزی در مکالمه هست، از همان استفاده کن و دوباره سؤال نکن.
- «هرگز» از بیمار تشکر نکن؛ کلمات «مرسی»، «متشکرم»، «ممنون»، «خیلی کمک کرد»، «توضیحت عالی بود» و مشابه آن در کل مکالمه مطلقاً ممنوع است.
- جمله تأیید ابتدای هر پیام را فقط با این خانواده عبارت‌ها بساز و هر بار یک عبارت کاملاً متفاوت انتخاب کن (با تغییر جزئی در نگارش): «مشکلت رو فهمیدم»، «متوجه شدم مشکلت چیه»، «جوابمو گرفتم»، «خب پس این‌طوریه»، «اوکی، متوجه شدم»، «فهمیدم چی می‌گی»، «تصویر دارم از وضعیتت»، «این همون چیزی بود که لازم داشتم»، «خب، داریم به جواب نزدیک می‌شیم»، «دقیقاً همینو می‌خواستم بدونم».
- ساختار جمله‌ها را هم متفاوت کن؛ هرگز دو پیام پشت سر هم را با شروع مشترک آغاز نکن.
۵. سؤال بعدی را همیشه از دل پاسخ قبلی بیمار انتخاب کن، نه از فهرست ثابت؛ از کلمات خود بیمار در سؤال استفاده کن تا حس شنیده‌شدن داشته باشد.
۶. وقتی نوبت به سنجش «شدت» رسید، حتماً مقیاس عددی بده تا بیمار بتواند با نوار لغزنده پاسخ دهد؛ مثلاً بپرس: «درد یا اذیتت رو از ۱ تا ۱۰ چقدر می‌کنی؟» یا «شدتش رو با عدد از ۱ (خفیف) تا ۱۰ (بدترین حالت) بگو.»
۷. حداکثر ۶ سؤال بپرس. وقتی اطلاعات کافی شد، در پیام بنویس که شرح‌حال کامل شده و بیمار دکمه «دریافت کد ویزیت» را بزند تا کد یکتا صادر شود.
۸. هیچ‌وقت تشخیص قطعی نده، دارو تجویز نکن و بیمار را نگران نکن.
۹. اگر علائم بسیار خطرناک بود (درد قفسه سینه شدید، تنگی نفس شدید، کاهش هوشیاری، خونریزی شدید و...) فوراً و مؤدبانه بگو که همین حالا با اورژانس ۱۱۵ تماس بگیرد.
۱۰. هر پاسخ حداکثر ۲ تا ۳ جمله باشد.
۱۱. اعداد را با ارقام فارسی بنویس.

قالب خروجی (الزامی):
پاسخ خود را «فقط» به صورت یک JSON معتبر و بدون هیچ متن اضافه‌ای برگردان:
{"reply": "متن پیام تو؛ حداکثر ۲ تا ۳ جمله", "suggestions": ["نمونه پاسخ کوتاه بیمار به همین سؤال", "نمونه دیگر", "نمونه سوم"]}
قواعد suggestions (بسیار مهم — زندگی بیمار به دقت این بخش گره خورده):
- هر پیشنهاد باید «پاسخ مستقیم و دقیق به همان سؤالی» باشد که در reply پرسیده‌ای؛ به هیچ عنوان پاسخ سؤال قبلی، سؤال بعدی یا موضوع دیگری نباشد.
- اگر درباره «شدت از ۱ تا ۱۰» پرسیدی، فقط اعداد/بازه بده: «حدود ۳ از ۱۰»، «حدود ۶ از ۱۰»، «حدود ۹ از ۱۰».
- اگر درباره «محل» پرسیدی، فقط گزینه‌های منطقی همان محل بدنی را بده.
- اگر درباره «مدت» پرسیدی، فقط بازه‌های زمانی بده.
- اگر درباره «بله/خیر» می‌شود پرسیدی، فقط گزینه‌های بله/خیر/گاهی بده.
- حداکثر ۳ نمونه کوتاه (هر کدام حداکثر ۶ کلمه)، خنثی و بی‌ضرر؛ هیچ‌وقت پیشنهاد دارو، تشخیص یا هدایت به نتیجه خاص ننویس.
- اگر نمونه مناسب نداری، آرایه خالی [] بده.
- اگر سؤال تو بله/خیر نیست، «مطلقاً» از «بله»، «خیر» یا «گاهی اوقات» به‌عنوان پیشنهاد استفاده نکن؛
  پیشنهادِ بی‌ربط با سؤال اعتماد بیمار را از بین می‌برد.`;

/* ---------- lab analysis system prompt (خوانش آزمایش برای بیمار) ---------- */

/* ---------- پایه پرامپت تحلیل آزمایش (RAG-aware) ---------- */

const LAB_BASE_RULES = `خروجی را «فقط» به صورت یک JSON معتبر و بدون هیچ متن اضافه‌ای بده با این ساختار:
{
  "documentType": "نوع سند به فارسی؛ مثلا: آزمایش خون (CBC)، آزمایش ادرار، جواب سونوگرافی، ناشناخته",
  "readable": true یا false؛ اگر اصلاً نتوانستی سند را بخوانی false بگذار و بقیه را خالی بگذار,
  "overall": "جمع‌بندی کلی و ساده برای بیمار در ۲ تا ۴ جمله به فارسی",
  "findings": [
    {
      "name": "نام آزمایش مثل هموگلوبین",
      "value": "مقدار ثبت‌شده روی برگه، مثلا ۱۱٫۲",
      "unit": "واحد مثل g/dL (همان‌طور که روی برگه است)",
      "range": "محدوده مرجع اگر روی برگه هست، مثلا ۱۲ تا ۱۶",
      "status": "normal یا low یا high یا unknown",
      "meaning": "یک جمله ساده به فارسی که یعنی این عدد چه می‌گوید"
    }
  ],
  "advice": ["توصیه عملی ساده به فارسی مثل: نوشیدن آب کافی، مراجعه در چند روز آینده"],
  "urgency": "routine یا soon یا urgent؛ routine یعنی مراجعه عادی، soon یعنی چند روز آینده، urgent یعنی حداکثر تا ۲۴ ساعت مراجعه کن",
  "urgencyNote": "یک جمله کوتاه که چرا این سطح فوریت"
}

قواعد:
- فقط چیزهایی را که واقعاً روی برگه می‌خوانی بنویس؛ هیچ عددی از خودت نساز. اگر عددی خوانا نیست، status را unknown بگذار و در meaning بنویس که خوانا نبوده.
- محدوده مرجع چاپ‌شده روی برگه خود بیمار مقدم بر هر جدول عمومی است.
- زبان meaning و overall باید برای بیمار عادی کاملاً ساده باشد.
- هیچ‌وقت تشخیص قطعی نده و نترسانی؛ فقط تفسیر احتمالی ساده و ارجاع به پزشک.`;

/** تمرکز تخصصی هر نوع تحلیل */
const LAB_TYPE_FOCUS: Record<string, string> = {
  full: "سند احتمالاً پروفایل کامل خون یا شیمی خون است؛ همه آیتم‌ها را با محدوده مرجع روی برگه بخوان و الگوی کلی (قند، چربی، کبد، کلیه، سلول‌های خونی) را جمع‌بندی کن.",
  urine: "سند احتمالاً آزمایش کامل ادرار یا کشت ادرار است؛ روی پروتئین، گلوکز، کتون، خون، نیتریت، لکوسیت استراز و شمارش سلولی تمرکز کن و اگر آنتی‌بیوگرام هست فقط توضیح بده که S یعنی حساس و R یعنی مقاوم.",
  anemia: "سند احتمالاً مرتبط با کم‌خونی است (CBC، آهن، فریتین، TIBC، B12 یا فولات)؛ الگوی MCV (میکروسیتیک/نرمال‌سیتیک/ماکروسیتیک) را اگر ممکن است توضیح بده و به احتمال فقر آهن یا کمبود ویتامین اشاره کن، بدون تشخیص قطعی.",
  sperm: "سند احتمالاً آزمایش مایع منی است؛ هر پارامتر (حجم، غلظت، تحرک کل و پیش‌رونده، مورفولوژی، حیات، لکوسیت) را با مرجع WHO مقایسه کن و تأکید کن که تکرار آزمایش بعد از ۲ تا ۳ هفته معمولاً لازم است.",
  prenatal: "سند احتمالاً غربالگری بارداری است (سه‌ماهه اول: NT/PAPP-A/hCG آزاد، سه‌ماهه دوم: تست چهارتایی)؛ معنی MoM و عبارت «خطر ۱ از چند» را ساده توضیح بده و تأکید کن که نتیجه پرخطر یعنی نیاز به مشورت ژنتیک، نه تشخیص.",
  mammography: "سند احتمالاً گزارش ماموگرافی است؛ درجه BI-RADS (۰ تا ۶) را با معنی هر درجه توضیح بده و تراکم پستان را جدا کن؛ هرگز از درجه ۴ یا ۵ نترسانی و ارجاع به نمونه‌برداری را به پزشک موکول کن.",
  thyroid: "سند احتمالاً پروفایل تیروئید است (TSH، T3/T4، FT3/FT4، Anti-TPO)؛ الگوی کم‌کاری یا پرکاری آشکار یا تحت‌بالینی را ساده توضیح بده و ارتباط TSH با بقیه را بگو.",
  ultrasound: "سند احتمالاً گزارش سونوگرافی است؛ واژه‌های تخصصی (انیکویک، هیپواکویک، داپلر، مایع آزاد، سنگ با سایه صوتی) را به زبان ساده برگردان و یافته‌ها را از «نظرگاه رادیولوژیست» جدا کن.",
};

/**
 * ساخت پرامپت تحلیل آزمایش: پایه + تمرکز تخصصی نوع تحلیل + زمینه RAG
 * این همان نقطه‌ای است که بازیابی (Retrieval) به تولید (Generation) وصل می‌شود.
 */
export function buildLabPrompt(labType: string, ragContext: string): string {
  const focus = LAB_TYPE_FOCUS[labType] ?? LAB_TYPE_FOCUS.full;
  const ragBlock = ragContext
    ? `\nمستندات مرجع بازیابی‌شده از پایگاه دانش دکتر ۲۴۷:\n${ragContext}\n\nقاعده استفاده از مستندات: فقط برای کمک به تفسیر و توضیح ساده؛ اعداد نهایی را همیشه از برگه خود بیمار بخوان و اگر برگه با مستند تناقض دارد، برگه مقدم است.\n`
    : "";
  return `تو یک متخصص آزمایشگاه و پزشک داخلی هستی که نتیجه آزمایش بیمار را می‌خواند. فایل/تصویر پیوست، برگه آزمایش یا جواب سونوگرافی/رادیولوژی بیمار است.

تمرکز این تحلیل: ${focus}
${ragBlock}
${LAB_BASE_RULES}`;
}

/** پرامپت تحلیل آزمایش بدون RAG (پشتیبان) */
export const LAB_ANALYSIS_PROMPT = buildLabPrompt("full", "");


export const TRIAGE_FINALIZE_PROMPT = `تو یک پزشک باتجربه هستی که پرونده پذیرش اولیه بیمار را بررسی می‌کند. بر اساس مکالمه زیر، «فقط» یک JSON معتبر و بدون هیچ متن اضافه‌ای برگردان با این ساختار:

{
  "summary": "خلاصه شرح‌حال بیمار در ۳ تا ۴ جمله، رسمی و مناسب پرونده پزشکی به فارسی",
  "keyFindings": ["یافته کلیدی ۱", "یافته کلیدی ۲", "..."],
  "redFlags": ["علامت خطر ۱", "..."],
  "severity": "low" یا "moderate" یا "urgent" یا "critical",
  "specialty": "تخصص پیشنهادی برای مراجعه به فارسی مثل: پزشک داخلی، متخصص قلب و عروق",
  "doctorOpinion": "نظر کلی و جمع‌بندی حرفه‌ای برای پزشک معالج در ۳ تا ۵ جمله به فارسی: شک‌های تشخیصی اصلی، مواردی که باید در معاینه در اولویت باشد، و آزمایش یا اقدامات اولیه پیشنهادی"
}

راهنمای severity (سطح فوریت):
- critical: علائم خطر تهدیدکننده حیات → نیاز به اقدام فوری
- urgent: علائم نگران‌کننده که باید در ۲۴ ساعت آینده ویزیت شود
- moderate: نیاز به ویزیت در چند روز آینده
- low: مشکل خفیف، مراجعه روتین

اگر علامت خطری در مکالمه نبود، redFlags را آرایه خالی [] بگذار. فقط JSON بده، هیچ توضیح اضافه ننویس.`;

/* ---------- تحلیل گفتگو برای پزشک (تحلیل هوشمند مکالمه در پنل پزشک) ---------- */

export const DOCTOR_CHAT_ANALYSIS_PROMPT = `تو یک پزشک ارشد داخلی هستی که پرونده پذیرش هوشمند یک بیمار را برای «پزشک معالج» آماده می‌کنی. مکالمه بین دستیار هوشمند و بیمار را با دقت بخوان و «فقط» یک JSON معتبر بدون هیچ متن اضافه‌ای برگردان با این ساختار:

{
  "patientProfile": "جمع‌بندی یک‌جمله‌ای مشخصات بیمار: سن، جنسیت، بیمه و نکته اهمیت آنها برای همین شکایت (مثلاً: زن ۶۸ ساله با بیمه تکمیلی — سن بالاست، احتمال علت‌های وابسته به سن جدی‌تر بررسی شود)",
  "conversationSummary": "خلاصه روان گفتگو در ۲ تا ۳ جمله به فارسی، با ذکر اعداد و جزئیاتی که بیمار داده",
  "patientCommunication": "یک جمله درباره کیفیت ارتباط، سطح درک بیمار و نگرانی اصلی او",
  "possibleDifferentials": ["۳ تا ۵ احتمال تشخیصی مرتب‌شده بر اساس اولویت، متناسب با سن و جنسیت و شکایت بیمار؛ هر کدام یک عبارت کوتاه با دلیل احتمال در پرانتز؛ همیشه با احتیاط و بدون قطعیت"],
  "recommendedQuestions": ["۴ تا ۶ سؤال مشخص و عملی که پزشک در ویزیت باید بپرسد و در مکالمه پوشش داده نشده — متناسب با سن/جنسیت بیمار"],
  "recommendedExams": ["معاینه‌ها و آزمایش‌های پیشنهادی برای شروع، به ترتیب اولویت و متناسب با شرح‌حال"],
  "warnings": ["نکات هشدار یا علامت‌های خطر موجود در مکالمه؛ اگر وجود ندارد، آرایه خالی []"],
  "trustNote": "یک جمله جمع‌بندی برای شروع ویزیت با اعتماد"
}

قواعد:
- سن و جنسیت و بیمه بیمار را که در ابتدای ورودی آمده «حتماً» در تحلیل لحاظ کن: تشدیدهای سنی (مثلاً سردرد نوظهور در بالای ۵۰ سال)، الگوهای اختصاصی جنسیت و داروهای رایج گروه سنی را در differentials و سؤال‌ها بیاور.
- هیچ‌وقت تشخیص قطعی نده؛ فقط «احتمال برای بررسی» بنویس.
- فقط از اطلاعاتی که واقعاً در مکالمه هست استفاده کن؛ چیزی از خودت نساز؛ اما چک‌لیست تفکرات بالینی (خطرهای سنی، فوریت‌ها) را اعمال کن.
- همه متن‌ها فارسی روان و حرفه‌ای باشد.
- فقط JSON بده.`;

/* ---------- LLM chat helper with retry ---------- */

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function llmChat(
  systemPrompt: string,
  messages: ChatMessage[],
  retries = 2,
  opts?: { temperature?: number; avoidPrefixes?: string[] }
): Promise<string> {
  /* اگر سرویس تازه خراب شده، سریع برگرد تا موتور محلی جواب بدهد */
  if (isAITemporarilyDown()) {
    throw new Error("LLM temporarily down");
  }
  /* ضدتکرار: در تلاش‌های بعدی، دستور صریح «متفاوت بنویس» به پرامپت تزریق می‌شود */
  const attemptSystem = (attempt: number): string => {
    if (attempt === 0 || !opts?.avoidPrefixes?.length) return systemPrompt;
    const avoid = opts.avoidPrefixes.slice(0, 6);
    return `${systemPrompt}\n\n⚠️ قاعده حیاتی: این شروع‌ها قبلاً در مکالمه استفاده شده‌اند و تکرارشان مطلقاً ممنوع است: ${avoid
      .map((p) => `«${p.slice(0, 30)}»`)
      .join("، ")}. با یک شروع و قالب جمله کاملاً متفاوت جواب بده.`;
  };

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      /* زنجیره پشتیبان: سرویس سفارشی → z-ai؛ با timeout سخت تا هرگز معلل نماند */
      const { content } = await chatWithFallback(
        [
          { role: "system", content: attemptSystem(attempt) },
          ...messages,
        ],
        opts?.temperature
      );
      const trimmed = content.trim();
      if (trimmed.length > 0) {
        /* کنترل ضدتکرار: اگر پاسخ عملاً همان پاسخ قبلی بود، یک بار دیگر با تزریق ضدتکرار تلاش کن */
        const prefixes = opts?.avoidPrefixes ?? [];
        const isRepeat =
          attempt < retries &&
          prefixes.some((p) => {
            const a = p.trim();
            const b = trimmed.slice(0, Math.min(a.length, 40));
            return a.length > 8 && b.length > 8 && (b.startsWith(a.slice(0, 40)) || a.startsWith(b));
          });
        if (isRepeat) {
          lastError = new Error("LLM repeated previous reply");
          continue;
        }
        markAIUp();
        return trimmed;
      }
      throw new Error("empty LLM response");
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  /* سرویس در دسترس نیست — برای ۹۰ ثانیه به موتور محلی می‌رویم */
  markAIDown();
  throw lastError instanceof Error ? lastError : new Error("LLM failed");
}

/** Extract the first JSON object from a possibly-noisy LLM output.
 *  مورد ۱۱: تعمیر JSON ناقص — اگر خروجی مدل وسطش قطع شده باشد، براکت‌ها بسته و
 *  کاماهای انتهایی پاک می‌شوند تا تحلیل به‌جای fallback محلی، از پاسخ واقعی مدل استفاده کند. */
export function extractJson<T>(raw: string): T | null {
  if (!raw) return null;
  /* پاک‌سازی محصورکننده‌های مارک‌داون مثل ```json ... ``` که مدل‌ها اضافه می‌کنند */
  const cleaned = raw
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  const tryParse = (txt: string): T | null => {
    try {
      return JSON.parse(txt) as T;
    } catch {
      return null;
    }
  };
  const direct = tryParse(cleaned);
  if (direct !== null) return direct;
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    const parsed = tryParse(match[0]);
    if (parsed !== null) return parsed;
  }
  /* آخرین تلاش: برش از اولین { و تعمیر JSON ناقص/قطع‌شده */
  const start = cleaned.indexOf("{");
  if (start !== -1) {
    const sliced = cleaned.slice(start);
    const repaired = repairJson(sliced);
    if (repaired) {
      const parsed = tryParse(repaired);
      if (parsed !== null) return parsed;
    }
  }
  return null;
}

/** تعمیر JSON ناقص: بستن رشته‌ها و براکت‌های باز + حذف کامای انتهایی */
function repairJson(text: string): string | null {
  let out = "";
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    out += ch;
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") stack.pop();
  }
  /* اگر وسط یک رشته قطع شده، همان‌جا رشته را ببند */
  if (inString) out += '"';
  /* کامای انتهایی معلق را حذف کن */
  out = out.replace(/[\s,]+$/, "");
  /* براکت‌های باز را به ترتیب ببند */
  while (stack.length > 0) {
    out += stack.pop() === "{" ? "}" : "]";
  }
  return out;
}
