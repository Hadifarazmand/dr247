/* make-lab-sheet.mjs — برگهٔ آزمایش چاپیِ تمیز برای تست E2E موتور تحلیل */
import sharp from "sharp";

const rows = [
  ["TEST", "RESULT", "REF RANGE", "UNIT"],
  ["WBC", "12.5", "4 - 10", "10^3/uL"],
  ["RBC", "5.1", "4 - 6", "10^6/uL"],
  ["HGB", "9.6", "12 - 17", "g/dL"],
  ["HCT", "33.0", "36 - 50", "%"],
  ["PLT", "320", "150 - 450", "10^3/uL"],
  ["FBS", "132", "70 - 100", "mg/dL"],
  ["BUN", "18", "7 - 20", "mg/dL"],
  ["Cr", "1.1", "0.7 - 1.3", "mg/dL"],
  ["TG", "260", "0 - 150", "mg/dL"],
  ["ALT", "68", "0 - 40", "U/L"],
  ["TSH", "2.4", "0.4 - 4.0", "mIU/L"],
];

const x0 = 90, x1 = 420, x2 = 640, x3 = 960;
const top = 110, dy = 58;
let body = "";
rows.forEach((r, i) => {
  const y = top + i * dy;
  const w = i === 0 ? "bold" : "normal";
  body += `<text x="${x0}" y="${y}" font-weight="${w}">${r[0]}</text>`;
  body += `<text x="${x1}" y="${y}" font-weight="${w}">${r[1]}</text>`;
  body += `<text x="${x2}" y="${y}" font-weight="${w}">${r[2]}</text>`;
  body += `<text x="${x3}" y="${y}" font-weight="${w}">${r[3]}</text>`;
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1180" height="${top + rows.length * dy + 80}">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <text x="590" y="56" font-size="34" font-weight="bold" text-anchor="middle">CLINICAL LABORATORY REPORT</text>
  <text x="590" y="90" font-size="20" text-anchor="middle" fill="#333333">Patient: Test Patient    Date: 2026-12-19</text>
  <line x1="${x0 - 20}" y1="${top - 34}" x2="${x3 + 120}" y2="${top - 34}" stroke="#111111" stroke-width="3"/>
  ${body}
  <line x1="${x0 - 20}" y1="${top + rows.length * dy}" x2="${x3 + 120}" y2="${top + rows.length * dy}" stroke="#111111" stroke-width="3"/>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile("/tmp/lab-sheet.png");
console.log("saved /tmp/lab-sheet.png");
