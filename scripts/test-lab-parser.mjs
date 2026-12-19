/* test-lab-parser.mjs — unit test: rule engine on real OCR output + edge cases */
import { parseLabFromText } from "../src/lib/lab-parser.ts";

const ocrText = `SALAAM LABORATORY
Blood Test Report

Patient: Ali Ahmadi Age/Sex: 42/M
Test Result Unit Reference Range
WBC 11.5 107 3/uL 4.0 - 0
RBC 5.1 1076/uL 45-59
HGB 9.6 g/dL 13.0-17.0
HCT 35.0 % 40.0 - 50.0
PLT 380 107 3/uL 150 - 450
FBS 132 mg/dL 70-100
BUN 22 mg/dL 15-45
Cr 11 mg/dL 06-13
TG 245 mg/dL 0-150
Chol 215 mg/dL 0-200
ALT 58 U/L 5-40
TSH 3.2 miU/L 0.4 - 5
Ref Dr M Karimi - lab D247`;

const r = parseLabFromText(ocrText);
const byName = (frag) => r.findings.filter((f) => f.name.includes(frag));

let pass = 0, fail = 0;
const check = (label, cond) => {
  if (cond) { pass++; console.log("PASS", label); } else { fail++; console.log("FAIL", label); }
};

console.log("documentType:", r.documentType, "| readable:", r.readable, "| urgency:", r.urgency, "| found:", r.found);
check("readable=true", r.readable === true);
check("doc type = CBC+shimi", r.documentType.includes("کامل خون"));
check("WBC found & high", byName("WBC").length === 1 && byName("WBC")[0].status === "high");
check("WBC value 11.5", byName("WBC")[0]?.value === "11.5");
check("HGB low 9.6", byName("هموگلوبین (HGB)").length === 1 && byName("هموگلوبین (HGB)")[0].status === "low" && byName("هموگلوبین (HGB)")[0].value === "9.6");
check("FBS high 132", byName("قند خون").length === 1 && byName("قند خون")[0].status === "high");
check("Cr decimal restored 1.1 normal", byName("کراتینین").length === 1 && byName("کراتینین")[0].value === "1.1" && byName("کراتینین")[0].status === "normal");
check("TG high 245", byName("تری‌گلیسیرید").length === 1 && byName("تری‌گلیسیرید")[0].status === "high");
check("Chol high 215", byName("کلسترول کل").length === 1 && byName("کلسترول کل")[0].status === "high");
check("ALT high 58", byName("ALT").length === 1 && byName("ALT")[0].status === "high");
check("TSH normal", byName("TSH").length === 1 && byName("TSH")[0].status === "normal");
check("RBC normal 5.1", byName("RBC").length === 1 && byName("RBC")[0].status === "normal");
check("HCT low 35", byName("هماتوکریت").length === 1 && byName("هماتوکریت")[0].status === "low");
check("PLT normal 380", byName("پلاکت").length === 1 && byName("پلاکت")[0].status === "normal");
check("no HbA1c false positive", byName("قندی").length === 0);
check("abnormal >= 5", r.abnormal >= 5);
check("urgency soon (multiple abnormals)", r.urgency === "soon");
check("advice includes FBS", r.advice.some((a) => a.includes("شیرینی")));
check("overall mentions count", r.overall.includes("موتور تحلیل محلی"));

/* ---- edge cases ---- */
const r2 = parseLabFromText("Glycated hemoglobin (A1c) 6.2 % 4.0 - 5.6\nHGB 13.5 g/dL");
check("A1c not HGB", r2.findings.some((f) => f.name.includes("قندی")) && r2.findings.find((f) => f.name.includes("(HGB)"))?.value === "13.5");
check("A1c high", r2.findings.find((f) => f.name.includes("قندی"))?.status === "high");
check("A1c line HGB normal not poisoned", r2.findings.find((f) => f.name.includes("(HGB)"))?.status === "normal");

const r3 = parseLabFromText("Albumin (Ur) : Trace\nProteinuria: Negative\nKetones ++");
check("urine trace", r3.findings.some((f) => f.name.includes("پروتئین ادرار") && f.value.includes("ردی")));
check("urine protein captured once", r3.findings.filter((f) => f.name.includes("پروتئین ادرار")).length === 1);
check("ketone high", r3.findings.some((f) => f.name.includes("کتون") && f.status === "high"));

const r4 = parseLabFromText("K+ 6.4 mmol/L 3.5-5.2\nWBC 7.2 4.0-10.0");
check("K critical → urgent", r4.urgency === "urgent" && r4.findings.some((f) => f.name.includes("پتاسیم") && f.status === "high"));
check("CRP alias does not catch Cr", parseLabFromText("CRP 3.5 mg/L\nESR 12 mm/hr").findings.every((f) => !f.name.includes("کراتینین")));

const r5 = parseLabFromText("FBS 89 mg/dL 70 - 100\nWBC 7.2 4.0 - 10.0");
check("all normal → routine", r5.urgency === "routine" && r5.abnormal === 0);

const r6 = parseLabFromText("SALAAM LABORATORY\nno test data here at all");
check("garbage → unreadable", r6.readable === false && r6.findings.length === 0);

const r7 = parseLabFromText("قند خون ۱۳۲\nگویچه‌های سفید ۱۱٫۵\nهموگلوبین ۹٫۶");
check("persian digits parsed", r7.findings.some((f) => f.name.includes("قند خون") && f.value === "132") && r7.findings.some((f) => f.name.includes("WBC") && f.value === "11.5") && r7.findings.some((f) => f.name.includes("HGB") && f.value === "9.6"));

const r8 = parseLabFromText("Vitamin D 18 ng/mL\nHGB 13.5 g/dL");
check("vitamin d low", r8.findings.some((f) => f.name.includes("ویتامین D") && f.status === "low"));

console.log(`\n=== ${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
