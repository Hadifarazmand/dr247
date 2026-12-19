"use client";

/** Small fetch helpers for Dr247 frontend */

/* ============================================================
   کانال دوم نشست (X-Session-Token)
   وقتی سایت داخل iframe جاسازی شده باشد (مثل پیش‌نمایش)، مرورگر کوکی
   SameSite=Lax را در درخواست‌های همان iframe ارسال نمی‌کند و ورود به
   پنل‌ها «انجام نمی‌شود». راه‌حل: توکنِ نشست از بدنه پاسخ لاگین در
   sessionStorage ذخیره می‌شود و با هر درخواستِ همان نقش در هدر
   X-Session-Token برگردانده می‌شود. سرور هر دو کانال را با همان
   اعتبارسنجی (امضا + kind + jti + انقضا) می‌پذیرد.
   ============================================================ */

type Role = "admin" | "accountant" | "doctor" | "patient" | "psychologist";

const TOKEN_KEY: Record<Role, string> = {
  admin: "dr247_token_admin",
  accountant: "dr247_token_accountant",
  doctor: "dr247_token_doctor",
  patient: "dr247_token_patient",
  psychologist: "dr247_token_psychologist",
};

function roleForUrl(url: string): Role | null {
  if (url.includes("/api/admin")) return "admin";
  if (url.includes("/api/accountant")) return "accountant";
  if (url.includes("/api/doctor")) return "doctor";
  if (url.includes("/api/patient")) return "patient";
  if (url.includes("/api/psych/")) return "psychologist";
  return null;
}

export function saveRoleToken(role: Role, token: string) {
  try {
    sessionStorage.setItem(TOKEN_KEY[role], token);
  } catch {
    /* حالت نادر — مرورگر اجازه ذخیره نمی‌دهد؛ کوکی به‌تنهایی کار می‌کند */
  }
}

export function clearRoleToken(role: Role) {
  try {
    sessionStorage.removeItem(TOKEN_KEY[role]);
  } catch {
    /* ignore */
  }
}

function authHeaders(_url?: string): Record<string, string> {
  /* همه توکن‌های نشست موجود (هر نقش) در یک هدر — سرور هر اعتبارسنج فقط
     توکنِ kind خودش را می‌پذیرد؛ این کار مسیرهایی مثل /api/invoice که
     هم برای بیمار و هم برای ادمین مجازند را هم پوشش می‌دهد */
  const tokens: string[] = [];
  try {
    for (const key of Object.values(TOKEN_KEY)) {
      const t = sessionStorage.getItem(key);
      if (t) tokens.push(t);
    }
  } catch {
    /* ignore */
  }
  return tokens.length ? { "X-Session-Token": tokens.join(" ") } : {};
}
export { authHeaders };

export async function publicFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const res = await fetch(url, {
    ...init,
    headers: { ...authHeaders(url), "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  const role = roleForUrl(url);
  if (role) {
    /* لاگین/ثبت‌نام موفق → توکن نشست ذخیره می‌شود */
    const token = (data as { token?: unknown })?.token;
    if (typeof token === "string" && token.length > 10) saveRoleToken(role, token);
    /* خروج یا نشست منقضی → توکن ذخیره‌شده پاک می‌شود
       فیکس: خروج با POST هم توکنِ sessionStorage را پاک می‌کند — قبلاً فقط
       DELETE پاک می‌کرد و بعد از خروج، هدر هنوز توکن را می‌فرستد و «سلام (نام)»
       در هدر باقی می‌ماند و پنل با توکن کهنه باز می‌شد */
    if (method === "DELETE" || url.includes("/logout")) clearRoleToken(role);
    if (!res.ok && res.status === 401) clearRoleToken(role);
  }
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? "خطای غیرمنتظره رخ داد");
  }
  return data as T;
}

export async function postJSON<T>(url: string, body: unknown): Promise<T> {
  return publicFetch<T>(url, { method: "POST", body: JSON.stringify(body) });
}

/** PATCH helper — برای تغییر وضعیت‌ها (سفارش دارو و…) */
export async function patchJSON<T>(url: string, body: unknown): Promise<T> {
  return publicFetch<T>(url, { method: "PATCH", body: JSON.stringify(body) });
}

/** Multipart upload (files). No Content-Type header — browser sets it. */
export async function postForm<T>(url: string, form: FormData): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    body: form,
    headers: { ...authHeaders(url) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? "خطا در بارگذاری فایل");
  }
  return data as T;
}
