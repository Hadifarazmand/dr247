#!/usr/bin/env python3
# patch-files-guide-d8.py — تغییر ۸ کاربر: فصل «فایل‌های جدید دی ۱۴۰۵ + راهنمای ویرایش کد»
import pathlib

P = pathlib.Path("/home/z/my-project/scripts/pdf-build/files-viewing-guide.html")
s = P.read_text(encoding="utf-8")

NEW_CH = """
<div class="chapter-header">
  <span class="kicker">فصل جدید — تغییرهای دی ۱۴۰۵</span>
  <h2>فایل‌های جدید این نسخه + کجا و چطور کد را ویرایش کنی</h2>
  <div class="divider"></div>
</div>

<div class="card"><h3>فایل‌های تازهٔ این بسته</h3>
<table>
  <tr><th>فایل</th><th>چیست و برای چیست؟</th></tr>
  <tr><td class="cmd">src/components/translate-suggest.tsx</td><td>دکمهٔ «ترجمه» سربرگ — ویجت رسمی گوگل با ۶ زبان (تغییر ۱). زبان‌ها در آرایهٔ LANGS همین فایل.</td></tr>
  <tr><td class="cmd">src/lib/storage-reset.ts</td><td>پاک‌سازی خودکار دادهٔ قدیمی مرورگر (تغییر ۹). نسخه‌بندی با ثابت STORAGE_VER.</td></tr>
  <tr><td class="cmd">src/components/view-error-boundary.tsx</td><td>مرز خطای هر صفحه — خطای یک صفحه کل سایت را سیاه نمی‌کند (تغییر ۹).</td></tr>
  <tr><td class="cmd">src/app/api/admin/analytics/route.ts (بخش visitors)</td><td>محاسبهٔ «بازدیدکننده‌های تفکیک‌شده» — هر دستگاه یک سطر (تغییر ۲).</td></tr>
  <tr><td class="cmd">deploy/safe-install.sh</td><td>نصب بدون رفرش تکراری + حالت status (تغییر ۸).</td></tr>
  <tr><td class="cmd">public/sw.js</td><td>کش سرویس‌ورکر به نسخهٔ v3 رفت (تغییر ۹).</td></tr>
</table>
</div>

<div class="card"><h3>تغییرهای مهم در فایل‌های موجود</h3>
<table>
  <tr><th>فایل</th><th>چه چیزی عوض شد؟</th></tr>
  <tr><td class="cmd">src/components/site-header.tsx</td><td>LanguageSwitcher حذف و TranslateMenu جایگزین شد؛ متن منوها تک‌زبانه فارسی.</td></tr>
  <tr><td class="cmd">src/components/discount-banner.tsx</td><td>متن راهنما از کلید discount.codeMessage خوانده می‌شود + طراحی شناور.</td></tr>
  <tr><td class="cmd">src/components/views/admin-view.tsx</td><td>کادر «پیام راهنمای کد تخفیف» در تب تخفیف‌ها + ذخیره در پنل محتوا.</td></tr>
  <tr><td class="cmd">src/components/admin/analytics-panel.tsx</td><td>کارت «بازدیدکننده‌های تفکیک‌شده — هر دستگاه یک سطر».</td></tr>
  <tr><td class="cmd">src/lib/lab-ocr.ts</td><td>بودجهٔ OCR از ۱۱۰ ثانیه به ۸٫۵ ثانیه؛ دو گذر سریع به‌جای چهار گذر.</td></tr>
  <tr><td class="cmd">src/app/api/lab/analyze/route.ts</td><td>اجرا هم‌زمان ابر+محل با سقف ۹ ثانیه‌ای ابر (CLOUD_MAX_WAIT_MS).</td></tr>
  <tr><td class="cmd">src/components/views/home-view.tsx</td><td>نوار اعتمادساز زیر دکمه‌ها + بازنویسی توضیح کارت‌ها + حذف زبان انگلیسی.</td></tr>
  <tr><td class="cmd">src/lib/ai.ts</td><td>پروب SDK داخلی از ۸ به ۴٫۵ ثانیه — تحلیل سریع‌تر به موتور محلی می‌رسد.</td></tr>
</table>
</div>

<div class="card"><h3>سه قاعدهٔ ویرایش امن کد (خلاصهٔ عملی)</h3>
<div class="check">
  <li><b>همیشه اول بکاپ:</b> قبل از ویرایش هر فایل، در WinSCP همان فایل را Download کن تا نسخهٔ پشتیبان دستی داشته باشی.</li>
  <li><b>بعد از هر ویرایش، بیلد لازم است:</b> ویرایش فایل‌های src روی سرور فقط بعد از اجرای آپدیت/بیلد روی سایت اعمال می‌شود: <code dir="ltr">bash /opt/dr247/deploy/safe-install.sh update</code> (متن‌های پنل محتوا و کلیدهای SiteContent استثنا هستند — همان لحظه اعمال می‌شوند).</li>
  <li><b>نسخه‌ها را با هم بالا ببر:</b> هر وقت شکل داده‌های مرورگر را عوض کردی، STORAGE_VER در src/lib/storage-reset.ts و CACHE در public/sw.js را با هم یک پله بالا ببر (v3 → v4) تا مرورگرهای کاربران تازه شوند.</li>
</div>
</div>
"""

anchor = "بازکردن و دیدن محتوای ZIP — 7-Zip و WinRAR"
i = s.find(anchor)
if i == -1:
    # fallback: append near the end before ending page
    raise SystemExit("anchor not found in files guide — checking structure needed")
start = s.rfind('<div class="chapter-header">', 0, i)
s = s[:start] + NEW_CH + s[start:]
P.write_text(s, encoding="utf-8")
print("patched files guide:", len(s))
