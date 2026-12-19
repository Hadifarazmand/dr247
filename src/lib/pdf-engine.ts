/* ============================================================
   موتور PDF سند رسمی دکتر ۲۴۷ — WeasyPrint (HTML → PDF)
   ============================================================
   چرا این موتور؟
   - شکل‌دهی حروف فارسی و RTL با موتور Pango کاملاً صحیح است
     (پی‌اده‌سازی دستی bidi در pdfkit برای خط‌های مختلط
     «فارسی + عدد + کد لاتین» نادرست رندر می‌کرد).
   - وابستگی: بسته پایتونی WeasyPrint (weasyprint یا python3 -m weasyprint)
     روی سرور:  pip install weasyprint   (یا apt install weasyprint)
   - ورودی: مدل سند (DocModel) یکسان با قبل — لایه‌های فاکتور و
     معرفی‌نامه بدون تغییر کار می‌کنند.
   - QR: بسته qrcode (npm) و جاسازی data-uri در HTML
   ============================================================ */
import path from "path";
import os from "os";
import fs from "fs";
import { execFileSync } from "child_process";
import QRCode from "qrcode";
import { jalaliLabel, dateKeyToJalali, JALALI_MONTHS } from "@/lib/jalali";

/* ---------------- جبران ارقام فارسی (سازگاری با کد قدیمی) ---------------- */

export function compensateDigits(line: string): string {
  return String(line ?? "").replace(/[۰-۹٠-٩٬٫]+/g, (m) =>
    Array.from(m).reverse().join("")
  );
}

/* ---------------- قالب‌بندی متن ---------------- */

export function toFa(input: string | number): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(input).replace(/[0-9]/g, (d) => fa[Number(d)]);
}

/** ۱۲۳۴۵۶۷ → «۱۲٬۳۴۵٬۶۷۸ تومان» */
export function faMoney(n: number): string {
  return `${toFa(n.toLocaleString("en-US").replace(/,/g, "٬"))} تومان`;
}

export function jalaliStamp(d: Date): string {
  try {
    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
    return `${jalaliLabel(key)} — ساعت ${toFa(time)}`;
  } catch {
    return toFa(d.toISOString().slice(0, 16).replace("T", " "));
  }
}

/** تاریخ کوتاه جلالی از ISO: «۲۹ دی ۱۴۰۴» */
export function faShortDate(iso: string): string {
  try {
    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(iso));
    const [jy, jm, jd] = dateKeyToJalali(key);
    return `${toFa(jd)} ${JALALI_MONTHS[jm - 1]} ${toFa(jy)}`;
  } catch {
    return toFa(String(iso).slice(0, 10));
  }
}

/* ---------------- مدل سند ---------------- */

export interface DocKvRow {
  k: string;
  v: string;
  /** مقدار LTR (کد ملی/شماره/کد رهگیری) */
  ltr?: boolean;
  bold?: boolean;
}

export interface DocTable {
  columns: string[];
  /** عرض نسبی ستون‌ها (مجموع دلخواه) */
  widths?: number[];
  rows: string[][];
  /** ستون‌هایی که باید راست‌چین (متن) رندر شوند — بقیه وسط‌چین */
  rightCols?: number[];
  /** ردیف جمع کل (پس از همه ردیف‌ها، با پس‌زمینه) */
  totalsRow?: string[];
}

export interface DocSection {
  title: string;
  accent?: boolean;
  warn?: boolean;
  kv?: DocKvRow[];
  paragraphs?: string[];
  table?: DocTable;
}

export interface DocModel {
  title: string;
  docNumber: string;
  stampFa: string;
  sections: DocSection[];
  footnote?: string;
  signTitle?: string;
  qrUrl?: string;
}

/* ---------------- HTML ---------------- */

/* ---------------- مسیر فونت‌ها — مقاوم به چیدمان استقرار ----------------
   بسته به نحوهٔ اجرای سرور، process.cwd() می‌تواند ریشهٔ پروژه یا پوشهٔ
   .next/standalone باشد؛ مسیرها به‌ترتیب جستجو می‌شوند تا فونت همیشه پیدا شود.
   اگر فونت پیدا نشود، WeasyPrint با فونت پیش‌فرض خراب رندر می‌کند (بهم‌ریختگی
   متن فارسی در PDF) — پس خطای شفاف فارسی می‌دهیم، نه PDF خراب. */

function findExisting(rel: string): string | null {
  const bases = [process.cwd(), path.join(process.cwd(), ".."), path.join(process.cwd(), "..", "..")];
  if (process.env.DR247_BASE_DIR) bases.unshift(process.env.DR247_BASE_DIR);
  for (const base of bases) {
    const p = path.join(base, rel);
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      /* ignore */
    }
  }
  return null;
}

const FONT_DIR = findExisting(path.join("assets", "fonts-ttf")) ?? path.join(process.cwd(), "assets", "fonts-ttf");
const LETTERHEAD_BG = findExisting(path.join("public", "images", "letterhead-dr247.png")) ?? path.join(process.cwd(), "public", "images", "letterhead-dr247.png");

/** فونت‌های لازم PDF — اگر نباشند، متن فارسی خراب رندر می‌شود؛ پس زودتر با پیام شفاف می‌ایستیم */
function ensurePdfFonts(): void {
  const needed = ["Vazirmatn-Regular.ttf", "Vazirmatn-Medium.ttf", "Vazirmatn-Bold.ttf", "Vazirmatn-Black.ttf"];
  const missing = needed.filter((f) => !fs.existsSync(path.join(FONT_DIR, f)));
  if (missing.length > 0) {
    throw new Error(
      `فونت‌های PDF روی سرور پیدا نشد: ${missing.join(", ")} — مسیر جستجو: ${FONT_DIR} — بستهٔ جدید سایت را نصب کنید (پوشهٔ assets/fonts-ttf داخل بستهٔ نهایی موجود است)`
    );
  }
}

function fontUrl(name: string): string {
  const p = path.join(FONT_DIR, name);
  return "file://" + p.split(path.sep).join("/");
}

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function kvCellHtml(cell: DocKvRow): string {
  const value = cell.ltr
    ? `<span class="ltr">${esc(cell.v)}</span>`
    : esc(cell.v);
  const boldV = cell.bold ? " bold" : "";
  return `<div><b>${esc(cell.k)}:</b> <span class="v${boldV}">${value}</span></div>`;
}

function tableHtml(t: DocTable): string {
  const total = (t.widths ?? []).reduce((a, b) => a + b, 0);
  const cols = t.widths && t.widths.length === t.columns.length && total > 0
    ? t.widths.map((w) => `<col style="width:${((w / total) * 100).toFixed(2)}%">`).join("")
    : "";
  const colgroup = cols ? `<colgroup>${cols}</colgroup>` : "";
  const head = `<thead><tr>${t.columns
    .map((c) => `<th>${esc(c)}</th>`)
    .join("")}</tr></thead>`;
  const right = new Set(t.rightCols ?? []);
  const rows = t.rows
    .map(
      (r) =>
        `<tr>${r
          .map((c, i) => `<td${right.has(i) ? ` class="r"` : ""}>${esc(c)}</td>`)
          .join("")}</tr>`
    )
    .join("");
  const totals = t.totalsRow
    ? `<tr class="total">${t.totalsRow
        .map((c, i) => `<td${right.has(i) ? ` class="r"` : ""}>${esc(c)}</td>`)
        .join("")}</tr>`
    : "";
  return `<table>${colgroup}${head}<tbody>${rows}${totals}</tbody></table>`;
}

function sectionHtml(s: DocSection): string {
  const cls = s.warn ? "sec warn" : s.accent ? "sec accent" : "sec";
  const title = `<h2>${esc(s.title)}</h2>`;
  const kv = s.kv?.length
    ? `<div class="kv">${s.kv.map(kvCellHtml).join("")}</div>`
    : "";
  const paras = s.paragraphs?.length
    ? s.paragraphs
        .map((p) => `<p>${esc(p).replace(/\r?\n/g, "<br>")}</p>`)
        .join("")
    : "";
  const table = s.table ? tableHtml(s.table) : "";
  return `<div class="${cls}">${title}${kv}${paras}${table}</div>`;
}

function buildHtml(model: DocModel, qrDataUri: string | null): string {
  const letterhead = `
  <div class="head">
    <div class="brand">
      <div class="logo">+</div>
      <div class="brandtxt"><b>سامانه پزشکی دکتر ۲۴۷</b><small>پذیرش هوشمند • ویزیت آنلاین و حضوری • پرونده الکترونیک سلامت</small></div>
    </div>
    <div class="docnum"><span>شماره سند</span><b>${esc(model.docNumber)}</b><small>${esc(model.stampFa)}</small></div>
  </div>
  <h1>${esc(model.title)}</h1>
  <div class="sub">سند رسمی دیجیتال صادرشده توسط سامانه دکتر ۲۴۷ — قابل استعلام و اعتبارسنجی با بارکد</div>`;

  const body = model.sections.map(sectionHtml).join("\n");

  const signTitle = model.signTitle ?? "امضا و مهر پزشک صادرکننده";
  const qrBox = qrDataUri
    ? `<div class="qr"><img src="${qrDataUri}"><div>استعلام اصالت سند با بارکد</div></div>`
    : `<div></div>`;

  const foot = `
  <div class="foot">
    ${qrBox}
    <div class="spacer"></div>
    <div class="sign">${esc(signTitle)}</div>
  </div>
  ${model.footnote ? `<div class="fnote">${esc(model.footnote)}</div>` : ""}`;

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8">
<style>
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Regular.ttf")}"); font-weight: 400; }
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Medium.ttf")}"); font-weight: 500; }
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Bold.ttf")}"); font-weight: 700; }
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Black.ttf")}"); font-weight: 900; }
  @page {
    size: A4;
    margin: 11mm 9mm 13mm 9mm;
    @bottom-center {
      content: "صفحه " counter(page) " از " counter(pages);
      font-family: "Vazirmatn";
      font-size: 7px;
      color: #94a3b8;
    }
  }
  * { box-sizing: border-box; }
  body { font-family: "Vazirmatn", sans-serif; direction: rtl; color: #0f172a; font-size: 10.5px; margin: 0; }
  .wm {
    position: fixed; top: 45%; left: 20%;
    font-weight: 900; font-size: 58px; color: #0d9488;
    opacity: 0.05; transform: rotate(-18deg);
  }
  .head { display: flex; gap: 8px; }
  .brand { flex: 1; border: 1.4px solid #0d9488; background: #f0fdfa; border-radius: 9px; padding: 9px 12px; display: flex; align-items: center; gap: 10px; }
  .logo { width: 38px; height: 38px; background: #0d9488; border-radius: 8px; color: #fff; font-weight: 900; font-size: 20px; text-align: center; line-height: 38px; }
  .brandtxt { flex: 1; }
  .brandtxt b { color: #0f766e; font-size: 14.5px; display: block; }
  .brandtxt small { color: #475569; font-size: 7.5px; }
  .docnum { width: 118px; border: 1.4px solid #0d9488; border-radius: 9px; text-align: center; padding: 5px 4px; }
  .docnum span { color: #0d9488; font-size: 8px; font-weight: 700; display: block; }
  .docnum b { font-size: 11.5px; }
  .docnum small { color: #475569; font-size: 6.6px; display: block; margin-top: 3px; }
  h1 { color: #0f766e; font-size: 14.5px; text-align: center; margin: 13px 0 4px; }
  .sub { text-align: center; color: #64748b; font-size: 7.6px; margin-bottom: 11px; }
  .sec { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; margin: 7px 0; }
  .sec.accent { border-color: #0d9488; background: #f0fdfa; }
  .sec.warn { border-color: #f59e0b; background: #fffbeb; }
  .sec h2 { color: #0f766e; font-size: 10.2px; margin: 0 0 6px; border-bottom: 1px dashed #99f6e4; padding-bottom: 5px; }
  .sec.warn h2 { color: #b45309; border-bottom-color: #fcd34d; }
  .kv { display: flex; flex-wrap: wrap; }
  .kv > div { width: 50%; padding: 3px 0; font-size: 8.8px; }
  .kv b { color: #334155; }
  .kv .v.bold { font-weight: 700; }
  table { width: 100%; border-collapse: collapse; font-size: 8.8px; }
  th { background: #0d9488; color: #fff; padding: 5px 4px; font-weight: 700; font-size: 8.4px; text-align: center; }
  td { border: 0.6px solid #cbd5e1; padding: 4px 6px; text-align: center; }
  td.r { text-align: right; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  tr.total td { background: #f0fdfa !important; font-weight: 700; color: #0f766e; }
  p { margin: 2px 0; font-size: 9.8px; line-height: 1.65; }
  .foot { margin-top: 16px; display: flex; gap: 12px; }
  .spacer { flex: 1; }
  .qr { width: 96px; text-align: center; font-size: 6.4px; color: #475569; border: 1px dashed #0d9488; background: #f0fdfa; border-radius: 6px; padding: 6px 4px; }
  .qr img { width: 62px; height: 62px; }
  .sign { text-align: center; color: #334155; font-size: 8.6px; padding-top: 26px; border-top: 1px solid #475569; margin-top: 32px; width: 175px; }
  .fnote { color: #64748b; font-size: 7px; text-align: center; margin-top: 9px; }
  .ltr { direction: ltr; }
</style>
</head>
<body>
  <div class="wm">Dr247</div>
  ${letterhead}
  ${body}
  ${foot}
</body>
</html>`;
}

/* ============================================================
   مورد ۱۸ — موتور PDF روی سربرگ رسمی آپلودشده سایت
   صفحه A4 با پس‌زمینه سربرگ «letterhead-dr247.png»؛ متن‌های فاکتور
   داخل ناحیه سفید وسط سربرگ درج می‌شوند (نه روی نوار تزئینی بالا/پایین).
   ============================================================ */

function letterheadUrl(file: boolean): string {
  if (file) return "file://" + LETTERHEAD_BG.split(path.sep).join("/");
  return "/images/letterhead-dr247.png";
}

/**
 * فونت‌ها: حالت PDF (WeasyPrint) از فایل TTF لوکال می‌خواند؛
 * حالت نمایش تحت وب باید از فایل‌های woff2 موجود در public/fonts با مسیر HTTP بخواند
 * تا در مرورگر کاربر درست رندر شود (file:// در مرورگر لود نمی‌شود).
 */
function fontFaceCss(bgFile: boolean): string {
  if (bgFile) {
    return `
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Regular.ttf")}"); font-weight: 400; }
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Medium.ttf")}"); font-weight: 500; }
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Bold.ttf")}"); font-weight: 700; }
  @font-face { font-family: "Vazirmatn"; src: url("${fontUrl("Vazirmatn-Black.ttf")}"); font-weight: 900; }`;
  }
  return `
  @font-face { font-family: "Vazirmatn"; src: url("/fonts/Vazirmatn-Regular.woff2") format("woff2"); font-weight: 400; }
  @font-face { font-family: "Vazirmatn"; src: url("/fonts/Vazirmatn-Medium.woff2") format("woff2"); font-weight: 500; }
  @font-face { font-family: "Vazirmatn"; src: url("/fonts/Vazirmatn-Bold.woff2") format("woff2"); font-weight: 700; }
  @font-face { font-family: "Vazirmatn"; src: url("/fonts/Vazirmatn-Black.woff2") format("woff2"); font-weight: 900; }`;
}

/** HTML فاکتور روی سربرگ رسمی — bgFile=true برای WeasyPrint (file://) و false برای نمایش تحت وب */
function buildLetterheadHtml(model: DocModel, qrDataUri: string | null, bgFile: boolean): string {
  const body = model.sections.map(sectionHtml).join("\n");

  const qrBox = qrDataUri
    ? `<div class="lh-qr"><img src="${qrDataUri}"><div>استعلام اصالت با بارکد</div></div>`
    : "";

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8">
<style>
  ${fontFaceCss(bgFile)}
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Vazirmatn", sans-serif; direction: rtl; color: #134e4a; font-size: 11px;
    background-image: url("${letterheadUrl(bgFile)}");
    background-size: 100% 100%;
    background-repeat: no-repeat;
  }
  /* ناحیه سفید وسط سربرگ — نوارهای تزئینی بالا و پایین دست‌نخورده می‌مانند */
  .lh-content {
    position: relative;
    margin: 0;
    padding: 37mm 20mm 30mm 20mm;
    min-height: 297mm;
  }
  .lh-dochead {
    display: flex; align-items: center; justify-content: space-between;
    border: 1.4px solid #14b8a6; border-radius: 10px;
    background: rgb(240 253 250 / 78%);
    padding: 7px 12px; margin-bottom: 9px;
  }
  .lh-dochead b { color: #0f766e; font-size: 14px; }
  .lh-docnum { text-align: center; font-size: 10px; color: #0f766e; }
  .lh-docnum small { display: block; color: #475569; font-size: 8px; margin-top: 2px; }
  .lh-sec { border: 1px solid rgb(13 148 136 / 55%); border-radius: 8px; padding: 8px 11px; margin: 8px 0; background: rgb(255 255 255 / 72%); }
  .lh-sec.accent { border-color: #0d9488; background: rgb(240 253 250 / 85%); }
  .lh-sec h2 { color: #0f766e; font-size: 11.5px; margin: 0 0 6px; border-bottom: 1px dashed #5eead4; padding-bottom: 5px; }
  .lh-kv { display: flex; flex-wrap: wrap; }
  .lh-kv > div { width: 50%; padding: 3px 0; font-size: 10.5px; }
  .lh-kv b { color: #115e59; }
  .lh-kv .v { color: #0f172a; }
  .lh-kv .v.bold { font-weight: 700; }
  table { width: 100%; border-collapse: collapse; font-size: 10.2px; }
  th { background: #0d9488; color: #fff; padding: 6px 5px; font-weight: 700; font-size: 10px; text-align: center; }
  td { border: 0.6px solid #99f6e4; padding: 5px 6px; text-align: center; color: #134e4a; background: rgb(255 255 255 / 80%); }
  td.r { text-align: right; }
  tr.total td { background: #ccfbf1 !important; font-weight: 800; color: #0f766e; }
  p { margin: 2px 0; font-size: 10.5px; line-height: 1.8; }
  .lh-foot {
    display: flex; align-items: flex-end; gap: 12px; margin-top: 18px;
  }
  .lh-sign { text-align: center; color: #115e59; font-size: 9.5px; padding-top: 22px; border-top: 1px solid #14b8a6; margin-top: 26px; width: 170px; }
  .lh-qr { width: 92px; text-align: center; font-size: 7px; color: #115e59; }
  .lh-qr img { width: 58px; height: 58px; }
  .lh-fnote { color: #475569; font-size: 8px; text-align: center; margin-top: 10px; }
  .ltr { direction: ltr; }
</style>
</head>
<body>
  <div class="lh-content">
    <div class="lh-dochead">
      <b>${esc(model.title)}</b>
      <div class="lh-docnum">شماره سند: <b style="direction:ltr">${esc(model.docNumber)}</b><small>${esc(model.stampFa)}</small></div>
    </div>
    ${body}
    <div class="lh-foot">
      ${qrBox}
      <div style="flex:1"></div>
      <div class="lh-sign">${esc(model.signTitle ?? "مهر و امضای درمانگاه")}</div>
    </div>
    ${model.footnote ? `<div class="lh-fnote">${esc(model.footnote)}</div>` : ""}
  </div>
</body>
</html>`;
}

/** تولید PDF فاکتور روی سربرگ رسمی — خروجی بافر */
export async function renderLetterheadDocModel(model: DocModel): Promise<Buffer> {
  let qrDataUri: string | null = null;
  if (model.qrUrl) {
    try {
      qrDataUri = await QRCode.toDataURL(model.qrUrl, {
        type: "png",
        width: 300,
        margin: 1,
        color: { dark: "#115e59", light: "#ffffff" },
        errorCorrectionLevel: "M",
      });
    } catch {
      qrDataUri = null;
    }
  }

  if (!fs.existsSync(LETTERHEAD_BG)) {
    throw new Error("سربرگ رسمی سایت پیدا نشد (public/images/letterhead-dr247.png)");
  }

  const html = buildLetterheadHtml(model, qrDataUri, true);
  ensurePdfFonts();
  const bin = resolveWeasyprint();
  if (!bin) {
    throw new Error(
      "برای تولید PDF بسته WeasyPrint نصب نشده است — ویندوز: pip install weasyprint — سرور: sudo apt install weasyprint"
    );
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dr247-lh-pdf-"));
  const htmlPath = path.join(dir, "doc.html");
  const pdfPath = path.join(dir, "doc.pdf");
  try {
    fs.writeFileSync(htmlPath, html, "utf8");
    const run = (cmd: string[], args: string[]) =>
      execFileSync(cmd[0], args, { timeout: 60000, stdio: "pipe" });
    let args = [...bin.slice(1), htmlPath, pdfPath];
    try {
      run(bin, args);
    } catch (err) {
      /* تلاش دوم با جستجوی دوباره باینری */
      const msg0 = err instanceof Error ? err.message : String(err);
      weasyBin = undefined;
      const bin2 = resolveWeasyprint();
      if (!bin2) throw new Error("برای تولید PDF بسته WeasyPrint نصب نشده است");
      args = [...bin2.slice(1), htmlPath, pdfPath];
      try {
        run(bin2, args);
      } catch (err2) {
        const msg = err2 instanceof Error ? err2.message : String(err2);
        throw new Error(`خطا در تولید PDF (weasyprint): ${msg.slice(0, 400) || msg0.slice(0, 200)}`);
      }
    }
    if (!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 500) {
      throw new Error("خروجی PDF تولید نشد (فایل خالی است)");
    }
    return fs.readFileSync(pdfPath);
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}

/** HTML نمایش تحت وب فاکتور روی سربرگ — همان طرح PDF با تصویر HTTP */
export function letterheadDocHtml(model: DocModel): string {
  return buildLetterheadHtml(model, null, false);
}

/* ---------------- اجرای WeasyPrint ---------------- */

let weasyBin: string[] | null | undefined;

function resolveWeasyprint(): string[] | null {
  /* فقط موفقیت کش می‌شود؛ اگر قبلاً پیدا نشد دوباره جستجو می‌کنیم
     (مثلاً WeasyPrint بعد از بالا آمدن سرور نصب شده — کشِ null قدیمی
     علت خطای «خطا در تولید فایل PDF معرفی‌نامه» بود) */
  if (weasyBin) return weasyBin;
  const candidates: string[][] = [];
  if (process.env.WEASYPRINT_BIN) candidates.push([process.env.WEASYPRINT_BIN]);
  /* مورد ۷: پوشش همه حالت‌ها — لینوکس/سرور، ویندوز (python/python3/py launcher) */
  candidates.push(
    ["weasyprint"],
    ["weasyprint.exe"],
    ["python3", "-m", "weasyprint"],
    ["python", "-m", "weasyprint"],
    ["py", "-m", "weasyprint"],
    ["py", "-3", "-m", "weasyprint"]
  );
  for (const cmd of candidates) {
    try {
      execFileSync(cmd[0], [...cmd.slice(1), "--version"], { timeout: 20000, stdio: "pipe" });
      weasyBin = cmd;
      return cmd;
    } catch {
      /* ادامه */
    }
  }
  weasyBin = null;
  return null;
}

/**
 * وضعیت موتور PDF برای نمایش در مسیر عیب‌یابی (/api/ai-status)
 * سبک است: اگر کش باشد هیچ فراخوانی سیستم انجام نمی‌دهد
 */
export function weasyprintStatus(): { ok: boolean; bin: string } {
  const bin = resolveWeasyprint();
  return { ok: Boolean(bin), bin: bin ? bin.join(" ") : "" };
}

/** تولید کامل PDF از مدل سند — A4 چاپ‌پذیر، خروجی بافر */
export async function renderDocModel(model: DocModel): Promise<Buffer> {
  let qrDataUri: string | null = null;
  if (model.qrUrl) {
    try {
      qrDataUri = await QRCode.toDataURL(model.qrUrl, {
        type: "png",
        width: 320,
        margin: 1,
        color: { dark: "#0f172a", light: "#ffffff" },
        errorCorrectionLevel: "M",
      });
    } catch {
      qrDataUri = null;
    }
  }

  const html = buildHtml(model, qrDataUri);

  ensurePdfFonts();
  const bin = resolveWeasyprint();
  if (!bin) {
    throw new Error(
      "برای تولید PDF بسته WeasyPrint نصب نشده است — راهنمای نصب: ویندوز، در CMD بزنید: pip install weasyprint (اگر پیام DLL خطا داد، بسته GTK Runtime را هم نصب کنید) — اوبونتو/سرور: sudo apt install weasyprint — اگر در PATH نیست، مسیر کامل را در فایل .env بگذارید: WEASYPRINT_BIN=C:\\...\\weasyprint.exe"
    );
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dr247-pdf-"));
  const htmlPath = path.join(dir, "doc.html");
  const pdfPath = path.join(dir, "doc.pdf");
  try {
    fs.writeFileSync(htmlPath, html, "utf8");
    const run = (cmd: string[], args: string[]) =>
      execFileSync(cmd[0], args, { timeout: 60000, stdio: "pipe" });
    let args = [...bin.slice(1), htmlPath, pdfPath];
    try {
      run(bin, args);
    } catch (err) {
      /* تلاش دوم: شاید باینری قبلی خراب/حذف شده — یک‌بار دیگر از نو جستجو کن */
      const msg0 = err instanceof Error ? err.message : String(err);
      weasyBin = undefined;
      const bin2 = resolveWeasyprint();
      if (!bin2) {
        throw new Error(
          "برای تولید PDF بسته WeasyPrint نصب نشده است — راهنمای نصب: ویندوز، در CMD بزنید: pip install weasyprint (اگر پیام DLL خطا داد، بسته GTK Runtime را هم نصب کنید) — اوبونتو/سرور: sudo apt install weasyprint — اگر در PATH نیست، مسیر کامل را در فایل .env بگذارید: WEASYPRINT_BIN=C:\\...\\weasyprint.exe"
        );
      }
      args = [...bin2.slice(1), htmlPath, pdfPath];
      try {
        run(bin2, args);
      } catch (err2) {
        const msg = err2 instanceof Error ? err2.message : String(err2);
        throw new Error(`خطا در تولید PDF (weasyprint): ${msg.slice(0, 400) || msg0.slice(0, 200)}`);
      }
    }
    if (!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 500) {
      throw new Error("خروجی PDF تولید نشد (فایل خالی است)");
    }
    return fs.readFileSync(pdfPath);
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}
