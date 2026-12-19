/* تست مستقیم ۸ موتور تحلیل آزمایش — بدون سرور */
const path = require("path");
process.chdir(path.join(__dirname, ".."));

const SAMPLES = {
  full: `SALAAM LABORATORY
Blood Test Report
Test Result Unit Reference Range
WBC 11.5 10^3/uL 4.0 - 10.0
RBC 5.1 10*6/uL 4.5-5.9
HGB 9.6 g/dL 13.0 - 17.0
HCT 35.0 % 40.0 - 50.0
PLT 380 10^3/uL 150 - 450
FBS 132 mg/dL 70 - 100
BUN 22 mg/dL 15-45
Cr 1.1 mg/dL 0.6-1.3
TG 245 mg/dL 0-150
Chol 215 mg/dL 0-200
ALT 58 U/L 5 - 40
TSH 3.2 mIU/L 0.4-4.5`,
  urine: `URINALYSIS REPORT
Color Yellow
Nitrite Positive
Leukocyte esterase Positive++
Protein Negative
Glucose Negative
Blood Negative
Ketone Negative
WBC/Hpf 25 /HPF 0-5
RBC/Hpf 2 /HPF 0-3
Bacteria Present
Ciprofloxacin S
Nitrofurantoin R`,
  anemia: `CBC Report
HGB 9.2 g/dL 12-16
HCT 31 % 36-46
RBC 5.4 10*6/uL 4.2-5.4
MCV 68 fL 80-100
MCH 22 pg 27-33
MCHC 30 g/dL 32-36
RDW 15.2 % 11.5-14.5
Ferritin 8 ng/mL 30-400
Iron 35 ug/dL 60-170`,
  sperm: `SEMINAL ANALYSIS
Volume 3.2 mL 1.4-6
pH 7.5
Concentration 12 M/ml 16-300
Total count 38 M
Total motility 35 % 42-81
Progressive 22 % 30-70
Morphology 3 % 4-48
Vitality 58 % 54-90
Leukocyte 0.4 M/ml <1`,
  prenatal: `PRENATAL SCREENING - Second Trimester
Free Beta hCG 2.1 MoM
AFP 0.6 MoM
uE3 0.6 MoM
Inhibin A 1.9 MoM
Trisomy 21: High Risk
Trisomy 18: Low Risk`,
  mammography: `MAMMOGRAPHY REPORT
Both breasts examined, MLO and CC views.
There is a small circumscribed mass with cyst appearance in left upper quadrant.
Density: B
Axillary lymph nodes unremarkable.
Impression: Benign findings.
BIRADS: 2`,
  thyroid: `THYROID PROFILE
TSH 8.9 mIU/L 0.4-4.5
FT4 9.1 pmol/L 12-22
FT3 3.3 pmol/L 3.1-6.8
Anti-TPO 120 IU/mL 0-34`,
  ultrasound: `ABDOMINAL ULTRASOUND
Liver: The liver is enlarged with increased parenchymal echogenicity consistent with fatty liver.
Gallbladder: A 8mm stone without acoustic shadow. No wall thickening.
Kidneys: Right kidney contains a 6mm simple cyst. No hydronephrosis. No stone.
Impression: Fatty liver, gallbladder stone, simple renal cyst.`,
};

async function main() {
  const mod = await import("/home/z/my-project/src/lib/lab-engines/index.ts");
  const { analyzeLabText, LAB_ENGINES } = mod;
  let pass = 0, fail = 0;
  for (const [type, text] of Object.entries(SAMPLES)) {
    const label = LAB_ENGINES[type].label;
    const t0 = Date.now();
    const r = analyzeLabText(type, text, label);
    const ms = Date.now() - t0;
    const ok = r.readable && r.findings.length >= 2 && r.overall.length > 30;
    if (ok) pass++; else fail++;
    console.log(`${ok ? "PASS" : "FAIL"} | ${type.padEnd(12)} | ${ms}ms | findings=${r.findings.length} abnormal=${r.abnormal} urgency=${r.urgency}`);
    console.log(`      docType: ${r.documentType}`);
    console.log(`      overall: ${r.overall.slice(0, 150)}...`);
  }
  // edge: garbage text should be unreadable, not crash
  const r2 = analyzeLabText("full", "asdkjhasd asdkj", "x");
  console.log(r2.readable === false ? "PASS" : "FAIL", "| garbage → unreadable");
  console.log(`\nTOTAL: ${pass} pass, ${fail} fail (of 8 engines)`);
  if (fail > 0) process.exit(1);
}
main().catch((e) => { console.error("FAIL:", e); process.exit(1); });
