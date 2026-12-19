/* test-standalone-lab.mjs — تست E2E واقعی تحلیل آزمایش روی خروجی standalone
   شبیه‌سازی دقیق سناریوی سرور کاربر: POST /api/lab/analyze با force=local
   معیار موفقیت: پاسخ JSON با یافته‌های واقعی + بدون uncaughtException + زمان زیر ۱۵ ثانیه */
const BASE = process.env.BASE ?? "http://127.0.0.1:3210";

const img = await import("node:fs/promises").then((fs) => fs.readFile("/tmp/lab-sheet.png"));
const form = new FormData();
form.append("file", new Blob([img], { type: "image/png" }), "lab-sheet.png");
form.append("type", "full");
form.append("force", "local");

const t0 = Date.now();
const res = await fetch(`${BASE}/api/lab/analyze`, { method: "POST", body: form });
const ms = Date.now() - t0;
console.log("HTTP", res.status, "in", (ms / 1000).toFixed(1), "s");

const j = await res.json();
const a = j.analysis ?? {};
console.log("mode:", a.mode, "| engine:", a.engine, "| readable:", a.readable, "| urgency:", a.urgency);
console.log("findings:", (a.findings ?? []).length);

const names = (a.findings ?? []).map((f) => f.name).join(" | ");
console.log("names:", names.slice(0, 220));

let pass = 0, fail = 0;
const check = (label, cond) => (cond ? (pass++, console.log("PASS", label)) : (fail++, console.log("FAIL", label)));
check("status 200", res.status === 200);
check("no error field", !j.error);
check("mode local", a.mode === "local");
check("readable", a.readable === true);
check("findings >= 8", (a.findings ?? []).length >= 8);
check("WBC high", (a.findings ?? []).some((f) => f.name.includes("WBC") && f.status === "high"));
check("HGB low", (a.findings ?? []).some((f) => f.name.includes("HGB") && f.status === "low"));
check("FBS high", (a.findings ?? []).some((f) => f.name.includes("قند") && f.status === "high"));
check("overall Persian text", (a.overall ?? "").length > 80);
check("time < 15s", ms < 15000);

console.log(`\n=== STANDALONE E2E: ${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
