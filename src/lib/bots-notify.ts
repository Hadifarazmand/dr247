import { db } from "@/lib/db";

/* ============================================================
   پل اعلان بله و تلگرام — دکتر۲۴۷
   هر رویداد ثبت‌شدهٔ سایت (ویزیت، سفارش دارو، ثبت‌نام، روانکاوی،
   پرستاری، همکاری، پرداخت) به‌صورت یک پیام متنی برای مدیر
   در بله یا تلگرام فرستاده می‌شود.

   • بله: سرورهای ایرانی، API مستقیم tapi.bale.ai بدون فیلتر کار می‌کند.
   • تلگرام: api.telegram.org از داخل ایران فیلتر است؛ برای همین
     «آدرس پایهٔ API» قابل تغییر است — می‌توانید یک Worker سبک روی
     Cloudflare بسازید (رایگان) و آدرسش را در پنل ادمین وارد کنید
     تا پیام‌ها از مسیر همان Worker به تلگرام برسند.

   • توکن و شناسهٔ چت از ربات گرفته می‌شود و در پنل ادمین (تب تنظیمات)
     وارد می‌شود؛ همه‌چیز در جدول Setting دیتابیس ذخیره می‌شود و با
     ری‌استارت سرور هم حفظ می‌شود.

   • هیچ‌وقت روند اصلی سایت را نمی‌شکند: خطای ارسال فقط لاگ می‌شود.
   ============================================================ */

export const NOTIFY_SETTING_KEYS = {
  enabled: "notifyBotsEnabled",
  baleToken: "notifyBaleToken",
  baleChat: "notifyBaleChat",
  baleApiBase: "notifyBaleApiBase",
  tgToken: "notifyTelegramToken",
  tgChat: "notifyTelegramChat",
  tgApiBase: "notifyTelegramApiBase",
  events: "notifyBotsEvents",
} as const;

/** انواع رویدادهایی که می‌توانند اعلان بله/تلگرام بسازند */
export type BotEventKind =
  | "visit" /* ویزیت حضوری/آنلاین جدید */
  | "medOrder" /* سفارش دارو */
  | "register" /* ثبت‌نام کاربر جدید */
  | "counseling" /* فرم روانکاوی و مشاوره */
  | "nursing" /* درخواست پرستاری در منزل */
  | "partner" /* درخواست همکاری */
  | "payment" /* پرداخت/فیش واریزی */
  | "info"; /* پیام عمومی سامانه */

export const BOT_EVENT_LABELS: Record<BotEventKind, string> = {
  visit: "ویزیت جدید",
  medOrder: "سفارش دارو",
  register: "ثبت‌نام کاربر",
  counseling: "روانکاوی و مشاوره",
  nursing: "پرستاری در منزل",
  partner: "درخواست همکاری",
  payment: "پرداخت",
  info: "پیام سامانه",
};

const ALL_KINDS: BotEventKind[] = [
  "visit",
  "medOrder",
  "register",
  "counseling",
  "nursing",
  "partner",
  "payment",
  "info",
];

export interface BotsNotifyConfig {
  enabled: boolean;
  baleToken: string;
  baleChat: string;
  baleApiBase: string;
  tgToken: string;
  tgChat: string;
  tgApiBase: string;
  events: Record<BotEventKind, boolean>;
}

export const DEFAULT_BALE_API_BASE = "https://tapi.bale.ai";
export const DEFAULT_TELEGRAM_API_BASE = "https://api.telegram.org";

async function readSetting(key: string): Promise<string> {
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? "";
}

function cleanBase(base: string): string {
  const b = base.trim().replace(/\/+$/, "");
  return b || "";
}

/** خواندن کامل تنظیمات پل — با مقادیر پیش‌فرض منطقی */
export async function readBotsNotifyConfig(): Promise<BotsNotifyConfig> {
  const [enabled, baleToken, baleChat, baleApiBase, tgToken, tgChat, tgApiBase, eventsRaw] =
    await Promise.all([
      readSetting(NOTIFY_SETTING_KEYS.enabled),
      readSetting(NOTIFY_SETTING_KEYS.baleToken),
      readSetting(NOTIFY_SETTING_KEYS.baleChat),
      readSetting(NOTIFY_SETTING_KEYS.baleApiBase),
      readSetting(NOTIFY_SETTING_KEYS.tgToken),
      readSetting(NOTIFY_SETTING_KEYS.tgChat),
      readSetting(NOTIFY_SETTING_KEYS.tgApiBase),
      readSetting(NOTIFY_SETTING_KEYS.events),
    ]);

  let events: Record<BotEventKind, boolean> = {
    visit: true,
    medOrder: true,
    register: true,
    counseling: true,
    nursing: true,
    partner: true,
    payment: true,
    info: true,
  };
  try {
    const parsed = JSON.parse(eventsRaw || "{}") as Partial<Record<BotEventKind, boolean>>;
    for (const k of ALL_KINDS) {
      if (typeof parsed[k] === "boolean") events[k] = parsed[k];
    }
  } catch {
    /* پیش‌فرض: همهٔ رویدادها روشن */
  }

  return {
    enabled: enabled === "1",
    baleToken: baleToken.trim(),
    baleChat: baleChat.trim(),
    baleApiBase: cleanBase(baleApiBase) || DEFAULT_BALE_API_BASE,
    tgToken: tgToken.trim(),
    tgChat: tgChat.trim(),
    tgApiBase: cleanBase(tgApiBase) || DEFAULT_TELEGRAM_API_BASE,
    events,
  };
}

/** ذخیره تنظیمات — فقط فیلدهای ارسال‌شده عوض می‌شوند */
export async function saveBotsNotifyConfig(
  patch: Partial<
    Pick<
      BotsNotifyConfig,
      "enabled" | "baleToken" | "baleChat" | "baleApiBase" | "tgToken" | "tgChat" | "tgApiBase" | "events"
    >
  >
): Promise<void> {
  const upsert = async (key: string, value: string) => {
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  };

  if (typeof patch.enabled === "boolean") await upsert(NOTIFY_SETTING_KEYS.enabled, patch.enabled ? "1" : "0");
  if (typeof patch.baleToken === "string") await upsert(NOTIFY_SETTING_KEYS.baleToken, patch.baleToken.trim());
  if (typeof patch.baleChat === "string") await upsert(NOTIFY_SETTING_KEYS.baleChat, patch.baleChat.trim());
  if (typeof patch.baleApiBase === "string") await upsert(NOTIFY_SETTING_KEYS.baleApiBase, cleanBase(patch.baleApiBase));
  if (typeof patch.tgToken === "string") await upsert(NOTIFY_SETTING_KEYS.tgToken, patch.tgToken.trim());
  if (typeof patch.tgChat === "string") await upsert(NOTIFY_SETTING_KEYS.tgChat, patch.tgChat.trim());
  if (typeof patch.tgApiBase === "string") await upsert(NOTIFY_SETTING_KEYS.tgApiBase, cleanBase(patch.tgApiBase));
  if (patch.events && typeof patch.events === "object") {
    const current = await readBotsNotifyConfig();
    const merged = { ...current.events };
    for (const k of ALL_KINDS) {
      if (typeof patch.events?.[k] === "boolean") merged[k] = patch.events[k];
    }
    await upsert(NOTIFY_SETTING_KEYS.events, JSON.stringify(merged));
  }
}

export interface BotsSendResult {
  bale: { attempted: boolean; ok: boolean; error?: string; hint?: string };
  telegram: { attempted: boolean; ok: boolean; error?: string; hint?: string };
}

/* ============================================================
   تشخیص خطا — خطاهای رایج API بله/تلگرام را به پیام فارسی +
   راهنمای رفع تبدیل می‌کند تا ادمین بداند دقیقاً چه چیزی غلط است.
   ============================================================ */
export function describeBotError(status: number, description: string | undefined, fallback: string): { error: string; hint: string } {
  const d = (description || fallback || "").toLowerCase();
  if (status === 401 || d.includes("unauthorized") || d.includes("token")) {
    return {
      error: "توکن ربات نادرست است (Unauthorized)",
      hint: "توکن را کامل و بدون فاصله از BotFather کپی کنید — شکل درست: 123456:AA... (عدد جلوی دونقطه، بخش دوم حروف/عدد).",
    };
  }
  if (d.includes("chat not found")) {
    return {
      error: "شناسهٔ چت پیدا نشد (chat not found)",
      hint: "اول به ربات یک پیام بدهید (/start) بعد Chat ID را بگیرید؛ برای گروه حتماً شناسهٔ منفی کامل مثل -1001234567890.",
    };
  }
  if (d.includes("forbidden") || status === 403) {
    return {
      error: "ربات اجازهٔ ارسال به این چت را ندارد (Forbidden)",
      hint: "کاربر هنوز ربات را استارت نکرده یا ربات از گروه حذف شده است — یک بار /start بزنید.",
    };
  }
  if (status === 429 || d.includes("too many")) {
    return { error: "تعداد پیام‌ها از حد مجاز گذشت", hint: "چند دقیقه صبر کنید؛ ربات‌ها حدود ۳۰ پیام در ثانیه مجازند." };
  }
  if (d.includes("group chat was upgraded") || d.includes("migrated")) {
    return { error: "این گروه به سوپرگروه تبدیل شده", hint: "Chat ID جدید گروه را دوباره از getUpdates بگیرید و جایگزین کنید." };
  }
  if (d.includes("bad request") && d.includes("chat_id")) {
    return { error: "شکل Chat ID نامعتبر است", hint: "شناسهٔ چت باید عددی باشد (مثلاً 123456789) یا نام کاربری کانال با @ شروع شود." };
  }
  return { error: description || fallback, hint: "تنظیمات را با راهنمای PDF مقایسه کنید و با دکمهٔ «پیام آزمایشی» دوباره تست بگیرید." };
}

/** ارسال یک پیام متنی به هر دو کانال — نتیجهٔ هر کدام جداگانه برمی‌گردد.
 *  تقویت‌شده: یک تلاش مجدد خودکار برای خطاهای شبکه + راهنمای فارسی خطاها. */
export async function sendBotsMessage(text: string): Promise<BotsSendResult> {
  const cfg = await readBotsNotifyConfig();
  const result: BotsSendResult = {
    bale: { attempted: false, ok: false },
    telegram: { attempted: false, ok: false },
  };
  if (!cfg.enabled) {
    result.bale.error = "پل اعلان خاموش است";
    result.telegram.error = "پل اعلان خاموش است";
    return result;
  }

  const sendOne = async (
    label: "bale" | "telegram",
    base: string,
    token: string,
    chat: string
  ): Promise<void> => {
    const slot = result[label];
    if (!token || !chat) {
      slot.error = "توکن یا شناسهٔ چت تنظیم نشده";
      return;
    }
    slot.attempted = true;
    /* تا دو تلاش: بار اول مستقیم؛ اگر شبکه خطا داد، بعد از مکث کوتاه دوباره */
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(`${base}/bot${encodeURIComponent(token)}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: chat, text: text.slice(0, 3500) }),
          signal: AbortSignal.timeout(9000),
        });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
        if (res.ok && data?.ok === true) {
          slot.ok = true;
          slot.error = undefined;
          return;
        }
        /* خطای منطقی API — تلاش مجدد فایده ندارد، همین‌جا با راهنما تمام می‌شود */
        const mapped = describeBotError(res.status, data?.description, `HTTP ${res.status}`);
        slot.error = mapped.error;
        slot.hint = mapped.hint;
        return;
      } catch (err) {
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        slot.error =
          err instanceof Error
            ? err.name === "TimeoutError"
              ? "مهلت ارسال تمام شد (شبکه/فیلترینگ)"
              : err.message
            : "خطای ناشناختهٔ ارسال";
        if (slot.error.includes("فیلترینگ")) slot.hint = "اگر کانال تلگرام است، آدرس پایهٔ API را روی یک رلهٔ خارجی تنظیم کنید؛ بله از سرور ایران مستقیم کار می‌کند.";
      }
    }
  };

  await Promise.all([
    sendOne("bale", cfg.baleApiBase, cfg.baleToken, cfg.baleChat),
    sendOne("telegram", cfg.tgApiBase, cfg.tgToken, cfg.tgChat),
  ]);

  return result;
}

/** تست سلامت توکن ربات با getMe — بدون فرستادن پیام؛ برای عیب‌یابی سریع پنل */
export async function verifyBotToken(base: string, token: string): Promise<{ attempted: boolean; ok: boolean; botName?: string; error?: string; hint?: string }> {
  if (!token) return { attempted: false, ok: false, error: "توکن وارد نشده" };
  try {
    const res = await fetch(`${base}/bot${encodeURIComponent(token)}/getMe`, { signal: AbortSignal.timeout(8000) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: { username?: string; first_name?: string }; description?: string } | null;
    if (res.ok && data?.ok === true) {
      return { attempted: true, ok: true, botName: data.result?.username ? `@${data.result.username}` : data.result?.first_name };
    }
    const mapped = describeBotError(res.status, data?.description, `HTTP ${res.status}`);
    return { attempted: true, ok: false, error: mapped.error, hint: mapped.hint };
  } catch (err) {
    const mapped = describeBotError(0, err instanceof Error ? err.message : "", "خطای شبکه");
    return { attempted: true, ok: false, error: mapped.error, hint: mapped.hint };
  }
}

export interface BotEventInput {
  kind: BotEventKind;
  title: string;
  lines?: string[];
}

/** ساخت متن پیام — قالب یکسان و خوانا برای بله و تلگرام */
export function buildBotMessage(input: BotEventInput): string {
  const head = `🔔 دکتر۲۴۷ | ${input.title || BOT_EVENT_LABELS[input.kind]}`;
  const stamp = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date());
  const body = (input.lines ?? []).filter(Boolean).map((l) => `• ${l}`);
  return [head, ...body, "", `🕐 ${stamp}`].join("\n");
}

/**
 * اعلان رویداد سایت به بله/تلگرام — fire-and-forget.
 * در مسیرهای API با `void notifySiteEvent(...)` صدا زده می‌شود تا
 * هیچ‌وقت پاسخ اصلی (ثبت ویزیت/سفارش/…) را کند یا نشکند.
 * اگر نوع رویداد در تنظیمات خاموش باشد، ارسال نمی‌شود.
 */
export async function notifySiteEvent(input: BotEventInput): Promise<void> {
  try {
    const cfg = await readBotsNotifyConfig();
    if (!cfg.enabled) return;
    if (input.kind !== "info" && cfg.events[input.kind] === false) return;
    const text = buildBotMessage(input);
    const res = await sendBotsMessage(text);
    if (res.bale.attempted && !res.bale.ok) {
      console.error("bots-notify bale failed:", res.bale.error);
    }
    if (res.telegram.attempted && !res.telegram.ok) {
      console.error("bots-notify telegram failed:", res.telegram.error);
    }
  } catch (error) {
    /* اعلان هرگز نباید روند اصلی سایت را قطع کند */
    console.error("notifySiteEvent error:", error);
  }
}

/** ماسک کردن توکن برای نمایش امن در پنل — فقط چند نویسهٔ آخر */
export function maskSecret(value: string): string {
  const v = value.trim();
  if (!v) return "";
  if (v.length <= 8) return "•".repeat(v.length);
  return `${v.slice(0, 4)}${"•".repeat(Math.min(12, Math.max(4, v.length - 8)))}${v.slice(-4)}`;
}

/* ============================================================
   اعلان شخصی پزشک (مورد ۱ کاربر) — بله/تلگرامِ خودِ پزشک
   هر ویزیت که برای یک پزشک ثبت شود، پیام جداگانه در رباتِ
   خودِ او (بله و تلگرام) فرستاده می‌شود. تنظیمات در فیلدهای
   خود جدول Doctor ذخیره می‌شود؛ هم خودِ پزشک از پنلش و هم
   ادمین از تب پزشکان می‌توانند آن را وارد/فعال کنند.
   ============================================================ */

export interface DoctorBotsConfig {
  enabled: boolean;
  baleToken: string;
  baleChat: string;
  tgToken: string;
  tgChat: string;
}

export interface DoctorChannelResult {
  attempted: boolean;
  ok: boolean;
  error?: string;
  hint?: string;
}

export interface DoctorSendResult {
  bale: DoctorChannelResult;
  telegram: DoctorChannelResult;
}

/** ارسال پیام به کانال‌های شخصی یک پزشک — بدون کند کردن روند اصلی سایت */
export async function sendDoctorBotsMessage(cfg: DoctorBotsConfig, text: string): Promise<DoctorSendResult> {
  const result: DoctorSendResult = {
    bale: { attempted: false, ok: false },
    telegram: { attempted: false, ok: false },
  };
  if (!cfg.enabled) {
    result.bale.error = "اعلان پیام‌رسان برای این پزشک خاموش است";
    result.telegram.error = result.bale.error;
    return result;
  }

  const sendOne = async (
    label: "bale" | "telegram",
    base: string,
    token: string,
    chat: string
  ): Promise<void> => {
    const slot = result[label];
    if (!token || !chat) {
      slot.error = "توکن یا شناسهٔ چت این کانال تنظیم نشده است";
      return;
    }
    slot.attempted = true;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(`${base}/bot${encodeURIComponent(token)}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: chat, text: text.slice(0, 3500) }),
          signal: AbortSignal.timeout(9000),
        });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
        if (res.ok && data?.ok === true) {
          slot.ok = true;
          slot.error = undefined;
          return;
        }
        const mapped = describeBotError(res.status, data?.description, `HTTP ${res.status}`);
        slot.error = mapped.error;
        slot.hint = mapped.hint;
        return;
      } catch (err) {
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        slot.error =
          err instanceof Error
            ? err.name === "TimeoutError"
              ? "مهلت ارسال تمام شد (شبکه/فیلترینگ)"
              : err.message
            : "خطای ناشناختهٔ ارسال";
      }
    }
  };

  await Promise.all([
    sendOne("bale", DEFAULT_BALE_API_BASE, cfg.baleToken, cfg.baleChat),
    sendOne("telegram", DEFAULT_TELEGRAM_API_BASE, cfg.tgToken, cfg.tgChat),
  ]);
  return result;
}

/** خواندن تنظیمات اعلان شخصی پزشک از دیتابیس */
export async function readDoctorBotsConfig(doctorId: string): Promise<DoctorBotsConfig> {
  const doc = await db.doctor.findUnique({
    where: { id: doctorId },
    select: {
      notifyBotsEnabled: true,
      notifyBaleToken: true,
      notifyBaleChat: true,
      notifyTelegramToken: true,
      notifyTelegramChat: true,
    },
  });
  return {
    enabled: Boolean(doc?.notifyBotsEnabled),
    baleToken: (doc?.notifyBaleToken ?? "").trim(),
    baleChat: (doc?.notifyBaleChat ?? "").trim(),
    tgToken: (doc?.notifyTelegramToken ?? "").trim(),
    tgChat: (doc?.notifyTelegramChat ?? "").trim(),
  };
}

/**
 * اعلان رویداد به خودِ پزشک در بله/تلگرام — fire-and-forget.
 * با ثبت هر ویزیت جدید برای پزشک (پذیرش آنلاین/حضوری، درخواست تماس) صدا زده می‌شود؛
 * هیچ‌وقت پاسخ اصلی را کند یا نمی‌شکند و اگر تنظیم نکرده باشد، بی‌صدا رد می‌شود.
 */
export async function notifyDoctorEvent(
  doctorId: string,
  input: BotEventInput & { doctorName?: string }
): Promise<void> {
  try {
    const cfg = await readDoctorBotsConfig(doctorId);
    if (!cfg.enabled) return;
    const label = input.doctorName ? ` برای ${input.doctorName}` : "";
    const head = `🩺 دکتر۲۴۷ | اعلان ویزیتی که ثبت شد${label}`;
    const stamp = new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Tehran",
    }).format(new Date());
    const body = (input.lines ?? []).filter(Boolean).map((l) => `• ${l}`);
    const text = [head, ...body, "", `🕐 ${stamp}`].join("\n");
    const res = await sendDoctorBotsMessage(cfg, text);
    if (res.bale.attempted && !res.bale.ok) {
      console.error("doctor-notify bale failed:", res.bale.error);
    }
    if (res.telegram.attempted && !res.telegram.ok) {
      console.error("doctor-notify telegram failed:", res.telegram.error);
    }
  } catch (error) {
    /* اعلان هرگز نباید روند اصلی سایت را قطع کند */
    console.error("notifyDoctorEvent error:", error);
  }
}

/* ============================================================
   اعلان شخصی روانشناس/مشاور — بله/تلگرامِ خودِ مشاور
   وقتی ادمین درخواستِ یک مراجع را برای مشاورِ مشخصی «ارسال برای
   مشاور» می‌کند، پیام جداگانه در رباتِ خودِ همان مشاور فرستاده
   می‌شود (تنظیمات در فیلدهای جدول Psychologist ذخیره شده است).
   ساختار ارسال دقیقاً همان مسیر آزمودهٔ پزشکان است — sendDoctorBotsMessage.
   ============================================================ */

export interface PsychologistBotsConfig {
  enabled: boolean;
  baleToken: string;
  baleChat: string;
  tgToken: string;
  tgChat: string;
}

/** ارسال پیام به کانال‌های شخصی یک روانشناس — بدون کند کردن روند اصلی سایت */
export async function sendPsychologistBotsMessage(cfg: PsychologistBotsConfig, text: string): Promise<DoctorSendResult> {
  return sendDoctorBotsMessage(cfg, text);
}

/** خواندن تنظیمات اعلان شخصی روانشناس از دیتابیس */
export async function readPsychologistBotsConfig(psychologistId: string): Promise<PsychologistBotsConfig> {
  const psy = await db.psychologist.findUnique({
    where: { id: psychologistId },
    select: {
      notifyBotsEnabled: true,
      notifyBaleToken: true,
      notifyBaleChat: true,
      notifyTelegramToken: true,
      notifyTelegramChat: true,
    },
  });
  return {
    enabled: Boolean(psy?.notifyBotsEnabled),
    baleToken: (psy?.notifyBaleToken ?? "").trim(),
    baleChat: (psy?.notifyBaleChat ?? "").trim(),
    tgToken: (psy?.notifyTelegramToken ?? "").trim(),
    tgChat: (psy?.notifyTelegramChat ?? "").trim(),
  };
}

/**
 * اعلان مراجع جدید به خودِ روانشناس در بله/تلگرام — fire-and-forget.
 * با «ارسال برای مشاور» از پنل ادمین صدا زده می‌شود؛ اگر مشاور ربات
 * تنظیم نکرده باشد بی‌صدا رد می‌شود و هیچ‌وقت روند اصلی را نمی‌شکند.
 */
export async function notifyPsychologistEvent(
  psychologistId: string,
  input: { title: string; lines?: string[]; psychologistName?: string }
): Promise<void> {
  try {
    const cfg = await readPsychologistBotsConfig(psychologistId);
    if (!cfg.enabled) return;
    const label = input.psychologistName ? ` برای ${input.psychologistName}` : "";
    const head = `🧠 دکتر۲۴۷ | ${input.title}${label}`;
    const stamp = new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Tehran",
    }).format(new Date());
    const body = (input.lines ?? []).filter(Boolean).map((l) => `• ${l}`);
    const text = [head, ...body, "", `🕐 ${stamp}`].join("\n");
    const res = await sendPsychologistBotsMessage(cfg, text);
    if (res.bale.attempted && !res.bale.ok) {
      console.error("psych-notify bale failed:", res.bale.error);
    }
    if (res.telegram.attempted && !res.telegram.ok) {
      console.error("psych-notify telegram failed:", res.telegram.error);
    }
  } catch (error) {
    console.error("notifyPsychologistEvent error:", error);
  }
}

/** ذخیره تنظیمات اعلان شخصی یک روانشناس — فقط فیلدهای ارسال‌شده عوض می‌شوند */
export async function savePsychologistBotsConfig(
  psychologistId: string,
  patch: Partial<Pick<PsychologistBotsConfig, "enabled" | "baleToken" | "baleChat" | "tgToken" | "tgChat">>
): Promise<void> {
  const data: Record<string, unknown> = {};
  if (typeof patch.enabled === "boolean") data.notifyBotsEnabled = patch.enabled;
  if (typeof patch.baleToken === "string") data.notifyBaleToken = patch.baleToken.trim();
  if (typeof patch.baleChat === "string") data.notifyBaleChat = patch.baleChat.trim();
  if (typeof patch.tgToken === "string") data.notifyTelegramToken = patch.tgToken.trim();
  if (typeof patch.tgChat === "string") data.notifyTelegramChat = patch.tgChat.trim();
  if (Object.keys(data).length > 0) {
    await db.psychologist.update({ where: { id: psychologistId }, data });
  }
}
