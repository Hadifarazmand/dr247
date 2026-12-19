/* ============================================================
   موتور ۱ — «تفسیر کامل آزمایش» دکتر۲۴۷ (رایگان، بدون کلید)
   ----------------------------------------------------------------
   الگوریتم اختصاصی این موتور:
   ۱) جدول مرجع گستردهٔ بزرگسالان با ۴۳ آزمایش رایج (قند، چربی،
      کبد، کلیه، خون، تیروئید، ویتامین‌ها، الکترولیت‌ها…)
   ۲) خواندن همهٔ آیتم‌های کمّی برگه + محدودهٔ مرجع چاپ‌شده روی
      خودِ برگه (اگر منطقی باشد مقدم بر محدودهٔ داخلی است)
   ۳) دسته‌بندی یافته‌ها در ۷ دامنهٔ بدنی و گزارش پوشش هر دامنه
   ۴) جمع‌بندی دامنه‌ای: قند خون / چربی / کبد / کلیه / خون /
      تیروئید / التهاب — با زبان ساده برای بیمار
   ============================================================ */

import {
  extractNumericItems,
  itemToFinding,
  urgencyFrom,
  urgencyNoteFor,
  baseAdvice,
  unreadableResult,
  toFa,
  fmtNum,
  type LabTestDef,
  type LocalLabFinding,
  type LocalLabParsed,
  type ParsedItem,
} from "./core";

/* ---------- جدول مراجع استاندارد بزرگسالان ---------- */
const FULL_TESTS: LabTestDef[] = [
  {
    keys: ["wbc", "leukocyte count", "leukocyte", "goyche sefid", "گویچه های سفید"],
    nameFa: "گویچه‌های سفید خون (WBC)",
    unit: "10^3/µL",
    low: 4, high: 10, decimals: 1, category: "cbc",
    meaningHigh: "بیش از محدودهٔ طبیعی است؛ معمولاً با عفونت یا التهاب فعال همراه است. برای یافتن علت، به پزشک مراجعه کنید.",
    meaningLow: "کمتر از محدودهٔ طبیعی است؛ می‌تواند با برخی عفونت‌های ویروسی یا ضعف مقاومت بدن مرتبط باشد؛ بررسی پزشکی توصیه می‌شود.",
    adviceHigh: "در صورت تب، لرز یا درد شدید، بلافاصله به پزشک مراجعه کنید",
    adviceLow: "برای بررسی علت کاهش گویچه‌های سفید با پزشک مشورت کنید",
  },
  {
    keys: ["rbc", "erythrocyte count", "erythrocyte", "goyche sorh", "گویچه های قرمز"],
    nameFa: "گویچه‌های قرمز خون (RBC)",
    unit: "10^6/µL",
    low: 4.0, high: 6.0, decimals: 1, category: "cbc",
    meaningHigh: "بالاتر از محدودهٔ معمول است؛ در کم‌آبی بدن یا برخی شرایط دیگر دیده می‌شود؛ پزشک با مجموع سایر آیتم‌ها تفسیر می‌کند.",
    meaningLow: "کمتر از معمول است و می‌تواند از نشانه‌های کم‌خونی باشد؛ با هموگلوبین و فریتین بررسی شود.",
    adviceLow: "برای بررسی کم‌خونی آزمایش آهن و فریتین را با پزشک در میان بگذارید",
  },
  {
    keys: ["hgb", "hemoglobin", "haemoglobin", "هموگلوبین"],
    nameFa: "هموگلوبین (HGB)",
    unit: "g/dL",
    low: 12, high: 17, decimals: 1, category: "cbc",
    meaningHigh: "بالاتر از معمول است؛ در کم‌آبی شدید بدن یا برخی بیماری‌ها رخ می‌دهد؛ تفسیر با پزشک.",
    meaningLow: "پایین‌تر از طبیعی است؛ نشانهٔ شایع کم‌خونی است. اگر خستگی، رنگ‌پریدگی یا سرگیجه دارید حتماً پیگیری کنید.",
    adviceLow: "غذاهای غنی از آهن مصرف کنید و برای بررسی علت کم‌خونی به پزشک مراجعه کنید",
    criticalLow: 7,
  },
  {
    keys: ["hct", "hematocrit", "pcv"],
    nameFa: "هماتوکریت (HCT)",
    unit: "%",
    low: 36, high: 50, decimals: 1, category: "cbc",
    meaningHigh: "بالاتر از معمول است؛ معمولاً با کم‌آبی بدن همراه است؛ نوشیدن آب کافی و بررسی پزشک توصیه می‌شود.",
    meaningLow: "پایین‌تر از طبیعی است؛ همراه با هموگلوبین پایین نشانهٔ کم‌خونی است.",
  },
  {
    keys: ["plt", "platelet", "platelets", "پلاکت"],
    nameFa: "پلاکت خون (PLT)",
    unit: "10^3/µL",
    low: 150, high: 450, decimals: 0, category: "cbc",
    meaningHigh: "بالاتر از محدوده است؛ گاهی گذرا و واکنشی است؛ در چند هفته با تکرار آزمایش بررسی می‌شود.",
    meaningLow: "کمتر از طبیعی است؛ خطر خون‌ریزی را کمی بالا می‌برد؛ اگر کبودی یا خون‌ریزی غیرعادی دارید سریع به پزشک مراجعه کنید.",
    adviceLow: "اگر کبودی خودبه‌خودی یا خون‌ریزی طولانی دارید، سریع به پزشک مراجعه کنید",
    criticalLow: 50,
    criticalHigh: 800,
  },
  {
    keys: ["mcv"],
    nameFa: "حجم متوسط گویچه قرمز (MCV)",
    unit: "fL",
    low: 80, high: 100, decimals: 1, category: "cbc",
    meaningHigh: "گویچه‌های خون بزرگ‌تر از معمول‌اند؛ می‌تواند با کمبود ویتامین B12 یا فولات مرتبط باشد.",
    meaningLow: "گویچه‌های خون کوچک‌تر از معمول‌اند؛ الگوی شایع فقر آهن است؛ آزمایش آهن و فریتین کمک‌کننده است.",
  },
  {
    keys: ["mchc"],
    nameFa: "غلظت هموگلوبین گویچه (MCHC)",
    unit: "g/dL",
    low: 32, high: 36, decimals: 1, category: "cbc",
    meaningHigh: "کمی بالاتر از معمول است؛ کنار بقیهٔ آیتم‌های CBC تفسیر می‌شود.",
    meaningLow: "کمی پایین‌تر از معمول است؛ در فقر آهن رایج است.",
  },
  {
    keys: ["mch"],
    nameFa: "میانگین هموگلوبین گویچه (MCH)",
    unit: "pg",
    low: 27, high: 33, decimals: 1, category: "cbc",
    meaningHigh: "مقدار هموگلوبین هر گویچه بیشتر از معمول است؛ به‌تنهایی معمولاً نگران‌کننده نیست.",
    meaningLow: "کمتر از طبیعی است؛ در فقر آهن دیده می‌شود.",
  },
  {
    keys: ["fbs", "fpg", "fasting glucose", "fasting blood sugar", "گند ناشتا", "قند ناشتا", "قند خون ناشتا", "قند خون"],
    nameFa: "قند خون (FBS)",
    unit: "mg/dL",
    low: 70, high: 100, decimals: 0, category: "sugar",
    meaningHigh: "بالاتر از محدودهٔ طبیعی است؛ می‌تواند نشانهٔ شروع دیابت یا مقاومت به انسولین باشد؛ با پزشک پیگیری کنید.",
    meaningLow: "پایین‌تر از طبیعی است (قند پایین)؛ اگر سرگیجه، تعریق یا ضعف دارید به پزشک بگویید.",
    adviceHigh: "مصرف شیرینی و قند را کم کنید و برای تکرار آزمایش و بررسی دیابت با پزشک مشورت کنید",
    criticalHigh: 250,
    criticalLow: 55,
  },
  {
    keys: ["glycated hemoglobin", "hemoglobin a1c", "hba1c", "a1c"],
    nameFa: "هموگلوبین قندی (HbA1c)",
    unit: "%",
    low: 4, high: 5.6, decimals: 1, category: "sugar",
    meaningHigh: "میانگین قند سه ماه اخیر بالاتر از طبیعی است؛ با پزشک دربارهٔ کنترل قند و احتمال دیابت صحبت کنید.",
    adviceHigh: "برنامهٔ کنترل قند خون را با پزشک در میان بگذارید",
    criticalHigh: 9,
  },
  {
    keys: ["total cholesterol", "cholesterol", "chol", "کلسترول"],
    nameFa: "کلسترول کل",
    unit: "mg/dL",
    low: 0, high: 200, decimals: 0, category: "lipid",
    meaningHigh: "بالاتر از میزان مطلوب است؛ در درازمدت خطر بیماری قلبی را بالا می‌برد؛ با رژیم غذایی و نظر پزشک کنترل شود.",
    adviceHigh: "کاهش چربی و سرخ‌کردنی‌ها در غذا و فعالیت روزانه، سپس تکرار آزمایش ناشتا",
  },
  {
    keys: ["triglyceride", "triglicerid", "tg", "تری گلیسیرید", "تریگلیسیرید"],
    nameFa: "تری‌گلیسیرید (TG)",
    unit: "mg/dL",
    low: 0, high: 150, decimals: 0, category: "lipid",
    meaningHigh: "بالاتر از مطلوب است؛ معمولاً با قند و چربی زیاد در غذا، اضافه‌وزن و کم‌تحرکی بالا می‌رود.",
    adviceHigh: "کاهش قند، نوشیدنی شیرین و نان سفید؛ پیاده‌روی روزانه؛ تکرار آزمایش ناشتا با پزشک",
    criticalHigh: 500,
  },
  {
    keys: ["ldl"],
    nameFa: "کلسترول بد (LDL)",
    unit: "mg/dL",
    low: 0, high: 100, decimals: 0, category: "lipid",
    meaningHigh: "بالاتر از میزان مطلوب است؛ این کلسترول در جدار رگ‌ها رسوب می‌کند؛ با پزشک دربارهٔ رژیم و در صورت نیاز دارو صحبت کنید.",
    adviceHigh: "کاهش سرخ‌کردنی‌ها و چربی اشباع؛ مشورت با پزشک برای ارزیابی خطر قلبی",
  },
  {
    keys: ["hdl"],
    nameFa: "کلسترول خوب (HDL)",
    unit: "mg/dL",
    low: 40, high: 90, decimals: 0, category: "lipid",
    meaningHigh: "بالاتر از معمول است؛ HDL «کلسترول خوب» است و به‌تنهایی نگران‌کننده نیست.",
    meaningLow: "پایین‌تر از حد مطلوب است؛ محافظت قلب را کم می‌کند؛ ورزش هوازی روزانه آن را بالا می‌برد.",
    adviceLow: "پیاده‌روی تند یا ورزش هوازی روزانه و ترک سیگار، HDL را بالا می‌برد",
  },
  {
    keys: ["creatinine", "creatinin", "cr", "کراتینین"],
    nameFa: "کراتینین (Cr)",
    unit: "mg/dL",
    low: 0.6, high: 1.3, decimals: 1, category: "kidney",
    meaningHigh: "بالاتر از معمول است و می‌تواند نشان کم‌کاری کلیه باشد؛ با آب کافی و ارزیابی پزشک پیگیری شود.",
    adviceHigh: "نوشیدن آب کافی و ارزیابی عملکرد کلیه با پزشک",
    criticalHigh: 3.5,
  },
  {
    keys: ["bun", "urea", "اوره"],
    nameFa: "اورهٔ خون (BUN)",
    unit: "mg/dL",
    low: 15, high: 45, decimals: 0, category: "kidney",
    meaningHigh: "بالاتر از معمول است؛ کم‌آبی یا غذای پرپروتئین می‌تواند دلیل باشد؛ با کراتینین و نظر پزشک تفسیر شود.",
    meaningLow: "کمی پایین‌تر از معمول است؛ به‌تنهایی معمولاً نگران‌کننده نیست.",
  },
  {
    keys: ["uric acid", "اسید اوریک", "اسیداوریک"],
    nameFa: "اسید اوریک",
    unit: "mg/dL",
    low: 3.5, high: 7.2, decimals: 1, category: "kidney",
    meaningHigh: "بالاتر از طبیعی است؛ می‌تواند زمینهٔ نقرس و درد مفاصل باشد؛ کم کردن گوشت قرمز و جگر کمک می‌کند.",
    adviceHigh: "کاهش گوشت قرمز و جگر در غذا؛ در صورت درد مفاصل به پزشک مراجعه کنید",
  },
  {
    keys: ["alt", "sgpt", "gpt"],
    nameFa: "آنزیم کبدی (ALT)",
    unit: "U/L",
    low: 5, high: 40, decimals: 0, category: "liver",
    meaningHigh: "بالاتر از طبیعی است؛ نشانهٔ تحریک یا فشار بر کبد؛ بررسی چربی کبد و داروها با پزشک لازم است.",
    adviceHigh: "از خوددارویی پرهیز کنید و برای بررسی کبد با پزشک مشورت کنید",
    criticalHigh: 200,
  },
  {
    keys: ["ast", "sgot"],
    nameFa: "آنزیم کبدی (AST)",
    unit: "U/L",
    low: 5, high: 40, decimals: 0, category: "liver",
    meaningHigh: "بالاتر از طبیعی است؛ همراه ALT بالا معمولاً نشان فشار بر کبد است.",
    adviceHigh: "همراه نتیجهٔ ALT با پزشک بررسی کنید",
  },
  {
    keys: ["alp", "alkaline phosphatase"],
    nameFa: "آنزیم کبدی/استخوانی (ALP)",
    unit: "U/L",
    low: 40, high: 130, decimals: 0, category: "liver",
    meaningHigh: "بالاتر از معمول است؛ با سایر آنزیم‌های کبد و ویتامین D تفسیر می‌شود.",
  },
  {
    keys: ["total bilirubin", "bil t", "t. bil", "bilirubin", "بیلی روبین", "بیلی‌روبین"],
    nameFa: "بیلی‌روبین کل",
    unit: "mg/dL",
    low: 0.2, high: 1.2, decimals: 1, category: "liver",
    meaningHigh: "بالاتر از طبیعی است؛ می‌تواند زردی خفیف یا فشار بر کبد باشد؛ اگر رنگ پوست یا چشم زرد شده به پزشک مراجعه کنید.",
  },
  {
    keys: ["tsh"],
    nameFa: "TSH (هیپوفیز — تیروئید)",
    unit: "mIU/L",
    low: 0.4, high: 4.5, decimals: 1, category: "thyroid",
    meaningHigh: "بالاتر از معمول است و معمولاً یعنی تیروئید کم‌کار است؛ با FT4 تفسیر می‌شود؛ خستگی و اضافه‌وزن می‌تواند همراهش باشد.",
    meaningLow: "پایین‌تر از معمول است و معمولاً یعنی تیروئید پرکار است؛ با FT4 تفسیر می‌شود.",
    adviceHigh: "آزمایش FT4 را با پزشک در میان بگذارید",
    adviceLow: "آزمایش FT4 را با پزشک در میان بگذارید",
  },
  {
    keys: ["ft4", "free t4", "free thyroxine"],
    nameFa: "هورمون تیروئید آزاد (FT4)",
    unit: "ng/dL",
    low: 0.8, high: 1.8, decimals: 1, category: "thyroid",
    meaningHigh: "بالاتر از معمول است؛ همراه TSH پایین یعنی تیروئید پرکار.",
    meaningLow: "پایین‌تر از معمول است؛ همراه TSH بالا یعنی تیروئید کم‌کار.",
  },
  {
    keys: ["ft3", "free t3"],
    nameFa: "هورمون تیروئید آزاد (FT3)",
    unit: "pg/mL",
    low: 2.3, high: 4.2, decimals: 1, category: "thyroid",
    meaningHigh: "بالاتر از معمول است؛ با TSH و FT4 تفسیر می‌شود.",
    meaningLow: "پایین‌تر از معمول است؛ با TSH و FT4 تفسیر می‌شود.",
  },
  {
    keys: ["anti tpo", "anti-tpo", "antitpo", "tpo ab"],
    nameFa: "آنتی‌بادی تیروئید (Anti-TPO)",
    unit: "IU/mL",
    low: 0, high: 35, decimals: 0, category: "thyroid",
    meaningHigh: "بالاتر از معمول است؛ نشان احتمال التهاب خودایمنی تیروئید است؛ پیگیری با پزشک لازم است.",
  },
  {
    keys: ["vitamin d", "vit d", "25-oh", "ویتامین دی", "ویتامین d"],
    nameFa: "ویتامین D",
    unit: "ng/mL",
    low: 30, high: 100, decimals: 0, category: "vitamin",
    meaningHigh: "بالاتر از نیاز بدن است؛ مصرف مکمل را با پزشک در میان بگذارید.",
    meaningLow: "کمتر از حد کافی است؛ کمبود آن بسیار شایع است و با مکمل زیر نظر پزشک جبران می‌شود.",
    adviceLow: "بر اساس نظر پزشک، مکمل ویتامین D و چند دقیقه آفتاب روزانه",
  },
  {
    keys: ["ferritin", "فریتین"],
    nameFa: "فریتین (ذخیرهٔ آهن)",
    unit: "ng/mL",
    low: 20, high: 300, decimals: 0, category: "other",
    meaningHigh: "بالاتر از معمول است؛ در التهاب یا برخی بیماری‌ها بالا می‌رود؛ با پزشک تفسیر شود.",
    meaningLow: "ذخیرهٔ آهن بدن کم است؛ علت شایع کم‌خونی است؛ با پزشک دربارهٔ مکمل آهن صحبت کنید.",
    adviceLow: "مکمل آهن و رژیم غنی از آهن زیر نظر پزشک",
  },
  {
    keys: ["serum iron", "iron"],
    nameFa: "آهن خون",
    unit: "µg/dL",
    low: 60, high: 170, decimals: 0, category: "other",
    meaningHigh: "بالاتر از معمول است؛ با فریتین تفسیر می‌شود.",
    meaningLow: "پایین‌تر از معمول است؛ با فریتین پایین یعنی فقر آهن.",
  },
  {
    keys: ["calcium", "کلسیم"],
    nameFa: "کلسیم خون",
    unit: "mg/dL",
    low: 8.5, high: 10.5, decimals: 1, category: "electrolyte",
    meaningHigh: "بالاتر از معمول است؛ تفسیر با پزشک لازم است.",
    meaningLow: "پایین‌تر از معمول است؛ با ویتامین D و غدهٔ پاراتیروئید مرتبط است؛ با پزشک بررسی شود.",
  },
  {
    keys: ["sodium", "na+", "سدیم"],
    nameFa: "سدیم خون",
    unit: "mmol/L",
    low: 135, high: 145, decimals: 0, category: "electrolyte",
    meaningHigh: "بالاتر از معمول است؛ معمولاً با کم‌آبی بدن؛ آب کافی بنوشید و با پزشک پیگیری کنید.",
    meaningLow: "پایین‌تر از معمول است؛ می‌تواند ضعف و گیجی ایجاد کند؛ با پزشک بررسی شود.",
    criticalLow: 120,
    criticalHigh: 160,
  },
  {
    keys: ["potassium", "k+", "پتاسیم"],
    nameFa: "پتاسیم خون",
    unit: "mmol/L",
    low: 3.5, high: 5.2, decimals: 1, category: "electrolyte",
    meaningHigh: "بالاتر از معمول است؛ در مقادیر خیلی بالا برای قلب خطرناک است؛ با پزشک پیگیری کنید.",
    meaningLow: "پایین‌تر از معمول است؛ می‌تواند ضعف و گرفتگی عضلانی بدهد؛ با پزشک بررسی شود.",
    criticalLow: 2.8,
    criticalHigh: 6.0,
  },
  {
    keys: ["crp", "c-reactive"],
    nameFa: "CRP (پروتئین واکنشی التهاب)",
    unit: "mg/L",
    low: 0, high: 5, decimals: 0, category: "other",
    meaningHigh: "بالاتر از معمول است؛ نشان التهاب یا عفونت فعال در بدن است؛ همراه سایر آزمایش‌ها تفسیر می‌شود.",
  },
  {
    keys: ["psa"],
    nameFa: "PSA (نشان پروستات)",
    unit: "ng/mL",
    low: 0, high: 4, decimals: 1, category: "other",
    meaningHigh: "بالاتر از معمول است؛ برای ارزیابی پروستات با پزشک (اورولوژیست) پیگیری شود.",
    adviceHigh: "پیگیری با پزشک اورولوژیست توصیه می‌شود",
  },
  {
    keys: ["esr"],
    nameFa: "ESR (سرعت رسوب گویچه‌ها)",
    unit: "mm/hr",
    low: 0, high: 20, decimals: 0, category: "other",
    meaningHigh: "بالاتر از معمول است؛ نشان التهاب یا عفونت است؛ همراه CRP و نظر پزشک تفسیر می‌شود.",
  },
  {
    keys: ["albumin", "آلبومین"],
    nameFa: "آلبومین",
    unit: "g/dL",
    low: 3.5, high: 5.2, decimals: 1, category: "liver",
    meaningHigh: "کمی بالاتر از معمول؛ معمولاً با کم‌آبی بدن.",
    meaningLow: "پایین‌تر از معمول است؛ با تغذیه، کبد و کلیه مرتبط است؛ با پزشک بررسی شود.",
  },
];

/* ---------- نام فارسی هر دامنه برای جمع‌بندی ---------- */
const DOMAIN_LABELS: Record<string, string> = {
  sugar: "قند و سوخت‌وساز",
  lipid: "چربی خون",
  liver: "کبد",
  kidney: "کلیه",
  cbc: "سلول‌های خون",
  thyroid: "تیروئید",
  mineral: "ویتامین و املاح",
  inflammation: "التهاب",
  other: "سایر",
};

/* ---------- جمع‌بندی دامنه‌ای — الگوریتم مخصوص همین موتور ---------- */
function domainSummary(items: ParsedItem[]): string {
  const byCat = new Map<string, ParsedItem[]>();
  for (const it of items) {
    const cat = it.def.category ?? "other";
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat)!.push(it);
  }
  const parts: string[] = [];
  for (const [cat, list] of byCat) {
    const abnormal = list.filter((i) => i.status !== "normal");
    const label = DOMAIN_LABELS[cat] ?? cat;
    if (list.length >= 2) {
      parts.push(
        abnormal.length === 0
          ? `${label}: همهٔ ${toFa(list.length)} آیتم طبیعی`
          : `${label}: ${toFa(abnormal.length)} از ${toFa(list.length)} آیتم خارج از محدوده (${abnormal.map((a) => a.def.nameFa).join("، ")})`
      );
    } else if (abnormal.length === 1) {
      parts.push(`${label}: ${abnormal[0].def.nameFa} خارج از محدوده`);
    }
  }
  return parts.join("؛ ");
}

/* ---------- موتور اصلی تفسیر کامل ---------- */
export function analyzeFull(rawText: string, labTypeLabel: string): LocalLabParsed {
  const items = extractNumericItems(rawText, FULL_TESTS);
  if (items.length === 0) return unreadableResult(labTypeLabel);

  const findings: LocalLabFinding[] = items.map(itemToFinding);
  const abnormalItems = items.filter((i) => i.status !== "normal");
  const hasCritical = items.some(
    (i) =>
      (i.def.criticalHigh !== undefined && i.value >= i.def.criticalHigh) ||
      (i.def.criticalLow !== undefined && i.value <= i.def.criticalLow)
  );
  const urgency = urgencyFrom(abnormalItems, hasCritical);

  /* جمع‌بندی با ساختار دامنه‌ای (الگوریتم اختصاصی موتور کامل) */
  const domainLine = domainSummary(items);
  let overall: string;
  if (abnormalItems.length === 0) {
    overall = `برگه با «موتور تفسیر کامل» دکتر۲۴۷ خوانده شد: هر ${toFa(items.length)} آیتم خوانده‌شده در محدودهٔ مرجع طبیعی است. ${domainLine}. الگوی نگران‌کننده‌ای دیده نمی‌شود؛ تفسیر نهایی و تصمیم درمانی همیشه با پزشک است.`;
  } else {
    const sevRank = { severe: 0, moderate: 1, mild: 2 } as const;
    const top = abnormalItems
      .slice()
      .sort((a, b) => sevRank[a.severity] - sevRank[b.severity] || b.ratio - a.ratio)
      .slice(0, 4)
      .map((i) => `${i.def.nameFa} ${i.status === "high" ? "بالاتر از محدوده" : "پایین‌تر از محدوده"} (${fmtNum(i.value)})`);
    overall = `برگه با «موتور تفسیر کامل» دکتر۲۴۷ خوانده شد: از ${toFa(items.length)} آیتم، ${toFa(abnormalItems.length)} مورد خارج از محدودهٔ مرجع است. ${domainLine}.${top.length ? ` مهم‌ترین موارد: ${top.join("؛ ")}.` : ""} این بررسی خودکار جایگزین نظر پزشک نیست.`;
  }

  /* توصیه‌ها: ابتدا توصیهٔ اختصاصی موارد برجسته، بعد توصیه‌های عمومی */
  const advice: string[] = [];
  const sevRank = { severe: 0, moderate: 1, mild: 2 } as const;
  for (const it of abnormalItems
    .slice()
    .sort((a, b) => sevRank[a.severity] - sevRank[b.severity] || b.ratio - a.ratio)
    .slice(0, 4)) {
    const a = it.status === "high" ? it.def.adviceHigh : it.def.adviceLow;
    if (a && !advice.includes(a)) advice.push(a);
  }
  advice.push(...baseAdvice());

  return {
    documentType: "آزمایش کامل خون و شیمی خون",
    readable: true,
    overall,
    findings,
    advice: advice.slice(0, 6),
    urgency,
    urgencyNote: urgencyNoteFor(urgency),
    found: items.length,
    abnormal: abnormalItems.length,
  };
}
