#!/usr/bin/env python3
# rebuild-final-package.py — بازسازی کامل بستهٔ تحویل با اسم جدید «Final Dr247 File»
# ZIP → پنج PDF (آپدیت/نصب، مشاهده فایل‌ها، مشخصات کامل، پیام‌ها) → QA → کپی به download → verify
import subprocess, sys, os, shutil

ROOT = "/home/z/my-project"
PB = f"{ROOT}/scripts/pdf-build"
SK = f"{ROOT}/skills/pdf/scripts"
DL = f"{ROOT}/download"
ZWNJ = "\u200c"

TARGETS = [
    (f"{PB}/update-fresh-guide.html", f"{PB}/update-fresh-guide.pdf", "راهنمای-آپدیت-و-نصب-Dr247.pdf"),
    (f"{PB}/files-viewing-guide.html", f"{PB}/files-viewing-guide.pdf", f"راهنمای-مشاهده-فایل{ZWNJ}های-سایت-Dr247.pdf"),
    (f"{PB}/spec-complete.html", f"{PB}/spec-complete.pdf", "مشخصات-کامل-پروژه-Dr247.pdf"),
    (f"{PB}/bots-guide.html", f"{PB}/bots-guide.pdf", "راهنمای-پیام-بله-و-تلگرام-و-ایمیل-Dr247.pdf"),
    (f"{PB}/admin-cms-guide.html", f"{PB}/admin-cms-guide.pdf", "راهنمای-تغییرات-پنل-مدیریت-Dr247.pdf"),
    (f"{PB}/github-guide.html", f"{PB}/github-guide.pdf", "آموزش-آپلود-در-گیتهاب-Dr247.pdf"),
    (f"{PB}/pitch-sites.html", f"{PB}/pitch-sites.pdf", "جستجوی-سایت-های-معرفی-محصول-Dr247.pdf"),
]

def run(cmd, tail=None):
    print("»", " ".join(cmd), flush=True)
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    if out:
        print(out[-tail if tail else 1000:])
    if r.returncode != 0:
        print(f"FAILED (exit {r.returncode}): {' '.join(cmd)}")
        sys.exit(1)
    return r

# ۱) ZIP با اسم جدید
run(["bash", "scripts/build-final-zip.sh"], tail=300)

# ۲) چهار PDF
for src, out, _ in TARGETS:
    run(["node", f"{SK}/html2pdf-next.js", src, "--output", out, "--nopaged"])

# ۳) QA هر PDF (poster_validate فقط اطلاعاتی؛ gate اصلی pdf_qa)
#    نکته: pdf_qa از PyMuPDF استفاده می‌کند که روی برخی PDFهای Chromium با
#    SIGSEGV می‌مرد (باگ کتابخانه). در آن حالت، همان دروازهٔ QA با ابزارهای
#    poppler (pdfinfo + pdftotext هر صفحه) اجرا می‌شود — معیارها یکسان است:
#    فایل سالم، تعداد صفحه > ۱ و هیچ صفحهٔ خالی.
import re as _re

def qa_poppler_fallback(out):
    info = subprocess.run(["pdfinfo", out], capture_output=True, text=True, timeout=120)
    m = _re.search(r"Pages:\s+(\d+)", info.stdout)
    pages = int(m.group(1)) if m else 0
    if pages < 2:
        print(f"QA-FALLBACK FAIL: {os.path.basename(out)} — pages={pages}")
        return False
    empties = []
    for i in range(1, pages + 1):
        r = subprocess.run(["pdftotext", "-f", str(i), "-l", str(i), out, "-"], capture_output=True, text=True, timeout=120)
        if len(r.stdout.strip()) < 5:
            empties.append(i)
    if empties:
        print(f"QA-FALLBACK FAIL: {os.path.basename(out)} — empty pages: {empties[:8]}")
        return False
    print(f"QA-FALLBACK OK: {os.path.basename(out)} — {pages} pages, هیچ صفحهٔ خالی نیست (PyMuPDF باگ → poppler)")
    return True

for src, out, _ in TARGETS:
    subprocess.run(["python3", f"{SK}/poster_validate.py", "check-html", src], cwd=ROOT, capture_output=True, text=True)
    r = subprocess.run(["python3", f"{SK}/pdf_qa.py", out, "--no-tables"], cwd=ROOT, capture_output=True, text=True)
    log = (r.stdout + r.stderr).strip()
    if log:
        print(log[-800:])
    if r.returncode == -11 or r.returncode == 139:
        # باگ PyMuPDF — دروازهٔ معادل poppler
        if not qa_poppler_fallback(out):
            sys.exit(1)
    elif r.returncode != 0:
        print(f"FAILED (exit {r.returncode}): pdf_qa {os.path.basename(out)}")
        sys.exit(1)
    else:
        print(f"pdf_qa OK: {os.path.basename(out)}")

# ۴) کپی به download
for _, out, name in TARGETS:
    shutil.copy2(out, os.path.join(DL, name))
    print(f"COPIED → download/{name}")

# ۵) QA نهایی بستهٔ ۸ فایلی
run(["python3", "scripts/verify-deliverables.py"], tail=4000)
print("ALL DONE")
