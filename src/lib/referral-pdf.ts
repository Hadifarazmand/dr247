/* ============================================================
   مدل سند معرفی‌نامه پزشکی و ارجاع بیمار — سربرگ رسمی + QR استعلام
   (بخش‌ها با DocModel تعریف و توسط pdf-engine به PDF A4 تبدیل می‌شود)
   ============================================================ */
import { toFa, type DocModel, type DocSection } from "@/lib/doc-pdf";
import { type SerializedReferral } from "@/lib/referral";

const PRIORITY_FA: Record<string, string> = {
  urgent: "فوری (بالا)",
  asap: "در اولین فرصت",
  routine: "عادی",
};

const TYPE_FA: Record<string, string> = {
  specialist_doctor: "ارجاع به پزشک متخصص",
  other_doctor: "ارجاع به پزشک دیگر",
  clinic: "ارجاع به درمانگاه",
  hospital: "ارجاع به بیمارستان",
};

function kv(k: string, v: string, opts?: { ltr?: boolean; bold?: boolean }) {
  return { k, v: v || "—", ...opts };
}

/** مدل کامل معرفی‌نامه با بخش‌های استاندارد */
export function buildReferralDocModel(r: SerializedReferral, stampFa: string): DocModel {
  const p = r.patientInfo;
  const d = r.doctorInfo;

  const destinationParts = [
    r.destinationSpecialty ? `تخصص/بخش موردنیاز: ${r.destinationSpecialty}` : "",
    r.destinationName ? `نام پزشک یا مرکز مقصد: ${r.destinationName}` : "",
  ].filter(Boolean);

  const sections: DocSection[] = [
    /* مشخصات بیمار */
    {
      title: "مشخصات بیمار",
      accent: true,
      kv: [
        kv("نام و نام خانوادگی", p.fullName),
        kv("سن", p.age ? `${toFa(p.age)} سال` : ""),
        kv("جنسیت", p.gender),
        kv("کد ملی", p.nationalId, { ltr: true }),
        kv("بیمه", p.insurance),
        kv("شماره تماس", p.phone, { ltr: true }),
        kv("کد پرونده در سامانه", r.recordCode, { ltr: true }),
        kv("پزشک ارجاع‌دهنده", [d.name, d.specialty].filter(Boolean).join(" — ")),
      ],
    },
    /* نوع و اولویت */
    {
      title: "نوع و اولویت ارجاع",
      kv: [
        { k: "نوع ارجاع", v: TYPE_FA[r.type] ?? r.type, bold: true },
        { k: "اولویت", v: PRIORITY_FA[r.priority] ?? r.priority, bold: true },
        ...(destinationParts.length
          ? [{ k: "مقصد ارجاع", v: destinationParts.join(" | "), bold: true }]
          : []),
      ],
    },
    { title: "شرح حال و علائم بیمار", paragraphs: [r.history] },
    { title: "سوابق پزشکی مرتبط", paragraphs: [r.medicalHistory] },
    { title: "تشخیص اولیه پزشک ارجاع‌دهنده", accent: true, paragraphs: [r.diagnosis] },
    { title: "علت و ضرورت ارجاع", accent: true, paragraphs: [r.reason] },
    { title: "اقدامات و توصیه‌های انجام‌شده تا این لحظه", paragraphs: [r.actions] },
    ...(r.notes ? [{ title: "توضیحات تکمیلی پزشک", paragraphs: [r.notes] } as DocSection] : []),
    /* هشدار رسمی */
    {
      title: "نکته مهم",
      warn: true,
      paragraphs: [
        "این معرفی‌نامه صرفاً بیانگر نظر پزشک ارجاع‌دهنده درباره ضرورت بررسی بیشتر است و به هیچ عنوان به‌معنای تأیید پذیرش بیمار، رزرو نوبت یا تعهد درمانی/مالی مرکز مقصد نیست. تصمیم نهایی پذیرش و روند درمان طبق قواعد مرکز درمانی مقصد انجام می‌شود. اطلاعات خوداظهاری بیمار از تشخیص پزشک جدا بوده و تشخیص و علت ارجاع توسط پزشک تأیید و امضا شده است.",
      ],
    },
  ];

  return {
    title: "معرفی‌نامه پزشکی و ارجاع بیمار",
    docNumber: r.docNumber,
    stampFa,
    sections,
    footnote:
      "اصالت این سند را می‌توانید با بارکد بالا در سامانه دکتر ۲۴۷ استعلام کنید — هیچ اطلاعات پزشکی محرمانه‌ای در این استعلام عمومی نمایش داده نمی‌شود.",
    signTitle: "امضا و مهر پزشک ارجاع‌دهنده",
  };
}
