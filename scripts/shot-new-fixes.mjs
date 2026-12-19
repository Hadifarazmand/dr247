/**
 * shot-new-fixes.mjs — اسکرین‌شات ۳ اصلاح جدید:
 *  ۱) دکمهٔ اسکرول-به-بالا (بعد از کمی اسکرول، بالای دکمهٔ پشتیبانی)
 *  ۲) هاور نرم کارت‌های خدمات (صفحهٔ اصلی + خدمات در منزل)
 *  ۳) صفحهٔ زیبای مستندات
 * Usage: node scripts/shot-new-fixes.mjs
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3100";
const OUT = "/tmp/render";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });

/* ---------- ۱) صفحهٔ اصلی — اسکرول کمی به پایین ---------- */
await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(() => window.scrollTo(0, 600));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/fix1-scroll-top.png` });
console.log("fix1 saved");

/* ---------- ۲) هاور نرم کارت خدمات در صفحهٔ اصلی ---------- */
const card = page.locator("button.quick-shine").first();
await card.hover();
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/fix2-home-card-hover.png` });
console.log("fix2 saved");

/* ---------- ۳) صفحهٔ خدمات در منزل — هاور کارت ---------- */
await page.goto(`${BASE}/?view=home-services`, { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1500);
const svc = page.locator("button.group.relative").filter({ hasText: "نمونه‌گیری" }).first();
await svc.hover();
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/fix3-home-services-hover.png` });
console.log("fix3 saved");

/* ---------- ۴) صفحهٔ مستندات ---------- */
await page.goto(`${BASE}/?view=documents`, { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${OUT}/fix4-documents.png` });
console.log("fix4 saved");

await browser.close();
console.log("done");
