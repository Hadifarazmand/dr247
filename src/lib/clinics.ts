import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { tehranDateKey, tehranMinutes } from "@/lib/jalali";

/* ============================================================
   Settings (key/value) — admin password lives here
============================================================ */

export async function getSetting(key: string): Promise<string | null> {
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  await db.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

const ADMIN_PW_KEY = "adminPasswordHash";
/* امنیت: یوزرنیم مدیر هم مثل رمز در دیتابیس نگهداری می‌شود و قابل تغییر است؛
   هیچ یوزر/رمز پیش‌فرض متنی در کد وجود ندارد — مقداردهی اولیه فقط با اسکریپت seed. */
const ADMIN_USERNAME_KEY = "adminUsername";
/* مورد ۱۹: رمز و یوزرنیم حسابدار — کاملاً جدا از ادمین */
const ACCOUNTANT_PW_KEY = "accountantPasswordHash";
const ACCOUNTANT_USERNAME_KEY = "accountantUsername";

/* ---------- اعتبارنامه مدیر (یوزر + رمز) ---------- */

export async function hasAdminCredentials(): Promise<boolean> {
  const stored = await getSetting(ADMIN_PW_KEY);
  return Boolean(stored);
}

export async function setAdminCredentials(username: string, password: string) {
  await setSetting(ADMIN_USERNAME_KEY, username.trim());
  await setSetting(ADMIN_PW_KEY, hashPassword(password));
}

/* ---------- خودترمیمی اعتبارنامه پنل‌ها از متغیرهای محیطی ----------
 * سناریو: روی سرور، نصاب apache-lamp.sh / update.sh مقدارهای
 * PANEL_ADMIN_USER / PANEL_ADMIN_PASS / PANEL_ACC_USER / PANEL_ACC_PASS را
 * از deploy/.env داخل /etc/dr247.env می‌نویسد. اگر دیتابیس به هر دلیلی
 * نو شود یا اعتبارنامه‌ها در آن ثبت نشده باشند (مثل اولین نصب یا جابه‌جایی
 * دیتابیس)، مسیر ورود همین‌جا خودش اعتبارنامه را از env ثبت می‌کند و
 * پیام ۴۰۹ «اعتبارنامه مقداردهی نشده» دیگر هرگز نمایش داده نمی‌شود.
 * امنیت: فقط وقتی دیتابیس «هیچ» اعتبارنامه‌ای ندارد؛ env سرور است نه
 * ورودی کاربر؛ مقدار به‌صورت hash ذخیره می‌شود. */
function validPanelEnv(user: string | undefined, pass: string | undefined): boolean {
  return Boolean(user && pass && user.trim().length >= 4 && pass.length >= 8);
}

export async function ensureAdminCredentialsFromEnv(): Promise<boolean> {
  if (await hasAdminCredentials()) return true;
  const user = process.env.PANEL_ADMIN_USER;
  const pass = process.env.PANEL_ADMIN_PASS;
  if (!validPanelEnv(user, pass)) return false;
  await setAdminCredentials(user!.trim(), pass!);
  return true;
}

export async function ensureAccountantCredentialsFromEnv(): Promise<boolean> {
  if (await hasAccountantCredentials()) return true;
  const user = process.env.PANEL_ACC_USER;
  const pass = process.env.PANEL_ACC_PASS;
  if (!validPanelEnv(user, pass)) return false;
  await setAccountantCredentials(user!.trim(), pass!);
  return true;
}

/** فقط برای مسیر «تغییر رمز» داخل پنل — چون کاربر از قبل احراز شده و رمز فعلی را می‌داند */
export async function verifyAdminPasswordCurrent(password: string): Promise<boolean> {
  const stored = await getSetting(ADMIN_PW_KEY);
  if (!stored) return false;
  return verifyPassword(password, stored);
}

export async function verifyAdminIdentity(username: string, password: string): Promise<boolean> {
  const storedUser = await getSetting(ADMIN_USERNAME_KEY);
  const stored = await getSetting(ADMIN_PW_KEY);
  if (!storedUser || !stored) return false;
  if (username.trim().toLowerCase() !== storedUser.toLowerCase()) return false;
  return verifyPassword(password, stored);
}

export async function changeAdminPassword(password: string) {
  await setSetting(ADMIN_PW_KEY, hashPassword(password));
}

/** خواندن نام کاربری فعلی مدیر — برای ثبت رخداد تغییر اطلاعات ورود */
export async function getAdminUsername(): Promise<string> {
  return (await getSetting(ADMIN_USERNAME_KEY)) ?? "";
}

export async function changeAdminUsername(username: string) {
  await setSetting(ADMIN_USERNAME_KEY, username.trim());
}

/* ---------- اعتبارنامه حسابدار (مورد ۱۹ + امنیت: یوزرنیم اختصاصی) ---------- */

export async function hasAccountantCredentials(): Promise<boolean> {
  const stored = await getSetting(ACCOUNTANT_PW_KEY);
  return Boolean(stored);
}

export async function setAccountantCredentials(username: string, password: string) {
  await setSetting(ACCOUNTANT_USERNAME_KEY, username.trim());
  await setSetting(ACCOUNTANT_PW_KEY, hashPassword(password));
}

/** فقط برای مسیر «تغییر رمز» داخل پنل حسابدار */
export async function verifyAccountantPasswordCurrent(password: string): Promise<boolean> {
  const stored = await getSetting(ACCOUNTANT_PW_KEY);
  if (!stored) return false;
  return verifyPassword(password, stored);
}

export async function verifyAccountantIdentity(username: string, password: string): Promise<boolean> {
  const storedUser = await getSetting(ACCOUNTANT_USERNAME_KEY);
  const stored = await getSetting(ACCOUNTANT_PW_KEY);
  if (!storedUser || !stored) return false;
  if (username.trim().toLowerCase() !== storedUser.toLowerCase()) return false;
  return verifyPassword(password, stored);
}

export async function changeAccountantPassword(password: string) {
  await setSetting(ACCOUNTANT_PW_KEY, hashPassword(password));
}

/** خواندن نام کاربری فعلی حسابدار — برای ثبت رخداد تغییر اطلاعات ورود */
export async function getAccountantUsername(): Promise<string> {
  return (await getSetting(ACCOUNTANT_USERNAME_KEY)) ?? "";
}

export async function changeAccountantUsername(username: string) {
  await setSetting(ACCOUNTANT_USERNAME_KEY, username.trim());
}

/* ============================================================
   Jalali calendar — re-exported from the client-safe module
============================================================ */

export {
  jalaliToDateKey,
  dateKeyToJalali,
  jalaliMonthLength,
  JALALI_MONTHS,
  WEEKDAYS_FA,
  dateKey,
  addDaysKey,
  jalaliLabel,
  tehranDateKey,
  tehranMinutes,
} from "@/lib/jalali";

/* ============================================================
   Shift helpers
============================================================ */

/** minutes since midnight, Tehran local time */
export function nowMinutes(): number {
  return tehranMinutes();
}

export interface ShiftTimingRow {
  date: string;
  startMin: number;
  endMin: number;
}

export interface ShiftRow extends ShiftTimingRow {
  id: string;
  doctorId: string;
  clinicId: string | null;
  doctor?: { id: string; name: string; specialty: string; username: string };
  clinic?: { id: string; name: string; kind: string; code: string } | null;
}

export function shiftIsActive(s: ShiftTimingRow): boolean {
  return s.date === tehranDateKey() && s.startMin <= tehranMinutes() && tehranMinutes() < s.endMin;
}

/* ============================================================
   مورد ۱۶ — وضعیت شیفت الزاماً از زمان‌بندی خوانده می‌شود
   مورد ۱۰ — نسخه سخت‌گیرانه: هر پزشک فقط داخل بازه‌های تعریف‌شدهٔ ادمین
   فعال است، «نه زودتر و نه دیرتر». اگر برای امروز شیفت ثبت نشده باشد،
   پزشک خارج از شیفت است و کلید دستی جای زمان‌بندی ادمین را نمی‌گیرد
   (کلید دستی فقط می‌تواند پزشکِ داخل شیفت را خاموش کند).
============================================================ */

export interface OnShiftDoctorLike {
  id: string;
  isOnShift?: boolean;
  isOnline?: boolean;
}

/** آیا پزشک همین حالا داخل یکی از شیفت‌های تعریف‌شدهٔ خودش است؟ */
export async function doctorIsOnShiftNow(doctor: OnShiftDoctorLike): Promise<boolean> {
  /* پزشک آنلاین هیچ‌وقت وابسته به شیفت حضوری نیست — همیشه در دسترس */
  if (doctor.isOnline) return true;
  const today = tehranDateKey();
  const nm = tehranMinutes();
  const shifts = await db.shift.findMany({
    where: { doctorId: doctor.id, date: today },
    select: { date: true, startMin: true, endMin: true },
  });
  /* مورد ۱۰ — فقط داخل بازه‌های ادمین؛ بدون شیفتِ امروز = خارج از شیفت */
  return shifts.some((s) => s.startMin <= nm && nm < s.endMin);
}

/* ============================================================
   Smart specialty → doctor matching
============================================================ */

/** Keyword groups: a patient complaint/specialty maps to these keywords. */
export const SPECIALTY_KEYWORD_MAP: { specialty: string; keywords: string[] }[] = [
  { specialty: "قلب", keywords: ["قلب", "عروق", "قلبی", "فشار خون", "تنگی نفس قلبی", "آنژین", "آریتمی", "palpitation", "cardiac"] },
  { specialty: "مغز و اعصاب", keywords: ["مغز", "اعصاب", "عصبی", "سرگیجه", "تشنج", "میگرن", "فلج", "بی‌حسی", "لرزش", "پارکینسون", "سکته"] },
  { specialty: "داخلی", keywords: ["داخلی", "داخله", "دیابت", "قند", "تیروئید", "غدد", "کم‌خونی", "تب"] },
  { specialty: "گوارش", keywords: ["گوارش", "معده", "روده", "کبد", "زرد", "یبوست", "اسهال", "سوءهاضمه", "ریفلاکس"] },
  { specialty: "ریه", keywords: ["ریه", "تنفسی", "تنگی نفس", "آسم", "برونشیت", "سرفه", "خون‌ریف"] },
  { specialty: "ارتوپدی", keywords: ["ارتوپدی", "استخوان", "مفصل", "زانو", "کمر", "گردن درد", "شکستگی", "آرتریت"] },
  { specialty: "پوست", keywords: ["پوست", "پوست و مو", "مو و پوست", "زیبایی", "جوش", "آکنه", "خارش", "الرژی پوستی", "سوریازیس"] },
  { specialty: "زنان و زایمان", keywords: ["زنان", "زایمان", "بارداری", "نازایی", "رحم", "تخمدان"] },
  { specialty: "اطفال", keywords: ["اطفال", "کودکان", "کودک", "نوزاد", "شیرخوار"] },
  { specialty: "اورولوژی", keywords: ["اورولوژی", "کلیه", "مثانه", "پروستات", "ادرار", "سنگ کلیه"] },
  { specialty: "چشم", keywords: ["چشم", "بینایی", "عیوب انکساری", "آب مروارید", "گلوکوم"] },
  { specialty: "گوش و حلق و بینی", keywords: ["گوش", "حلق", "بینی", "لاله", "سمع", "سینوزیت"] },
  { specialty: "روانپزشکی", keywords: ["روانپزشکی", "افسردگی", "اضطراب", "خواب", "وسواس", "استرس مزمن"] },
  { specialty: "دندان", keywords: ["دندان", "دهان", "لثه"] },
  { specialty: "عمومی", keywords: ["عمومی", "خانواده", "سردرد", "تب", "سرماخوردگی", "گلودرد"] },
];

/** Which keyword-group does a doctor specialty string belong to? */
export function specialtyGroup(specialty: string): string[] {
  const s = (specialty || "").trim();
  const groups: string[] = [];
  for (const g of SPECIALTY_KEYWORD_MAP) {
    if (g.keywords.some((k) => s.includes(k))) groups.push(g.specialty);
  }
  if (groups.length === 0) groups.push("عمومی");
  return groups;
}

/** Reverse: which group best matches an AI-suggested specialty string? */
export function suggestedGroup(suggested: string | null | undefined): string {
  if (!suggested) return "عمومی";
  const s = suggested.trim();
  for (const g of SPECIALTY_KEYWORD_MAP) {
    if (g.keywords.some((k) => s.includes(k))) return g.specialty;
  }
  return "عمومی";
}

/**
 * Pick the best doctor for a suggested specialty.
 * Priority: 1) matching specialty AND currently on shift, 2) matching specialty (any),
 * 3) general/internal doctor on shift, 4) any doctor on shift. Returns null if nobody.
 */
export async function pickDoctorForSpecialty(suggestedSpecialty: string | null | undefined): Promise<{
  id: string;
  name: string;
  specialty: string;
} | null> {
  const target = suggestedGroup(suggestedSpecialty);
  const doctors = await db.doctor.findMany();
  if (doctors.length === 0) return null;

  const todayKey = tehranDateKey();
  const nm = tehranMinutes();
  const shifts = await db.shift.findMany();
  const onShiftIds = new Set(
    shifts
      .filter((s) => s.date === todayKey && s.startMin <= nm && nm < s.endMin)
      .map((s) => s.doctorId)
  );

  const bySpecialty = doctors.filter((d) => specialtyGroup(d.specialty).includes(target));
  const generalists = doctors.filter((d) =>
    ["عمومی", "داخلی"].some((g) => specialtyGroup(d.specialty).includes(g))
  );

  /* قاعدهٔ مدیر: پزشک آنلاین همیشه در دسترس پذیرش است (شیفت ندارد) */
  const available = (d: (typeof doctors)[number]) =>
    onShiftIds.has(d.id) || d.isOnShift || d.isOnline;

  const pick = (list: typeof doctors) =>
    [...list].sort((a, b) => b.rating - a.rating)[0] ?? null;

  return (
    pick(bySpecialty.filter(available)) ??
    pick(bySpecialty) ??
    pick(generalists.filter(available)) ??
    pick(generalists) ??
    pick(doctors.filter(available)) ??
    pick(doctors)
  );
}

/* ============================================================
   Clinic code generator
============================================================ */

export function generateClinicCode(): string {
  return `CLN-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export { toLatinDigits } from "@/lib/types";
