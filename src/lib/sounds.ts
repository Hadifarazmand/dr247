"use client";

/**
 * صداهای رابط دکتر ۲۴۷ — با Web Audio API ساخته می‌شوند (بدون فایل صوتی، بدون حجم اضافه).
 * مرورگرها پخش صدا را فقط بعد از اولین تعامل کاربر اجازه می‌دهند؛ پس با unlockAudio()
 * روی همان کلیکِ دکمه، زمینه صدا آماده می‌شود و بعد چلیک پخش می‌گردد.
 */

let ctx: AudioContext | null = null;

type Ctor = typeof AudioContext;

function getCtor(): Ctor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** روی اولین کلیک کاربر صدا کنید تا پخش‌های بعدی حتماً اجازه داشته باشند */
export function unlockAudio(): void {
  try {
    const Ctor = getCtor();
    if (!Ctor) return;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    /* صدا حیاتی نیست — بی‌صدا رد کن */
  }
}

/** یک نت کوتاه با پوش decay نرم */
function tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType = "sine") {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/**
 * «چلیک» کوچک شروع گفت‌وگوی هوشمند — دو نت بلند و براق مثل برخورد استکانی جراحی.
 * ظریف است و از سلامت گوش مطمئن: گین پایین.
 */
export function playChime(): void {
  try {
    const Ctor = getCtor();
    if (!Ctor) return;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    /* اگر همان لحظه نت دیگری در حال پخش است، کمی صبر تا تداخل نشود */
    void now;
    tone(1567.98, 0, 0.16, 0.06); // G6
    tone(2093.0, 0.09, 0.22, 0.05); // C7
    tone(2637.02, 0.18, 0.26, 0.035); // E7 — ته‌رنگ براق
  } catch {
    /* بی‌صدا رد کن */
  }
}

/** تأیید کوچک پایان کار (دریافت کد ویزیت) — دو نت رو به پایین، خیلی آرام */
export function playDone(): void {
  try {
    const Ctor = getCtor();
    if (!Ctor) return;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    tone(1046.5, 0, 0.14, 0.05); // C6
    tone(1318.51, 0.1, 0.2, 0.04); // E6
  } catch {
    /* بی‌صدا رد کن */
  }
}

/**
 * زنگ اعلان سفارش جدید دارو برای پنل مدیریت — دینگ‌دونگ دو ضربِ محکم و قابل تشخیص
 * از صداهای دیگر؛ کمی بم‌تر تا «سفارش تجاری» حس شود.
 */
export function playNotify(): void {
  try {
    const Ctor = getCtor();
    if (!Ctor) return;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    tone(830.61, 0, 0.18, 0.07); // G#5
    tone(622.25, 0.14, 0.24, 0.07); // D#5
    tone(830.61, 0.3, 0.3, 0.05); // G#5 تکرار ملایم
  } catch {
    /* بی‌صدا رد کن */
  }
}

/* ------------------------------------------------------------
   مورد ۴: زنگ تماس ورودی برای پزشک — مثل زنگ تلفن واقعی
   دو ضربه سریع + مکث، به‌صورت حلقه تکرارشونده تا پاسخ داده شود.
   ------------------------------------------------------------ */

let ringTimer: ReturnType<typeof setInterval> | null = null;

function ringBurst(): void {
  if (!ctx) return;
  /* یک «دینگ-دونگ» تلفنی: دو نت با بافت square شبیه رینگ‌تون */
  tone(1046.5, 0, 0.28, 0.09, "triangle"); // C6
  tone(783.99, 0.32, 0.3, 0.09, "triangle"); // G5
}

/** شروع زنگ تماس ورودی — تکرار تا stopRingtone */
export function startRingtone(): void {
  try {
    const Ctor = getCtor();
    if (!Ctor) return;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    if (ringTimer) return; /* اگر در حال زنگ زدن است، دوباره شروع نکن */
    ringBurst();
    ringTimer = setInterval(ringBurst, 2000);
  } catch {
    /* بی‌صدا رد کن */
  }
}

/** توقف زنگ تماس ورودی */
export function stopRingtone(): void {
  if (ringTimer) {
    clearInterval(ringTimer);
    ringTimer = null;
  }
}
