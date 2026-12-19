/* tess-poc.mjs — PoC: tesseract.js 7 OCR on a generated lab-report image */
import { createWorker } from "tesseract.js";
import fs from "node:fs";

const img = process.argv[2] || "/tmp/lab-test.png";
const t0 = Date.now();
const worker = await createWorker(["eng", "fas"], 1, {
  cachePath: "/tmp/dr247-tess-cache",
  logger: () => {},
});
console.log("worker ready in", Date.now() - t0, "ms");
const t1 = Date.now();
const { data } = await worker.recognize(img);
console.log("OCR done in", Date.now() - t1, "ms");
console.log("---- TEXT ----");
console.log(data.text);
console.log("---- END ----");
await worker.terminate();
