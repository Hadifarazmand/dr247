#!/usr/bin/env python3
# patch-public-d12.py — به‌روزرسانی «معرفی عمومی» با قابلیت‌های دی ۱۴۰۵ (تغییر ۵ کاربر)
import re, pathlib

P = pathlib.Path("/home/z/my-project/download/معرفی-عمومی-پروژه-Dr247.html")
s = P.read_text(encoding="utf-8")

NEW_ITEMS = """
<div class="chiprow" style="margin-top:12px">
  <div class="chip">ترجمهٔ چندزبانهٔ رسمی گوگل در سربرگ — ۶ زبان، بدون کلید و بدون هزینه</div>
  <div class="chip">آمار بازدیدکنندهٔ تفکیک‌شده — هر دستگاه یک سطر؛ چند «نفر» آمده‌اند نه فقط چند بازدید</div>
  <div class="chip">تحلیل آزمایش زیر ۱۰ ثانیه — زنجیرهٔ ابری+محلی هم‌زمان؛ پاسخ همیشه کامل نمایش داده می‌شود</div>
  <div class="chip">پاک‌سازی خودکار دادهٔ قدیمی مرورگر — سایت روی هر مرورگری با دادهٔ تازه بالا می‌آید</div>
  <div class="chip">مرز خطای هر صفحه — خطای یک صفحه هرگز کل سایت را سیاه نمی‌کند</div>
  <div class="chip">بنر تخفیف شناور با متن راهنمای قابل ویرایش از پنل ادمین</div>
  <div class="chip">نصب سرور بدون رفرش تکراری — مراحل یک‌بار و پیام نهایی «مراحل تکمیل شد»</div>
  <div class="chip">بهینه‌سازی سرعت — lazy-load ویجت‌ها و پیش‌لود صفحه‌های پرمراجعه</div>
</div>
"""

anchor = "تازه‌های این نسخه — یک نگاه"
i = s.find(anchor)
if i == -1:
    raise SystemExit("anchor not found")
# insert after the closing of that chip block — find next chapter start
start = s.rfind('<div class="chapter">', 0, i)
# find the end of this chapter: the next '<div class="chapter">' after i
nxt = s.find('<div class="chapter">', i)
if nxt == -1:
    nxt = len(s)
s = s[:nxt] + NEW_ITEMS + s[nxt:]

# bump the version line
s = re.sub(r"نسخهٔ آذر ۱۴۰۵", "نسخهٔ دی ۱۴۰۵", s, count=1)

P.write_text(s, encoding="utf-8")
print("patched public:", len(s))
