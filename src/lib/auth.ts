import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";

const SESSION_COOKIE = "dr247_session";
const PATIENT_COOKIE = "dr247_patient_session";
const ADMIN_COOKIE = "dr247_admin_session";
/* مورد ۱۹: کوکی نشست حسابدار — کاملاً جدا از ادمین و پزشک */
const ACCOUNTANT_COOKIE = "dr247_accountant_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const PATIENT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
/* امنیت: در استقرار واقعی، حتماً AUTH_SECRET تصادفی (۳۲+ کاراکتر) در .env ست شود.
   مقدار پیش‌فرض فقط برای اجرای لوکال است — با آن نمی‌توان سایت را روی سرور امن کرد. */
const SECRET = process.env.AUTH_SECRET || "dr247-local-dev-fallback-secret";

/* ---------- password hashing (scrypt) ---------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

/* ---------- signed session token ---------- */

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function createSessionToken(doctorId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ id: doctorId, exp: Date.now() + SESSION_TTL_MS })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (sign(payload) !== signature) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!data.id || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data.id as string;
  } catch {
    return null;
  }
}

/* ---------- session helpers for route handlers ---------- */

/* پرچم Secure کوکی به‌صورت تطبیقی — فقط وقتی درخواستِ جاری واقعاً روی HTTPS است.
   تا وقتی سایت روی HTTP است (قبل از صدور گواهی SSL)، کوکی Secure نمی‌شود؛
   چون مرورگرها کوکی Secure را روی HTTP ذخیره نمی‌کنند و در آن حالت لینک‌های
   مستقیم سند/PDF (که هدر X-Session-Token ندارند) با خطای «دسترسی به این فایل
   ندارید» مواجه می‌شدند. بعد از فعال‌شدن HTTPS (هدر X-Forwarded-Proto: https
   از آپاچی)، کوکی خودکار Secure می‌شود — بدون تغییر دیگر کد. */
async function isSecureRequest(): Promise<boolean> {
  try {
    const h = await headers();
    return (h.get("x-forwarded-proto") || "").split(",")[0].trim() === "https";
  } catch {
    return false;
  }
}

export async function setSessionCookie(doctorId: string): Promise<string> {
  const token = createSessionToken(doctorId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
  return token;
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/* کانال دوم نشست — هدر X-Session-Token. وقتی سایت داخل iframe جاسازی شده،
   مرورگر کوکی SameSite=Lax را در درخواست‌های همان iframe ارسال نمی‌کند و
   ورود پنل‌ها «انجام نمی‌شود». توکنِ همان نشست از بدنه پاسخ لاگین در
   sessionStorage فرانت ذخیره و با این هدر برمی‌گردد؛ اگر چند نقش همزمان
   نشست داشته باشند توکن‌ها با فاصله در یک هدر می‌آیند و هر اعتبارسنج فقط
   توکنِ kind خودش را می‌پذیرد. اعتبارسنجی دقیقاً مثل کوکی است
   (امضا + kind + jti + انقضا). */
async function headerTokens(): Promise<string[]> {
  try {
    const h = await headers();
    const raw =
      h.get("x-session-token") ||
      h.get("authorization")?.replace(/^Bearer\s+/i, "") ||
      "";
    const t = raw.trim();
    return t ? t.split(/[\s,]+/) : [];
  } catch {
    return [];
  }
}

/** Returns the authenticated doctor (or null). */
export async function getSessionDoctor() {
  const store = await cookies();
  const candidates = [store.get(SESSION_COOKIE)?.value, ...(await headerTokens())];
  for (const t of candidates) {
    const doctorId = readSessionToken(t ?? undefined);
    if (!doctorId) continue;
    const doctor = await db.doctor.findUnique({ where: { id: doctorId } });
    if (doctor) return doctor;
  }
  return null;
}

/* ---------- patient session (separate cookie) ---------- */

export function createPatientSessionToken(patientId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ id: patientId, k: "p", exp: Date.now() + PATIENT_TTL_MS })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readPatientSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (sign(payload) !== signature) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.k !== "p" || !data.id || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data.id as string;
  } catch {
    return null;
  }
}

export async function setPatientSessionCookie(patientId: string): Promise<string> {
  const token = createPatientSessionToken(patientId);
  const store = await cookies();
  store.set(PATIENT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
    maxAge: PATIENT_TTL_MS / 1000,
  });
  return token;
}

export async function clearPatientSessionCookie() {
  const store = await cookies();
  store.delete(PATIENT_COOKIE);
}

/** Returns the authenticated patient-user (or null). */
export async function getSessionPatient() {
  const store = await cookies();
  const candidates = [store.get(PATIENT_COOKIE)?.value, ...(await headerTokens())];
  for (const t of candidates) {
    const patientId = readPatientSessionToken(t ?? undefined);
    if (!patientId) continue;
    const patient = await db.patient.findUnique({ where: { id: patientId } });
    if (patient) return patient;
  }
  return null;
}

/* ---------- admin session (system administrator) ---------- */

/* مورد ۴: نشست ادمین کوتاه است — با بستن مرورگر یا گذشت ۸ ساعت دوباره باید لاگین کند.
   فرانت نیز همیشه با فرم ورود شروع می‌کند (هیچ‌وقت ورود خودکار ندارد).
   + اصلاحِ تست: هر نشست یک شناسه یک‌بارمصرف (jti) دارد و در دیتابیس فهرستِ نشست‌های
   معتبر نگه‌داری می‌شود؛ «خروج» همان لحظه شناسه را ابطال می‌کند، پس کوکیِ
   ذخیره‌شده‌ی قدیمی هم دیگر قابل استفاده نیست. */
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const ADMIN_SESSIONS_KEY = "adminSessions";
const ACCOUNTANT_SESSIONS_KEY = "accountantSessions";

/* دسترسی سبک به جدول Setting بدون import از clinics.ts (پرهیز از وابستگی حلقوی) */
async function getSettingRaw(key: string): Promise<string | null> {
  try {
    const row = await db.setting.findUnique({ where: { key } });
    return row?.value ?? null;
  } catch {
    return null;
  }
}

async function setSettingRaw(key: string, value: string) {
  await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

type SessionRecord = { jti: string; exp: number };

async function loadSessions(key: string): Promise<SessionRecord[]> {
  try {
    const raw = await getSettingRaw(key);
    const list = raw ? (JSON.parse(raw) as SessionRecord[]) : [];
    const now = Date.now();
    return Array.isArray(list) ? list.filter(s => s && typeof s.jti === "string" && typeof s.exp === "number" && s.exp > now) : [];
  } catch {
    return [];
  }
}

async function saveSessions(key: string, list: SessionRecord[]) {
  /* حداکثر ۳۰ نشست همزمان برای هر نقش کافی است؛ قدیمی‌ها حذف می‌شوند */
  await setSettingRaw(key, JSON.stringify(list.slice(-30)));
}

function parseSignedToken(token: string | undefined, kind: string): { jti: string; exp: number } | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (sign(payload) !== signature) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.k !== kind || typeof data.exp !== "number" || data.exp < Date.now() || typeof data.jti !== "string") return null;
    return { jti: data.jti, exp: data.exp };
  } catch {
    return null;
  }
}

function issueToken(kind: string, ttlMs: number): string {
  const payload = Buffer.from(
    JSON.stringify({ k: kind, jti: randomBytes(12).toString("hex"), exp: Date.now() + ttlMs })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function createAdminSessionToken(): string {
  return issueToken("admin", ADMIN_SESSION_TTL_MS);
}

export function readAdminSessionToken(token: string | undefined): boolean {
  return parseSignedToken(token, "admin") !== null;
}

async function issueRoleSession(cookieName: string, kind: string, ttlMs: number, settingKey: string) {
  const token = issueToken(kind, ttlMs);
  const parsed = parseSignedToken(token, kind);
  if (parsed) {
    const list = await loadSessions(settingKey);
    list.push({ jti: parsed.jti, exp: parsed.exp });
    await saveSessions(settingKey, list);
  }
  const store = await cookies();
  store.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
  });
  return token;
}

async function revokeRoleSession(cookieName: string, settingKey: string) {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  const [payload, signature] = token?.split(".") ?? [];
  /* jti را بدون توجه به kind استخراج می‌کنیم — چون امضای توکن معتبر است کافی است */
  if (payload && signature && sign(payload) === signature) {
    try {
      const data = JSON.parse(Buffer.from(payload, "base64url").toString());
      if (typeof data.jti === "string") {
        const list = await loadSessions(settingKey);
        await saveSessions(settingKey, list.filter(s => s.jti !== data.jti));
      }
    } catch {
      /* توکن خراب — فقط کوکی پاک می‌شود */
    }
  }
  store.delete(cookieName);
}

async function isRoleSessionValid(token: string | undefined, kind: string, settingKey: string): Promise<boolean> {
  const parsed = parseSignedToken(token, kind);
  if (!parsed) return false;
  const list = await loadSessions(settingKey);
  return list.some(s => s.jti === parsed.jti);
}

export async function setAdminSessionCookie(): Promise<string> {
  /* مورد ۴: بدون maxAge ⇒ کوکی نشستی است و با بستن مرورگر پاک می‌شود */
  return issueRoleSession(ADMIN_COOKIE, "admin", ADMIN_SESSION_TTL_MS, ADMIN_SESSIONS_KEY);
}

export async function clearAdminSessionCookie() {
  await revokeRoleSession(ADMIN_COOKIE, ADMIN_SESSIONS_KEY);
}

/** Returns true if the current request carries a valid admin session (cookie یا هدر). */
export async function isAdmin() {
  const store = await cookies();
  const candidates = [store.get(ADMIN_COOKIE)?.value, ...(await headerTokens())];
  for (const t of candidates) {
    if (await isRoleSessionValid(t ?? undefined, "admin", ADMIN_SESSIONS_KEY)) return true;
  }
  return false;
}

/* ---------- accountant session (مورد ۱۹) ---------- */

/* نشست حسابدار هم مثل ادمین: شناسه یک‌بارمصرف + ابطال فوری هنگام خروج */
const ACCOUNTANT_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export async function setAccountantSessionCookie(): Promise<string> {
  return issueRoleSession(ACCOUNTANT_COOKIE, "accountant", ACCOUNTANT_SESSION_TTL_MS, ACCOUNTANT_SESSIONS_KEY);
}

export async function clearAccountantSessionCookie() {
  await revokeRoleSession(ACCOUNTANT_COOKIE, ACCOUNTANT_SESSIONS_KEY);
}

/** Returns true if the current request carries a valid accountant session (cookie یا هدر). */
export async function isAccountant() {
  const store = await cookies();
  const candidates = [store.get(ACCOUNTANT_COOKIE)?.value, ...(await headerTokens())];
  for (const t of candidates) {
    if (await isRoleSessionValid(t ?? undefined, "accountant", ACCOUNTANT_SESSIONS_KEY)) return true;
  }
  return false;
}

/* ---------- psychologist session (پنل روانشناس/مشاور — مستقل از همه نقش‌ها) ----------

   نشست روانشناس مثل حسابدار: شناسه یک‌بارمصرف (jti) + ابطال فوری هنگام خروج.
   چون چند روانشناس می‌توانند در سیستم باشند، توکن «شناسه روانشناس» را هم حمل
   می‌کند؛ اعتبارسنجی = امضای توکن + kind «psych» + بودن jti در فهرست نشست‌ها. */
const PSYCH_COOKIE = "dr247_psych_session";
const PSYCH_SESSIONS_KEY = "psychSessions";
const PSYCH_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function createPsychSessionToken(psychologistId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      k: "psych",
      id: psychologistId,
      jti: randomBytes(12).toString("hex"),
      exp: Date.now() + PSYCH_SESSION_TTL_MS,
    })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readPsychSessionToken(token: string | undefined): { id: string; jti: string; exp: number } | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (sign(payload) !== signature) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.k !== "psych" || typeof data.id !== "string" || typeof data.jti !== "string" || typeof data.exp !== "number" || data.exp < Date.now()) {
      return null;
    }
    return { id: data.id as string, jti: data.jti as string, exp: data.exp as number };
  } catch {
    return null;
  }
}

export async function setPsychSessionCookie(psychologistId: string): Promise<string> {
  const token = createPsychSessionToken(psychologistId);
  const parsed = readPsychSessionToken(token);
  if (parsed) {
    const list = await loadSessions(PSYCH_SESSIONS_KEY);
    list.push({ jti: parsed.jti, exp: parsed.exp });
    await saveSessions(PSYCH_SESSIONS_KEY, list);
  }
  const store = await cookies();
  store.set(PSYCH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
  });
  return token;
}

export async function clearPsychSessionCookie() {
  await revokeRoleSession(PSYCH_COOKIE, PSYCH_SESSIONS_KEY);
}

/** Returns the authenticated psychologist (or null). */
export async function getSessionPsychologist() {
  const store = await cookies();
  const candidates = [store.get(PSYCH_COOKIE)?.value, ...(await headerTokens())];
  for (const t of candidates) {
    const parsed = readPsychSessionToken(t ?? undefined);
    if (!parsed) continue;
    if (!(await isRoleSessionValid(t ?? undefined, "psych", PSYCH_SESSIONS_KEY))) continue;
    const psy = await db.psychologist.findUnique({ where: { id: parsed.id } });
    if (psy && psy.isActive) return psy;
  }
  return null;
}

/** Public shape of a doctor (no secrets). */
export function publicDoctor(d: {
  id: string;
  slug: string;
  name: string;
  specialty: string;
  bio?: string | null;
  experienceYears: number;
  rating: number;
  visitRate?: number;
  isOnShift?: boolean;
  clinicCode?: string;
  clinicName?: string;
  photo?: unknown;
}) {
  return {
    id: d.id,
    slug: d.slug,
    name: d.name,
    specialty: d.specialty,
    bio: d.bio ?? "",
    experienceYears: d.experienceYears,
    rating: d.rating,
    /* مورد ۳: نرخ ویزیت پزشک برای نمایش عمومی و محاسبه فاکتور */
    visitRate: typeof d.visitRate === "number" && d.visitRate > 0 ? d.visitRate : 0,
    isOnShift: d.isOnShift ?? false,
    clinicCode: d.clinicCode ?? "",
    clinicName: d.clinicName ?? "",
    /* مورد ۴: فقط فلگ وجود عکس — خود عکس از /api/doctors/[id]/photo سرو می‌شود */
    hasPhoto: Boolean(d.photo),
  };
}
