import { db } from "@/lib/db";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

/* ============================================================
   پل اعلان ایمیلی دکتر۲۴۷ — مورد ۲ کاربر
   هر درخواستِ ثبت‌شدهٔ سایت (ویزیت، سفارش دارو، ثبت‌نام، روانکاوی،
   پرستاری، همکاری) با یک ایمیل فارسی و زیبا برای «مدیر» و «پزشکِ
   مربوط» فرستاده می‌شود.

   • تنظیمات SMTP در پنل ادمین (تب تنظیمات → کارت «اعلان ایمیلی»)
     وارد می‌شود و در جدول Setting دیتابیس ذخیره می‌گردد؛ با
     ری‌استارت سرور هم حفظ می‌شود.
   • اگر دیتابیس خالی باشد، از متغیرهای deploy/.env خوانده می‌شود:
     SMTP_HOST / SMTP_PORT / SMTP_SECURE / SMTP_USER / SMTP_PASS /
     SMTP_FROM / SMTP_FROM_NAME / ADMIN_NOTIFY_EMAIL
   • ایمیل پزشک‌ها از فیلد notifyEmail جدول Doctor/Psychologist
     خوانده می‌شود (ادمین از تب پزشکان/مشاوران و خودِ پزشک از پنلش
     می‌تواند آن را وارد کند — همان‌جایی که کاربرها ثبت می‌شوند).

   • هیچ‌وقت روند اصلی سایت را نمی‌شکند: خطای ارسال فقط لاگ می‌شود.
   • رمز SMTP هرگز به مرورگر برنمی‌گردد (فقط ماسک می‌شود).
   ============================================================ */

export const EMAIL_SETTING_KEYS = {
  enabled: "notifyEmailEnabled",
  smtpHost: "notifySmtpHost",
  smtpPort: "notifySmtpPort",
  smtpSecure: "notifySmtpSecure",
  smtpUser: "notifySmtpUser",
  smtpPass: "notifySmtpPass",
  from: "notifyEmailFrom",
  fromName: "notifyEmailFromName",
  adminTo: "notifyEmailAdminTo",
  events: "notifyEmailEvents",
} as const;

/** همان انواع رویدادِ پل بله/تلگرام — ایمیل هم دقیقاً همین‌ها را پشتیبانی می‌کند */
export type EmailEventKind =
  | "visit"
  | "medOrder"
  | "register"
  | "counseling"
  | "nursing"
  | "partner"
  | "payment"
  | "info";

export const EMAIL_EVENT_LABELS: Record<EmailEventKind, string> = {
  visit: "ویزیت جدید",
  medOrder: "سفارش دارو",
  register: "ثبت‌نام کاربر",
  counseling: "روانکاوی و مشاوره",
  nursing: "پرستاری در منزل",
  partner: "درخواست همکاری",
  payment: "پرداخت",
  info: "پیام سامانه",
};

const ALL_EMAIL_KINDS: EmailEventKind[] = [
  "visit",
  "medOrder",
  "register",
  "counseling",
  "nursing",
  "partner",
  "payment",
  "info",
];

export interface EmailNotifyConfig {
  enabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  from: string;
  fromName: string;
  adminTo: string[]; // چند گیرنده برای مدیر — با کاما جدا می‌شود
  events: Record<EmailEventKind, boolean>;
  /** آیا SMTP کامل (حداقل host + user) تنظیم شده است؟ */
  smtpReady: boolean;
  /** منبع تنظیمات فعلی — برای نمایش در پنل */
  source: "database" | "env" | "mixed" | "none";
}

const ENV_KEYS = {
  smtpHost: "SMTP_HOST",
  smtpPort: "SMTP_PORT",
  smtpSecure: "SMTP_SECURE",
  smtpUser: "SMTP_USER",
  smtpPass: "SMTP_PASS",
  from: "SMTP_FROM",
  fromName: "SMTP_FROM_NAME",
  adminTo: "ADMIN_NOTIFY_EMAIL",
} as const;

function envOf(key: string): string {
  const v = process.env[key];
  return typeof v === "string" ? v.trim() : "";
}

async function readSetting(key: string): Promise<string> {
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? "";
}

function splitRecipients(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}

export function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

/** خواندن کامل تنظیمات ایمیل — دیتابیس اول، بعد متغیرهای .env */
export async function readEmailNotifyConfig(): Promise<EmailNotifyConfig> {
  const keys = Object.values(EMAIL_SETTING_KEYS);
  const rows = await Promise.all(keys.map((k) => readSetting(k)));
  const dbv = Object.fromEntries(keys.map((k, i) => [k, rows[i]])) as Record<string, string>;

  let source: EmailNotifyConfig["source"] = "none";
  const pick = (settingKey: string, envKey: string): string => {
    const fromDb = (dbv[settingKey] ?? "").trim();
    if (fromDb) {
      source = source === "env" ? "mixed" : "database";
      return fromDb;
    }
    const fromEnv = envOf(envKey);
    if (fromEnv) {
      source = source === "database" ? "mixed" : "env";
      return fromEnv;
    }
    return "";
  };

  const smtpHost = pick(EMAIL_SETTING_KEYS.smtpHost, ENV_KEYS.smtpHost);
  const smtpUser = pick(EMAIL_SETTING_KEYS.smtpUser, ENV_KEYS.smtpUser);
  const smtpPass = pick(EMAIL_SETTING_KEYS.smtpPass, ENV_KEYS.smtpPass);
  const smtpPortRaw = pick(EMAIL_SETTING_KEYS.smtpPort, ENV_KEYS.smtpPort);
  const smtpSecureRaw = pick(EMAIL_SETTING_KEYS.smtpSecure, ENV_KEYS.smtpSecure);
  const from = pick(EMAIL_SETTING_KEYS.from, ENV_KEYS.from);
  const fromName = pick(EMAIL_SETTING_KEYS.fromName, ENV_KEYS.fromName) || "دکتر۲۴۷";
  const adminToRaw = pick(EMAIL_SETTING_KEYS.adminTo, ENV_KEYS.adminTo);

  const smtpPort = Math.min(65535, Math.max(1, parseInt(smtpPortRaw || "587", 10) || 587));
  /* پورت 465 = TLS مستقیم؛ بقیه (587/25) STARTTLS یا ساده */
  const smtpSecure = smtpSecureRaw ? smtpSecureRaw === "1" || smtpSecureRaw.toLowerCase() === "true" : smtpPort === 465;

  let events: Record<EmailEventKind, boolean> = {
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
    const parsed = JSON.parse(dbv[EMAIL_SETTING_KEYS.events] || "{}") as Partial<Record<EmailEventKind, boolean>>;
    for (const k of ALL_EMAIL_KINDS) {
      if (typeof parsed[k] === "boolean") events[k] = parsed[k];
    }
  } catch {
    /* پیش‌فرض: همهٔ رویدادها روشن */
  }

  const adminTo = splitRecipients(adminToRaw);

  return {
    enabled: (dbv[EMAIL_SETTING_KEYS.enabled] || "0") === "1",
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    from: from || smtpUser,
    fromName,
    adminTo,
    events,
    smtpReady: Boolean(smtpHost) && Boolean(smtpUser) && Boolean(smtpPass),
    source,
  };
}

/** ذخیرهٔ تنظیمات — فقط فیلدهای ارسال‌شده عوض می‌شوند؛ خالی یعنی دست‌نخورده */
export async function saveEmailNotifyConfig(
  patch: Partial<{
    enabled: boolean;
    smtpHost: string;
    smtpPort: number | string;
    smtpSecure: boolean;
    smtpUser: string;
    smtpPass: string;
    from: string;
    fromName: string;
    adminTo: string;
    events: Record<EmailEventKind, boolean>;
  }>
): Promise<void> {
  const upsert = async (key: string, value: string) => {
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  };
  if (typeof patch.enabled === "boolean") await upsert(EMAIL_SETTING_KEYS.enabled, patch.enabled ? "1" : "0");
  if (typeof patch.smtpHost === "string") await upsert(EMAIL_SETTING_KEYS.smtpHost, patch.smtpHost.trim());
  if (patch.smtpPort !== undefined && patch.smtpPort !== null && String(patch.smtpPort).trim() !== "") {
    await upsert(EMAIL_SETTING_KEYS.smtpPort, String(Math.max(1, Math.min(65535, parseInt(String(patch.smtpPort), 10) || 587))));
  }
  if (typeof patch.smtpSecure === "boolean") await upsert(EMAIL_SETTING_KEYS.smtpSecure, patch.smtpSecure ? "1" : "0");
  if (typeof patch.smtpUser === "string") await upsert(EMAIL_SETTING_KEYS.smtpUser, patch.smtpUser.trim());
  if (typeof patch.smtpPass === "string" && patch.smtpPass.trim() !== "") {
    await upsert(EMAIL_SETTING_KEYS.smtpPass, patch.smtpPass.trim());
  }
  if (typeof patch.from === "string") await upsert(EMAIL_SETTING_KEYS.from, patch.from.trim());
  if (typeof patch.fromName === "string") await upsert(EMAIL_SETTING_KEYS.fromName, patch.fromName.trim());
  if (typeof patch.adminTo === "string") await upsert(EMAIL_SETTING_KEYS.adminTo, patch.adminTo.trim());
  if (patch.events && typeof patch.events === "object") {
    const current = await readEmailNotifyConfig();
    const merged = { ...current.events };
    for (const k of ALL_EMAIL_KINDS) {
      if (typeof patch.events?.[k] === "boolean") merged[k] = patch.events[k];
    }
    await upsert(EMAIL_SETTING_KEYS.events, JSON.stringify(merged));
  }
}

export function maskSmtpPass(value: string): string {
  const v = value.trim();
  if (!v) return "";
  if (v.length <= 4) return "•".repeat(v.length);
  return `${"•".repeat(Math.min(12, Math.max(4, v.length - 2)))}${v.slice(-2)}`;
}

/* ============================================================
   ساخت نامه — HTML فارسی راست‌به‌چپ با رنگ سایت + نسخهٔ متنی
   ============================================================ */

export interface EmailEventInput {
  kind: EmailEventKind;
  title: string;
  lines?: string[];
}

const KIND_COLORS: Record<EmailEventKind, { bar: string; chipBg: string; chipText: string }> = {
  visit: { bar: "#0d9488", chipBg: "#ccfbf1", chipText: "#0f766e" },
  medOrder: { bar: "#6366f1", chipBg: "#e0e7ff", chipText: "#4338ca" },
  register: { bar: "#22c55e", chipBg: "#dcfce7", chipText: "#15803d" },
  counseling: { bar: "#a855f7", chipBg: "#f3e8ff", chipText: "#7e22ce" },
  nursing: { bar: "#f59e0b", chipBg: "#fef3c7", chipText: "#b45309" },
  partner: { bar: "#0ea5e9", chipBg: "#e0f2fe", chipText: "#0369a1" },
  payment: { bar: "#16a34a", chipBg: "#dcfce7", chipText: "#166534" },
  info: { bar: "#64748b", chipBg: "#f1f5f9", chipText: "#475569" },
};

function faStamp(): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date());
}

export function buildEmailSubject(input: EmailEventInput): string {
  return `دکتر۲۴۷ | ${input.title || EMAIL_EVENT_LABELS[input.kind]}`;
}

export function buildEmailText(input: EmailEventInput): string {
  const body = (input.lines ?? []).filter(Boolean).map((l) => `• ${l}`);
  return [`دکتر۲۴۷ — ${input.title || EMAIL_EVENT_LABELS[input.kind]}`, ...body, "", `زمان: ${faStamp()}`, "این ایمیل به‌صورت خودکار از سامانه دکتر۲۴۷ (dr247.ir) ارسال شده است."].join("\n");
}

export function buildEmailHtml(input: EmailEventInput): string {
  const color = KIND_COLORS[input.kind] ?? KIND_COLORS.info;
  const body = (input.lines ?? []).filter(Boolean);
  const rows = body
    .map(
      (l) =>
        `<tr><td style="padding:7px 0 7px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;"><tr><td style="padding:10px 14px;font-size:13.5px;line-height:1.9;color:#1e293b;">${escapeHtml(l)}</td></tr></table></td></tr>`
    )
    .join("");
  return `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#eef2f7;direction:rtl;font-family:Vazirmatn,Tahoma,'Segoe UI',sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:24px 10px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;">
  <tr><td style="background:${color.bar};padding:18px 22px;">
    <table role="presentation" width="100%"><tr>
      <td style="color:#ffffff;font-size:16px;font-weight:bold;">🩺 دکتر۲۴۷</td>
      <td align="left" style="color:#ffffff;"><span style="display:inline-block;background:${color.chipBg};color:${color.chipText};font-size:11.5px;font-weight:bold;border-radius:999px;padding:4px 12px;">${EMAIL_EVENT_LABELS[input.kind]}</span></td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:22px;">
    <p style="margin:0 0 14px 0;font-size:15.5px;font-weight:bold;color:#0f172a;">${escapeHtml(input.title || EMAIL_EVENT_LABELS[input.kind])}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
    <p style="margin:18px 0 0 0;font-size:11.5px;color:#64748b;">🕐 ${faStamp()}</p>
  </td></tr>
  <tr><td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:12px 22px;">
    <p style="margin:0;font-size:10.5px;color:#94a3b8;line-height:1.9;">این ایمیل به‌صورت خودکار از سامانهٔ دکتر۲۴۷ (dr247.ir) ارسال شده است — برای درخواست‌های ثبت‌شدهٔ سایت. پاسخ‌دادن به این ایمیل امکان‌پذیر نیست.</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/* ============================================================
   ارسال — با نگاشت خطاهای رایج SMTP به راهنمای فارسی
   ============================================================ */

export interface EmailSendResult {
  attempted: boolean;
  ok: boolean;
  messageId?: string;
  error?: string;
  hint?: string;
}

/** خطای خام nodemailer → پیام فارسی + راهنمای رفع */
export function describeEmailError(err: unknown): { error: string; hint: string } {
  const e = err as { code?: string; message?: string; response?: string; command?: string };
  const msg = `${e?.code ?? ""} ${e?.message ?? ""}`.toLowerCase();
  if (e?.code === "EAUTH" || msg.includes("auth") || msg.includes("535") || msg.includes("5.7.8")) {
    return {
      error: "احراز هویت SMTP ناموفق بود",
      hint: "نام کاربری یا رمز اشتباه است. برای جیمیل حتماً «App Password» دو مرحله‌ای بسازید (نه رمز اصلی حساب) — آموزش کامل در PDF راهنمای پیام.",
    };
  }
  if (msg.includes("enotfound") || msg.includes("eai_again") || e?.code === "ECONNECTION") {
    return {
      error: "سرور SMTP پیدا نشد",
      hint: "آدرس میزبان (Host) را بررسی کنید — مثلاً smtp.gmail.com؛ غلط تایپی یا اشکال شبکهٔ سرور.",
    };
  }
  if (e?.code === "ETIMEDOUT" || msg.includes("timeout") || e?.code === "ESOCKET") {
    if (msg.includes("ssl") || msg.includes("tls") || e?.code === "ESOCKET") {
      return {
        error: "اتصال امن برقرار نشد",
        hint: "پورت و حالت امنیت را بررسی کنید: پورت ۴۶۵ باید TLS مستقیم (امن) و پورت ۵۸۷ حالت TLS عادی باشد.",
      };
    }
    return { error: "مهلت اتصال به سرور ایمیل تمام شد", hint: "پورت ممکن است در سرور بسته باشد؛ ۴۶۵ یا ۵۸۷ را امتحان کنید یا از میزبان دیگری استفاده کنید." };
  }
  if (msg.includes("530") || msg.includes("starttls")) {
    return { error: "سرور امنیت اتصال را الزامی می‌داند", hint: "پورت ۵۸۷ با TLS عادی را انتخاب کنید یا پورت را ۴۶۵ بگذارید." };
  }
  if (msg.includes("550") || msg.includes("553") || msg.includes("recipient")) {
    return { error: "گیرندهٔ ایمیل پذیرفته نشد", hint: "آدرس ایمیل گیرنده را دقیق بررسی کنید؛ برخی سرویس‌ها آدرس ناشناس را رد می‌کنند." };
  }
  if (msg.includes("self signed") || msg.includes("certificate")) {
    return { error: "گواهی امنیتی سرور ایمیل معتبر شناخته نشد", hint: "اگر سرور ایمیل اختصاصی خودتان است، گواهی معتبر (Let's Encrypt) نصب کنید." };
  }
  return {
    error: e?.response || e?.message || "خطای ناشناختهٔ ارسال ایمیل",
    hint: "تنظیمات SMTP (میزبان، پورت، نام کاربری، رمز) را با راهنمای سرویس ایمیل مقایسه کنید.",
  };
}

function buildTransporter(cfg: EmailNotifyConfig): Transporter {
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSecure,
    auth: cfg.smtpUser && cfg.smtpPass ? { user: cfg.smtpUser, pass: cfg.smtpPass } : undefined,
    connectionTimeout: 15000,
    greetingTimeout: 12000,
    socketTimeout: 20000,
  });
}

/** آزمایش اتصال SMTP — برای دکمهٔ «تست اتصال» پنل ادمین */
export async function verifySmtpConnection(): Promise<EmailSendResult> {
  const cfg = await readEmailNotifyConfig();
  if (!cfg.smtpReady) {
    return { attempted: false, ok: false, error: "تنظیمات SMTP کامل نیست", hint: "میزبان، نام کاربری و رمز را وارد کنید." };
  }
  try {
    await buildTransporter(cfg).verify();
    return { attempted: true, ok: true };
  } catch (err) {
    const { error, hint } = describeEmailError(err);
    return { attempted: true, ok: false, error, hint };
  }
}

/** ارسال یک ایمیل واقعی — نتیجهٔ کامل با راهنمای خطا برمی‌گردد */
export async function sendEmailMessage(to: string | string[], subject: string, input: EmailEventInput): Promise<EmailSendResult> {
  const cfg = await readEmailNotifyConfig();
  const recipients = (Array.isArray(to) ? to : [to]).map((s) => s.trim()).filter(Boolean);
  if (!cfg.smtpReady) {
    return { attempted: false, ok: false, error: "تنظیمات SMTP کامل نیست", hint: "میزبان، نام کاربری و رمز SMTP را در پنل ادمین وارد کنید." };
  }
  if (recipients.length === 0) {
    return { attempted: false, ok: false, error: "گیرنده‌ای تنظیم نشده", hint: "ایمیل مدیر یا ایمیل پزشک را در پنل وارد کنید." };
  }
  try {
    const transporter = buildTransporter(cfg);
    const info = await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.from || cfg.smtpUser}>`,
      to: recipients.join(", "),
      subject,
      text: buildEmailText(input),
      html: buildEmailHtml(input),
    });
    transporter.close();
    return { attempted: true, ok: true, messageId: info?.messageId };
  } catch (err) {
    const { error, hint } = describeEmailError(err);
    return { attempted: true, ok: false, error, hint };
  }
}

/* ============================================================
   اعلان رویداد برای مدیر — fire-and-forget
   در مسیرهای API با void notifyEmailEvent(...) صدا زده می‌شود.
   ============================================================ */
export async function notifyEmailEvent(input: EmailEventInput): Promise<void> {
  try {
    const cfg = await readEmailNotifyConfig();
    if (!cfg.enabled || !cfg.smtpReady) return;
    if (input.kind !== "info" && cfg.events[input.kind] === false) return;
    if (cfg.adminTo.length === 0) return;
    const res = await sendEmailMessage(cfg.adminTo, buildEmailSubject(input), input);
    if (res.attempted && !res.ok) {
      console.error("email-notify admin failed:", res.error, "|", res.hint);
    }
  } catch (error) {
    /* اعلان هرگز نباید روند اصلی سایت را قطع کند */
    console.error("notifyEmailEvent error:", error);
  }
}

/* ============================================================
   اعلان ایمیلی شخصی پزشک / مشاور
   ایمیل از فیلد notifyEmail همان پزشک/مشاور خوانده می‌شود؛
   اگر تنظیم نشده باشد بی‌صدا رد می‌شود.
   ============================================================ */
export async function notifyDoctorEmailEvent(doctorId: string, input: EmailEventInput & { doctorName?: string }): Promise<void> {
  try {
    const cfg = await readEmailNotifyConfig();
    if (!cfg.enabled || !cfg.smtpReady) return;
    const doc = await db.doctor.findUnique({ where: { id: doctorId }, select: { notifyEmail: true, name: true } });
    const to = (doc?.notifyEmail ?? "").trim();
    if (!to || !isValidEmail(to)) return;
    const title = input.doctorName ? `${input.title} — ${input.doctorName}` : input.title;
    const res = await sendEmailMessage(to, `دکتر۲۴۷ | ${title}`, { ...input, title });
    if (res.attempted && !res.ok) console.error("email-notify doctor failed:", res.error);
  } catch (error) {
    console.error("notifyDoctorEmailEvent error:", error);
  }
}

export async function notifyPsychologistEmailEvent(psychologistId: string, input: EmailEventInput & { psychologistName?: string }): Promise<void> {
  try {
    const cfg = await readEmailNotifyConfig();
    if (!cfg.enabled || !cfg.smtpReady) return;
    const psy = await db.psychologist.findUnique({ where: { id: psychologistId }, select: { notifyEmail: true, name: true } });
    const to = (psy?.notifyEmail ?? "").trim();
    if (!to || !isValidEmail(to)) return;
    const title = input.psychologistName ? `${input.title} — ${input.psychologistName}` : input.title;
    const res = await sendEmailMessage(to, `دکتر۲۴۷ | ${title}`, { ...input, title });
    if (res.attempted && !res.ok) console.error("email-notify psychologist failed:", res.error);
  } catch (error) {
    console.error("notifyPsychologistEmailEvent error:", error);
  }
}
