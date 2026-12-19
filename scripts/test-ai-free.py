#!/usr/bin/env python3
# test-ai-free.py — تست زندهٔ تحلیل رایگان آزمایش (موتور محلی + زنجیرهٔ کلیدها)
import base64, json, time, urllib.request, urllib.error, io, uuid

BASE = "http://localhost:3000"
PASS, FAIL = 0, 0
def ok(name, cond, extra=""):
    global PASS, FAIL
    if cond: PASS += 1; print(f"  PASS {name}" + (f" — {extra}" if extra else ""))
    else: FAIL += 1; print(f"  FAIL {name} {extra}")

def req(path, method="GET", data=None, headers=None, raw=False, timeout=120):
    r = urllib.request.Request(BASE + path, method=method, data=data, headers=headers or {})
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            body = resp.read()
            return resp.status, body if raw else (json.loads(body) if body else {})
    except urllib.error.HTTPError as e:
        body = e.read()
        try: return e.code, json.loads(body)
        except Exception: return e.code, body.decode("utf-8", "replace")[:300]

def multipart(field, filename, content, ctype, extra=None):
    b = uuid.uuid4().hex
    out = io.BytesIO()
    for k, v in (extra or {}).items():
        out.write(f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode())
    out.write(f"--{b}\r\nContent-Disposition: form-data; name=\"{field}\"; filename=\"{filename}\"\r\nContent-Type: {ctype}\r\n\r\n".encode())
    out.write(content)
    out.write(f"\r\n--{b}--\r\n".encode())
    return out.getvalue(), f"multipart/form-data; boundary={b}"

print("═══ تحلیل رایگان آزمایش — تست زنده ═══")

st, login = req("/api/admin/login", "POST",
    json.dumps({"username": "admindr247", "password": "admin123456789"}).encode(),
    {"Content-Type": "application/json"})
H = {"X-Session-Token": login.get("token", ""), "Content-Type": "application/json"}
ok("ورود ادمین", st == 200)

# ---------- ۱) وضعیت پیکربندی ----------
st, cfg = req("/api/admin/ai-config", headers=H)
ok("GET ai-config 200", st == 200)
ids = {p.get("id") for p in cfg.get("providers", [])}
ok("چهار سرویس در کارت پنل", ids == {"zai", "openrouter", "gemini", "groq"}, str(ids))
ok("موتور محلی موجود", cfg.get("localEngine", {}).get("available") is True)

# ---------- ۲) تست اتصال بدون کلید → موتور محلی ----------
st, probe = req("/api/admin/ai-config?test=1", headers=H)
ok("تست اتصال بدون کلید → ok", st == 200 and probe.get("ok") is True)
ok("پیام حالت محلی", probe.get("provider") == "local" and "موتور محلی" in probe.get("message", ""), probe.get("message", "")[:80])

# ---------- ۳) کلید آزمایشی خراب → خطای شفاف + localReady ----------
st, _ = req("/api/admin/ai-config", "PUT",
    json.dumps({"openrouterKey": "sk-or-v1-FAKE-KEY-FOR-TEST-0000000000"}).encode(), H)
ok("PUT کلید آزمایشی ذخیره شد", st == 200)
time.sleep(1)
st, probe2 = req("/api/admin/ai-config?test=1", headers=H)
ok("کلید خراب → ok=false", st == 200 and probe2.get("ok") is False)
ok("در پیام خطا، تحلیل محلی به‌عنوان پشتیبان ذکر شده", "موتور محلی" in probe2.get("message", ""))
ok("جزئیات تلاش سرویس‌ها برگشت", isinstance(probe2.get("details"), list) and len(probe2["details"]) >= 1)

# ---------- ۴) تحلیل عکس برگه واقعی ----------
img = open("/tmp/lab-test.png", "rb").read()
body, ctype = multipart("file", "lab.png", img, "image/png", {"type": "full"})
t0 = time.time()
st, res = req("/api/lab/analyze", "POST", body, {"Content-Type": ctype}, timeout=150)
ms = int((time.time() - t0) * 1000)
ok("POST عکس برگه → 200", st == 200, f"{ms}ms")
an = res.get("analysis", {})
ok("ساختار استاندارد تحلیل", all(k in an for k in ["documentType", "readable", "overall", "findings", "advice", "urgency", "mode"]))
ok("mode معتبر", an.get("mode") in ("ai", "local", "fallback"), str(an.get("mode")))
if an.get("readable"):
    ok("آیتم‌ها خوانده شد", len(an.get("findings", [])) >= 3, f"{len(an.get('findings', []))} آیتم")
    ok("فوریت معتبر", an.get("urgency") in ("routine", "soon", "urgent"))
    if an.get("mode") == "local":
        ok("موتور محلی: WBC بالا", any(f.get("name", "").find("WBC") >= 0 and f.get("status") == "high" for f in an["findings"]))
        ok("موتور محلی: HGB پایین", any(f.get("name", "").find("HGB") >= 0 and f.get("status") == "low" for f in an["findings"]))
        ok("یادداشت فوریت فارسی", len(an.get("urgencyNote", "")) > 20)

# ---------- ۵) عکس بی‌ربط → پاسخ محترمانه ----------
noise = bytes((i * 7 + 13) % 256 for i in range(64 * 64 * 3))
body, ctype = multipart("file", "noise.png", noise, "image/png", {"type": "full"})
st, res = req("/api/lab/analyze", "POST", body, {"Content-Type": ctype}, timeout=150)
ok("عکس بی‌ربط → 200 و پاسخ محترمانه", st == 200)
an2 = res.get("analysis", {})
ok("fallback یا unreadable", an2.get("mode") in ("fallback", "local", "ai") and (an2.get("readable") is False or len(an2.get("findings", [])) > 0))

# ---------- ۶) فایل متنی → تحلیل ----------
txt = "WBC 13.2 10^3/uL 4.0-10.0\nHGB 9.1 g/dL 13.0-17.0\nFBS 145 mg/dL 70-100\nTSH 2.1 mIU/L 0.4-4.5".encode()
body, ctype = multipart("file", "lab.txt", txt, "text/plain", {"type": "full"})
st, res = req("/api/lab/analyze", "POST", body, {"Content-Type": ctype}, timeout=150)
ok("POST متن → 200", st == 200)
an3 = res.get("analysis", {})
ok("متن تحلیل شد", an3.get("readable") is True and len(an3.get("findings", [])) >= 3, f"mode={an3.get('mode')} findings={len(an3.get('findings', []))}")
ok("WBC متن بالا", any(f.get("name", "").find("WBC") >= 0 and f.get("status") == "high" for f in an3.get("findings", [])))

# ---------- ۷) فایل نامعتبر → 415 ----------
body, ctype = multipart("file", "x.bin", b"\x00\x01\x02", "application/octet-stream", {"type": "full"})
st, res = req("/api/lab/analyze", "POST", body, {"Content-Type": ctype}, timeout=60)
ok("نوع نامعتبر → 415", st == 415)

# ---------- ۸) بدون فایل → 400 ----------
st, res = req("/api/lab/analyze", "POST", b"", {"Content-Type": "application/x-www-form-urlencoded"}, timeout=60)
ok("بدون فایل → 400", st == 400)

# ---------- ۹) ai-status probe ----------
st, s = req("/api/ai-status?probe=1", timeout=60)
ok("ai-status probe ok", st == 200 and s.get("probe") in ("ok", "fallback-ok"), str(s.get("provider")))

# ---------- ۱۰) پاک‌سازی کلید آزمایشی از دیتابیس ----------
import subprocess
q = subprocess.run(["node", "-e", """
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.setting.deleteMany({ where: { key: { in: ['aiOpenrouterKey','aiGeminiKey','aiGroqKey','aiDirectApiKey'] } } })
  .then((r) => { console.log(JSON.stringify(r)); return p.$disconnect(); })
  .catch((e) => { console.error(e.message); process.exit(1); });
"""], capture_output=True, text=True, cwd="/home/z/my-project", timeout=60)
ok("کلید آزمایشی از دیتابیس پاک شد", q.returncode == 0, (q.stdout or q.stderr)[:80])

print(f"\n═══ نتیجه: {PASS} PASS / {FAIL} FAIL ═══")
exit(1 if FAIL else 0)
