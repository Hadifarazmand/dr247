/* تست OCR محلی با دادهٔ زبان باندل‌شده در مخزن — بدون دانلود از اینترنت */
const path = require("path");
const fs = require("fs");

async function main() {
  const { createWorker } = require("tesseract.js");
  const langPath = path.join(__dirname, "..", "public", "tessdata");
  console.log("langPath:", langPath, "exists:", fs.existsSync(path.join(langPath, "eng.traineddata")));
  const t0 = Date.now();
  const worker = await createWorker(["eng", "fas"], 1, {
    langPath,
    gzip: false,
    cachePath: "/tmp/dr247-tessdata-test",
    logger: () => {},
  });
  const t1 = Date.now();
  const img = await require("sharp")(process.argv[2] || "/tmp/lab-test.png", { failOn: "none" })
    .rotate().grayscale().normalise().sharpen({ sigma: 1 }).toBuffer();
  const { data } = await worker.recognize(img);
  const t2 = Date.now();
  console.log("worker init ms:", t1 - t0, "| recognize ms:", t2 - t1);
  console.log("--- text head ---");
  console.log((data.text || "").slice(0, 600));
  await worker.terminate();
}
main().catch((e) => { console.error("FAIL:", e.message); process.exit(1); });
