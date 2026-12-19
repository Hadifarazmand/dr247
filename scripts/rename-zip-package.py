#!/usr/bin/env python3
# rename-zip-package.py — تغییر نام بستهٔ تحویل: «Dr247 final file» → «Final Dr247 File»
# همهٔ منابع مستندات + فایل‌های تحویل HTML + اسکریپت‌های ساخت/QA هماهنگ می‌شوند.
import pathlib, shutil, sys

ROOT = pathlib.Path("/home/z/my-project")
OLD, NEW = "Dr247 final file", "Final Dr247 File"

TARGETS = [
    # منابع PDF
    "scripts/pdf-build/update-fresh-guide.html",
    "scripts/pdf-build/files-viewing-guide.html",
    "scripts/pdf-build/spec-complete.html",
    "scripts/pdf-build/bots-guide.html",
    "scripts/pdf-build/restore-doc-patches.py",
    # منابع HTML تحویلی
    "scripts/secret-doc/secret-doc.html",
    "scripts/public-doc/public-doc.html",
    "scripts/helper-codes/helper-codes.html",
    # فایل‌های تحویلی دانلود (نسخهٔ فونت‌ embed شده با پچ‌های IP)
    "download/معرفی-عمومی-پروژه-Dr247.html",
    "download/کدهای-کمک-کننده-دکتر۲۴۷.html",
    "download/فایل-محرمانه-دکتر۲۴۷.html",
    # اسکریپت‌های ساخت و QA و نصب
    "scripts/build-final-zip.sh",
    "scripts/verify-deliverables.py",
    "deploy/safe-install.sh",
]

total = 0
for rel in TARGETS:
    p = ROOT / rel
    if not p.exists():
        print(f"MISSING: {rel}"); sys.exit(1)
    text = p.read_text(encoding="utf-8")
    n = text.count(OLD)
    if n:
        p.write_text(text.replace(OLD, NEW), encoding="utf-8")
    total += n
    print(f"{rel}: {n} جایگزینی")

# حذف ZIP قدیمی (با اسم قبلی) — ZIP جدید با اسم جدید ساخته می‌شود
old_zip = ROOT / "download/Dr247 final file.zip"
if old_zip.exists():
    old_zip.unlink()
    print("حذف شد: download/Dr247 final file.zip")

print(f"TOTAL: {total} جایگزینی در {len(TARGETS)} فایل")
