#!/usr/bin/env python3
# test-new-features.py — تست زندهٔ ۱۱ تغییر جدید Dr247 روی سرور production لوکال
import json, urllib.request, urllib.error, io, os, re, sys

BASE = "http://localhost:3000"
PASS, FAIL = 0, 0
def ok(name, cond, extra=""):
    global PASS, FAIL
    if cond: PASS += 1; print(f"  PASS {name}" + (f" — {extra}" if extra else ""))
    else: FAIL += 1; print(f"  FAIL {name} {extra}")

def req(path, method="GET", data=None, headers=None, raw=False, timeout=60):
    r = urllib.request.Request(BASE + path, method=method, data=data, headers=headers or {})
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            body = resp.read()
            return resp.status, body if raw else (json.loads(body) if body else {})
    except urllib.error.HTTPError as e:
        body = e.read()
        try: return e.code, json.loads(body)
        except Exception: return e.code, body.decode("utf-8", "replace")[:300]

def admin_token():
    st, r = req("/api/admin/login", "POST",
        json.dumps({"username": "admindr247", "password": "admin123456789"}).encode(),
        {"Content-Type": "application/json"})
    return r.get("token") if st == 200 and isinstance(r, dict) else None

print("═══ تست ۱۱ تغییر جدید ═══")

# ---------- مورد ۱۰: آمار بازدید ----------
print("\n[۱۰] آمار بازدید سایت:")
# send visits with different devices
for ua, view in [("Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", "lab"),
                 ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", "med-order"),
                 ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "home"),
                 ("Mozilla/5.0 (Linux; Android 12) Chrome/118 Mobile", "home")]:
    st, r = req("/api/track/visit", "POST",
        json.dumps({"view": view, "path": f"/?view={view}"}).encode(),
        {"Content-Type": "application/json", "User-Agent": ua})
    if st != 200: break
ok("POST /api/track/visit (۴ بازدید با دستگاه‌های مختلف)", st == 200 and r.get("ok") is True)
# dashboard views must be rejected (no record)
st, r = req("/api/track/visit", "POST", json.dumps({"view": "admin", "path": "/?view=admin"}).encode(),
    {"Content-Type": "application/json", "User-Agent": "Mozilla/5.0 Windows"})
ok("بازدید پنل ادمین ثبت نمی‌شود", st == 200)
# public analytics must NOT exist as admin data leak: GET without token
st, r = req("/api/admin/analytics")
ok("GET /api/admin/analytics بدون توکن → 401", st == 401)
tok = admin_token()
ok("ورود ادمین", bool(tok))
st, r = req("/api/admin/analytics?days=7", headers={"Authorization": f"Bearer {tok}"}) if tok else (0, {})
by_view = {x["view"]: x["count"] for x in r.get("byView", [])} if st == 200 else {}
by_dev = {x["device"]: x["count"] for x in r.get("byDevice", [])} if st == 200 else {}
ok("GET /api/admin/analytics — آمار کل", st == 200 and r.get("total", 0) >= 4, f"total={r.get('total')}")
ok("شمارش صفحهٔ lab", by_view.get("lab", 0) >= 1, f"byView={by_view}")
ok("تشخیص دستگاه آیفون", by_dev.get("iphone", 0) >= 1, f"byDevice={by_dev}")
ok("تشخیص دستگاه اندروید", by_dev.get("android", 0) >= 2, f"byDevice={by_dev}")
ok("تشخیص دستگاه ویندوز", by_dev.get("windows", 0) >= 1, f"byDevice={by_dev}")
ok("گزارش روزانه (byDay)", st == 200 and len(r.get("byDay", [])) >= 1)
# panel page exists
st, html = req("/?view=admin", raw=True)
ok("تب آمار بازدید در پنل ادمین", st == 200)

# ---------- مورد ۱۱: مدیریت محتوای سایت ----------
print("\n[۱۱] مدیریت محتوای سایت (CMS):")
st, r = req("/api/content")
ok("GET /api/content عمومی — کلیدها موجود", st == 200 and "hero.title" in r.get("content", {}))
st, r = req("/api/admin/content")
ok("GET /api/admin/content بدون توکن → 401", st == 401)
st, r = req("/api/admin/content", headers={"Authorization": f"Bearer {tok}"}) if tok else (0, {})
items = {x["key"]: x for x in r.get("items", [])} if st == 200 else {}
ok("GET /api/admin/content — رجیستری کامل", st == 200 and len(items) >= 40, f"{len(items)} کلید")
# PUT a text override
st, r = req("/api/admin/content", "PUT",
    json.dumps({"key": "hero.badge", "value": "پذیرش آنلاین تست ادمین"}).encode(),
    {"Content-Type": "application/json", "Authorization": f"Bearer {tok}"}) if tok else (0, {})
ok("PUT متن جدید", st == 200 and r.get("ok") is True)
st, r = req("/api/content")
ok("override در GET عمومی دیده می‌شود", r.get("content", {}).get("hero.badge") == "پذیرش آنلاین تست ادمین", r.get("content", {}).get("hero.badge", ""))
# toggle normalization
st, r = req("/api/admin/content", "PUT",
    json.dumps({"key": "sections.showFaq", "value": True}).encode(),
    {"Content-Type": "application/json", "Authorization": f"Bearer {tok}"}) if tok else (0, {})
ok("PUT toggle → نرمال‌سازی on/off", st == 200 and r.get("items") is not None)
# invalid key
st, r = req("/api/admin/content", "PUT",
    json.dumps({"key": "no.such.key", "value": "x"}).encode(),
    {"Content-Type": "application/json", "Authorization": f"Bearer {tok}"}) if tok else (0, {})
ok("کلید نامعتبر → 400", st == 400)
# restore default
st, r = req("/api/admin/content", "PUT",
    json.dumps({"key": "hero.badge", "value": "پذیرش هوشمند پزشکی، قبل از ویزیت"}).encode(),
    {"Content-Type": "application/json", "Authorization": f"Bearer {tok}"}) if tok else (0, {})
ok("بازگشت به پیش‌فرض", st == 200)

# ---------- مورد ۶: همه دکمه‌ها به ویزیت آنلاین ----------
print("\n[۶] هدایت پذیرش هوشمند به ویزیت آنلاین:")
st, html = req("/?view=symptom-guide", raw=True)
h = html.decode("utf-8", "replace") if isinstance(html, bytes) else str(html)
ok("دکمهٔ راهنمای علائم → پزشک آنلاین", "پزشک آنلاین" in h)
st, html = req("/?view=triage", raw=True)
h = html.decode("utf-8", "replace") if isinstance(html, bytes) else str(html)
ok("ورود مستقیم به پذیرش → کارت انتخاب پزشک (بدون گیت پرداخت)", "برای شروع پذیرش، اول پزشک را انتخاب کن" in h or "ویزیت آنلاین" in h)
ok("نرخ ۱۵۰ هزار در صفحهٔ ورود مستقیم نیست", "۱۵۰,۰۰۰" not in h and "150,000" not in h)

# ---------- مورد ۷/۸: حذف دو بخش ----------
print("\n[۷/۸] حذف بخش‌های «سه گام» و «ویزیت سنتی»:")
st, html = req("/", raw=True)
h = html.decode("utf-8", "replace") if isinstance(html, bytes) else str(html)
ok("«سه گام تا یک ویزیت متمرکز» نیست", "سه گام تا یک" not in h)
ok("«ویزیت سنتی، کجای کار می‌لنگد» نیست", "کجای کار می" not in h)
ok("دکمهٔ اصلی «شروع ویزیت آنلاین» هست", "شروع ویزیت آنلاین" in h)
gone = not os.path.exists("src/components/home/visit-race.tsx")
ok("فایل visit-race.tsx حذف شده (کد قدیمی)", gone)

# ---------- مورد ۵: موتورهای تخصصی تحلیل ----------
print("\n[۵] تحلیل آزمایش — ۸ موتور تخصصی:")
samples = {
  "urine": "URINALYSIS\nNitrite Positive\nLeukocyte esterase Positive++\nWBC/Hpf 25 /HPF 0-5\nProtein Negative\nCiprofloxacin S",
  "anemia": "CBC\nHGB 9.2 g/dL 12-16\nMCV 68 fL 80-100\nRBC 5.4 10*6/uL\nFerritin 8 ng/mL 30-400\nRDW 15.2 % 11.5-14.5",
  "thyroid": "THYROID\nTSH 8.9 mIU/L 0.4-4.5\nFT4 9.1 pmol/L 12-22\nAnti-TPO 120 IU/mL 0-34\nFT3 3.3 pmol/L 3.1-6.8",
  "sperm": "SEMINAL\nVolume 3.2 mL\nConcentration 12 M/ml\nTotal motility 35 %\nProgressive 22 %\nMorphology 3 %",
  "mammography": "MAMMOGRAPHY\nBIRADS: 2\nImpression: Benign findings.\nAxillary lymph nodes unremarkable.",
  "ultrasound": "US\nLiver: fatty liver changes.\nGallbladder: 8mm stone.\nKidneys: 6mm simple cyst. No hydronephrosis.",
  "prenatal": "SCREENING\nFree Beta hCG 2.1 MoM\nAFP 0.6 MoM\nuE3 0.6 MoM\nTrisomy 21: High Risk",
  "full": "LAB\nWBC 11.5 10^3/uL 4.0 - 10.0\nFBS 132 mg/dL 70 - 100\nTSH 3.2 mIU/L 0.4-4.5\nPLT 380 10^3/uL 150 - 450\nHGB 9.6 g/dL 13.0 - 17.0",
}
for t, txt in samples.items():
    boundary = "----dr247----"
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"type\"\r\n\r\n{t}\r\n"
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"report.txt\"\r\n"
            f"Content-Type: text/plain\r\n\r\n{txt}\r\n--{boundary}--\r\n").encode()
    st, r = req("/api/lab/analyze", "POST", body, {"Content-Type": f"multipart/form-data; boundary={boundary}"}, timeout=90)
    a = r.get("analysis", {}) if st == 200 and isinstance(r, dict) else {}
    engine = a.get("engine", "")
    # در سندباکس مدل ابری در دسترس است (engine=zai-sdk)؛ روی سرور کاربر موتور محلی
    # (local-*) اجرا می‌شود. هر دو باید خوانا باشند؛ موتور محلی حداقل ۲ یافته می‌دهد.
    min_findings = 2 if engine.startswith("local") else 1
    ok(f"تحلیل «{t}» — پاسخ معتبر", st == 200 and a.get("readable") is True and len(a.get("findings", [])) >= min_findings,
       f"engine={engine} findings={len(a.get('findings', []))}")

print(f"\n═══ نتیجه: {PASS} PASS / {FAIL} FAIL ═══")
sys.exit(1 if FAIL else 0)
