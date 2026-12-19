/* test-lab-ocr-e2e.mjs — E2E: image → OCR (tesseract.js, same params as lab-ocr.ts) → rule engine */
import { createWorker } from "tesseract.js";
import sharp from "sharp";
import { parseLabFromText } from "../src/lib/lab-parser.ts";

const IMG = "/tmp/lab-test.png";

/* همان پیش‌پردازش lab-ocr.ts */
const pre = await sharp(IMG, { failOn: "none" }).rotate().grayscale().normalise().sharpen({ sigma: 1 }).toBuffer();

const worker = await createWorker(["eng", "fas"], 1, { cachePath: "/tmp/dr247-tessdata", logger: () => {} });
const { data } = await worker.recognize(pre);
const text = (data.text ?? "").trim();
console.log("OCR chars:", text.length);
await worker.terminate();

const parsed = parseLabFromText(text, "آزمایش خون / پروفایل کامل");
console.log("docType:", parsed.documentType, "| readable:", parsed.readable, "| urgency:", parsed.urgency, "| found:", parsed.found, "| abnormal:", parsed.abnormal);

let pass = 0, fail = 0;
const check = (label, cond) => (cond ? (pass++, console.log("PASS", label)) : (fail++, console.log("FAIL", label)));

check("readable (≥2 items)", parsed.readable === true);
check("found ≥ 8", parsed.found >= 8);
check("WBC high", parsed.findings.some((f) => f.name.includes("WBC") && f.status === "high"));
check("HGB low", parsed.findings.some((f) => f.name.includes("HGB") && f.status === "low"));
check("FBS high", parsed.findings.some((f) => f.name.includes("قند خون") && f.status === "high"));
check("Cr restored→normal", parsed.findings.some((f) => f.name.includes("کراتینین") && f.value === "1.1" && f.status === "normal"));
check("TG high", parsed.findings.some((f) => f.name.includes("تری‌گلیسیرید") && f.status === "high"));
check("ALT high", parsed.findings.some((f) => f.name.includes("ALT") && f.status === "high"));
check("TSH normal", parsed.findings.some((f) => f.name.includes("TSH") && f.status === "normal"));
check("advice ≤ 6", parsed.advice.length <= 6 && parsed.advice.length >= 3);
check("overall is Persian & long", parsed.overall.length > 100);

console.log("\nsample finding:", JSON.stringify(parsed.findings.find((f) => f.name.includes("قند خون")), null, 1));
console.log(`\n=== E2E: ${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
