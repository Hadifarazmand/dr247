#!/usr/bin/env python3
# test-4-features.py — تست زندهٔ ۴ تغییر جدید Dr247 روی سرور production لوکال
import json, subprocess, sys, urllib.request, urllib.error, io, os

BASE = "http://localhost:3000"
PASS, FAIL = 0, 0
def ok(name, cond, extra=""):
    global PASS, FAIL
    if cond: PASS += 1; print(f"  PASS {name}" + (f" — {extra}" if extra else ""))
    else: FAIL += 1; print(f"  FAIL {name} {extra}")

def req(path, method="GET", data=None, headers=None, raw=False, timeout=40):
    r = urllib.request.Request(BASE + path, method=method,
        data=data, headers=headers or {})
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            body = resp.read()
            return resp.status, body if raw else (json.loads(body) if body else {})
    except urllib.error.HTTPError as e:
        body = e.read()
        try: return e.code, json.loads(body)
        except Exception: return e.code, body.decode("utf-8", "replace")[:200]

print("═══ تست ۴ تغییر جدید ═══")

# ---------- تغییر ۱: کلید خدمات سایت ----------
print("\n[۱] کلید فعال/غیرفعال خدمات سایت:")
st, login = req("/api/admin/login", "POST",
    json.dumps({"username": "admindr247", "password": "admin123456789"}).encode(),
    {"Content-Type": "application/json"})
ok("ورود ادمین", st == 200 and len(login.get("token", "")) > 30)
H = {"X-Session-Token": login.get("token", ""), "Content-Type": "application/json"}

st, adm = req("/api/admin/services", headers=H)
cats = adm.get("catalog", [])
ok("GET /api/admin/services — کاتالوگ ۱۴ خدمت", st == 200 and len(cats) == 14, f"{len(cats)} خدمت")
groups = {c.get("group") for c in cats}
ok("گروه‌بندی پنل", {"بالینی", "دارو و پرستاری", "محتوای سلامت"} <= groups, str(groups))

# toggle آزمایشی: lab خاموش → عمومی false → روشن → true
st, p1 = req("/api/admin/services", "PATCH",
    json.dumps({"key": "lab", "enabled": False}).encode(), H)
ok("PATCH خاموش‌کردن «تحلیل آزمایش»", st == 200 and p1.get("ok"))
st, pub = req("/api/services")
ok("GET /api/services — lab=false برای عمومی", st == 200 and pub.get("services", {}).get("lab") is False)
st, p2 = req("/api/admin/services", "PATCH",
    json.dumps({"key": "lab", "enabled": True}).encode(), H)
st, pub2 = req("/api/services")
ok("PATCH روشن‌کردن دوباره", pub2.get("services", {}).get("lab") is True)

st, p3 = req("/api/admin/services", "PATCH",
    json.dumps({"key": "کلید-ناموجود", "enabled": False}).encode(), H)
ok("PATCH کلید ناموجود → 400", st == 400)

# بدون توکن → 401
st, _ = req("/api/admin/services", "PATCH",
    json.dumps({"key": "lab", "enabled": False}).encode(),
    {"Content-Type": "application/json"})
ok("PATCH بدون توکن ادمین → 401", st == 401)

# ---------- تغییر ۳: ویزیت آنلاین فقط پزشکان ویزیت آنلاین ----------
print("\n[۳] ویزیت آنلاین — فقط پزشکان ویزیت آنلاین:")
st, on = req("/api/doctors/online")
docs = on.get("doctors", [])
ok("GET /api/doctors/online 200", st == 200)
ok("پزشک آنلاین فیلدهای لازم را دارد",
   all(("name" in d and "specialty" in d and "hasPhoto" in d) for d in docs), f"{len(docs)} پزشک آنلاین")

# مقایسه با دیتابیس: هیچ پزشک isInPerson=true در لیست آنلاین نیست (پرس‌وجو با Prisma)
q = subprocess.run(["node", "-e", """
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.doctor.findMany({ select: { id: true, isInPerson: true, isOnline: true } })
  .then((rows) => { console.log(JSON.stringify(rows)); return p.$disconnect(); })
  .catch((e) => { console.error(e.message); process.exit(1); });
"""], capture_output=True, text=True, cwd="/home/z/my-project", timeout=60)
rows = json.loads(q.stdout or "[]")
online_ids = {d["id"] for d in docs}
bad = [r for r in rows if r["id"] in online_ids and r["isInPerson"]]
ok("هیچ پزشک شیفت حضوری در فهرست آنلاین نیست", not bad, str(bad)[:120])
inperson_count = sum(1 for r in rows if r["isInPerson"])
print(f"  info: {len(rows)} پزشک کل | {inperson_count} حضوری | {len(docs)} آنلاین")

# ---------- تغییر ۲: تحلیل آزمایش با هوش مصنوعی / موتور محلی ----------
print("\n[۲] تحلیل آزمایش — زنجیرهٔ AI + موتور محلی رایگان:")
# عکس آزمایشی واقعی: برگهٔ آزمایش با اعداد خوانا (تولید با PIL)
import subprocess as sp
sp.run(["python3", "/home/z/my-project/scripts/make-test-lab-image.py"], check=True, capture_output=True)
img = open("/tmp/lab-test.png", "rb").read()
boundary = "----Dr247TestBoundary"
parts = []
parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="type"\r\n\r\nfull\r\n'.encode())
parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="test-lab.png"\r\nContent-Type: image/png\r\n\r\n'.encode() + img + b"\r\n")
parts.append(f"--{boundary}--\r\n".encode())
body = b"".join(parts)
st, res = req("/api/lab/analyze", "POST", body,
    {"Content-Type": f"multipart/form-data; boundary={boundary}"}, timeout=150)
a = res.get("analysis", {}) if isinstance(res, dict) else {}
ok("POST /api/lab/analyze — پاسخ JSON تحلیل", st == 200 and bool(a),
   f"mode={a.get('mode')} readable={a.get('readable')}")
ok("ساختار کامل تحلیل (documentType/overall/urgency)",
   all(k in a for k in ("documentType", "overall", "findings", "advice", "urgency", "urgencyNote")))
ok("برگهٔ واقعی خوانده شد (ai یا local)", a.get("readable") is True and len(a.get("findings", [])) >= 3,
   f"{len(a.get('findings', []))} آیتم")

# عکس خالی (بدون متن) → پاسخ محترمانه fallback — هرگز خطای سرور نمی‌دهد
import base64
blank_b64 = ("iVBORw0KGgoAAAANSUhEUgAAAKAAAACgCAIAAADLGK0jAAAAKUlEQVR4nO3BAQ0AAADCoPdMbQ8H"
             "FAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOBbFvgAAIHbKFcAAAAASUVORK5CYII=")
img_blank = base64.b64decode(blank_b64)
parts = []
parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="type"\r\n\r\nfull\r\n'.encode())
parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="blank.png"\r\nContent-Type: image/png\r\n\r\n'.encode() + img_blank + b"\r\n")
parts.append(f"--{boundary}--\r\n".encode())
st, res4 = req("/api/lab/analyze", "POST", b"".join(parts),
    {"Content-Type": f"multipart/form-data; boundary={boundary}"}, timeout=150)
a4 = res4.get("analysis", {}) if isinstance(res4, dict) else {}
ok("عکس خالی → پاسخ محترمانه (fallback)", st == 200 and a4.get("mode") == "fallback" and a4.get("readable") is False,
   str(a4.get("mode")))

# فایل نامعتبر → 415
st, res2 = req("/api/lab/analyze", "POST",
    f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="x.exe"\r\nContent-Type: application/octet-stream\r\n\r\nMZ\r\n--{boundary}--\r\n'.encode(),
    {"Content-Type": f"multipart/form-data; boundary={boundary}"})
ok("فایل نامعتبر → 415", st == 415, str(st))

# فایل خالی → 400
st, res3 = req("/api/lab/analyze", "POST",
    f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="e.png"\r\nContent-Type: image/png\r\n\r\n\r\n--{boundary}--\r\n'.encode(),
    {"Content-Type": f"multipart/form-data; boundary={boundary}"})
ok("فایل خالی → 400", st == 400, str(st))

# ---------- تغییر ۴: حذف متن اسکرول افقی ----------
print("\n[۴] حذف متن «اسکرول افقی برای دیدن پزشکان»:")
# جستجو در کل باندل JS تولیدشده — متن UI نباید باشد
grep = subprocess.run(["grep", "-rl", "اسکرول افقی برای دیدن", "/home/z/my-project/.next/static"],
    capture_output=True, text=True)
ok("متن در باندل production نیست", grep.stdout.strip() == "", grep.stdout.strip()[:120])
# در ویو منبع هم فقط کامنت مجاز است (نه متن JSX)
grep2 = subprocess.run(["grep", "-n", 'اسکرول افقی برای دیدن',
    "/home/z/my-project/src/components/views/online-visit-view.tsx"],
    capture_output=True, text=True)
lines = [l for l in grep2.stdout.strip().splitlines() if l and "//" not in l and "/*" not in l]
ok("در سورس فقط کامنت — بدون متن UI", not lines, str(lines)[:120])

print(f"\n═══ نتیجه: {PASS} PASS / {FAIL} FAIL ═══")
sys.exit(1 if FAIL else 0)
