/* ============================================================
   مورد ۱۱ — بانک داروهای گسترده (دوزبانه فارسی/انگلیسی + دوزها)
   برای «افزودن سریع دارو به نسخه» پنل پزشک.
   امنیت داده: تک‌منبع داده = drug-bank.data.ts (تلفیق‌شده با دیتاست
   رسمی WHO ATC/DDD 2026) — دوزها، مسیر مصرف و کد ATC هر دارو از
   همان فایل خوانده می‌شود تا نمایش برای پزشک بدون خطا باشد.
   بدون وابستگی خارجی — سبک و سریع برای لود اول صفحه.
   ============================================================ */
import { DRUG_BANK_DATA } from "./drug-bank.data";

export type DrugFormKey =
  | "tablet"
  | "capsule"
  | "syrup"
  | "ampoule"
  | "serum"
  | "irrigation"
  | "sachet"
  | "oraldrop"
  | "eyedrop"
  | "eardrop"
  | "nasaldrop"
  | "spray"
  | "inhaler"
  | "suppository"
  | "vaginal-suppository"
  | "ointment"
  | "cream"
  | "gel"
  | "lotion"
  | "shampoo"
  | "solution"
  | "powder"
  | "insulin";

export interface DrugBankItem {
  /** نام انگلیسی صحیح (Generic) */
  en: string;
  /** نام فارسی صحیح */
  fa: string;
  /** شکل دارویی */
  form: DrugFormKey;
  /** دوزهای مرتبط با همین دارو — پزشک انتخاب می‌کند */
  doses: string[];
  /** دسته دارویی */
  cat: string;
  /** دوز روزانه استاندارد بزرگسال — بر پایه دیتاست رسمی WHO ATC/DDD 2026 */
  ddd?: string;
  /** مسیر مصرف استاندارد */
  adm?: string;
  /** کد ATC سازمان جهانی بهداشت */
  atc?: string;
  /** نکته ایمنی / سقف دوز */
  note?: string;
}

/** برچسب فارسی هر شکل دارویی */
export const DRUG_FORM_FA: Record<DrugFormKey, string> = {
  tablet: "قرص",
  capsule: "کپسول",
  syrup: "شربت",
  ampoule: "آمپول",
  serum: "سرم تزریقی",
  irrigation: "سرم شستشو",
  sachet: "ساشه خوراکی",
  oraldrop: "قطره خوراکی",
  eyedrop: "قطره چشمی",
  eardrop: "قطره گوشی",
  nasaldrop: "قطره بینی",
  spray: "اسپری",
  inhaler: "دستگاه استنشاقی",
  suppository: "شیاف",
  "vaginal-suppository": "شیاف واژینال",
  ointment: "پماد",
  cream: "کرم",
  gel: "ژل",
  lotion: "لوسیون",
  shampoo: "شامپو",
  solution: "محلول",
  powder: "پودر",
  insulin: "انسولین",
};

/** دسته‌های دارویی بانک */
export const DRUG_CATEGORIES = [
  "ضددرد و ضدتب",
  "آنتی‌بیوتیک",
  "ضدویروس",
  "ضدقارچ",
  "ضدانگل",
  "ضدآلرژی",
  "گوارش و معده",
  "قلب و عروق",
  "دیابت و انسولین",
  "غدد و تیروئید",
  "تنفسی",
  "اعصاب و تشنج",
  "روانپزشکی",
  "مکمل و ویتامین",
  "کورتیکواستروئید",
  "ادراری و کلیه",
  "چشم",
  "گوش و بینی",
  "پوست و مو",
  "زنان و هورمونی",
  "اورژانس",
] as const;

/** بانک نهایی داروها — تک‌منبع داده: drug-bank.data.ts (WHO ATC/DDD 2026 تلفیق‌شده) */
export const DRUG_BANK: DrugBankItem[] = DRUG_BANK_DATA.map((d) => ({
  en: d.en,
  fa: d.fa,
  form: d.form as DrugFormKey,
  doses: d.doses,
  cat: d.cat,
  ddd: d.ddd,
  adm: d.adm,
  atc: d.atc,
  note: d.note,
}));

/* ---------------- جستجو ---------------- */

/** نرمال‌سازی فارسی: ي→ی، ك→ک، نیم‌فاصله، اعراب و فواصل اضافی */
function norm(s: string): string {
  return String(s ?? "")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ۀ|ة/g, "ه")
    .replace(/[\u064B-\u0652\u0670]/g, "")
    .replace(/\u200c/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * جستجوی دارو — پزشک باید حداقل ۳ حرف بنویسد تا پیشنهاد بدهد (دقت بالاتر).
 * هم فارسی هم انگلیسی جستجو می‌شود؛ تطابق «شروع نام» اولویت دارد.
 */
export function searchDrugs(query: string, limit = 9): DrugBankItem[] {
  const q = norm(query);
  if (q.length < 3) return [];
  const scored: { d: DrugBankItem; score: number }[] = [];
  for (const d of DRUG_BANK) {
    const fa = norm(d.fa);
    const en = norm(d.en);
    let score = -1;
    if (fa.startsWith(q) || en.startsWith(q)) score = 0;
    else if (fa.includes(q) || en.includes(q)) score = 1;
    else if (norm(d.en.replace(/-/g, " ")).split(" ").some((w) => w.startsWith(q))) score = 2;
    if (score >= 0) scored.push({ d, score });
  }
  scored.sort((a, b) => a.score - b.score || a.d.fa.localeCompare(b.d.fa, "fa"));
  return scored.slice(0, limit).map((s) => s.d);
}
