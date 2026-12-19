#!/usr/bin/env python3
# edit-secret-doc.py — به‌روزرسانی فایل محرمانه با ابزارهای جدید safe-install/status
SRC = "/home/z/my-project/scripts/secret-doc/secret-doc.html"
txt = open(SRC, encoding="utf-8").read()

# ---------- ۱) جلد ----------
old = '<div class="meta">نسخهٔ آذر ۱۴۰۵ (بستهٔ پنل مشاور) — جایگزین نسخه‌های قبلی &nbsp;•&nbsp; این فایل را منتشر نکنید</div>'
new = '<div class="meta">نسخهٔ آذر ۱۴۰۵ (بستهٔ نهایی — Dr247 final project) — جایگزین نسخه‌های قبلی &nbsp;•&nbsp; این فایل را منتشر نکنید</div>'
assert old in txt; txt = txt.replace(old, new)

# ---------- ۲) جدول اطلاعات سرور — ردیف پیکربندی ----------
old = '''  <tr><td class="field">سرویس سایت</td><td><code dir="ltr">systemctl status dr247</code> — ری‌استارت: <code dir="ltr">systemctl restart dr247</code></td></tr>
  <tr><td class="field">لاگ خطاها</td><td><code dir="ltr">journalctl -u dr247 -n 50</code></td></tr>
</table>'''
new = '''  <tr><td class="field">سرویس سایت</td><td><code dir="ltr">systemctl status dr247</code> — ری‌استارت: <code dir="ltr">systemctl restart dr247</code></td></tr>
  <tr><td class="field">لاگ خطاها</td><td><code dir="ltr">journalctl -u dr247 -n 50</code></td></tr>
  <tr><td class="field">فایل پیکربندی اصلی</td><td><code dir="ltr">/opt/dr247/deploy/.env</code> — شامل دامنه، چهار خط اعتبارنامهٔ پنل‌ها، کلید امضای نشست‌ها (AUTH_SECRET) و تنظیم‌های اختیاری AI/TURN؛ این فایل از این به بعد همراه خود بسته هم ارسال می‌شود و آپدیت آن را بازنویسی نمی‌کند</td></tr>
  <tr><td class="field">کلید امضای نشست‌ها</td><td><code dir="ltr">AUTH_SECRET</code> (۶۴ کاراکتر hex) در <code dir="ltr">/opt/dr247/deploy/.env</code> و کپی آن در <code dir="ltr">/etc/dr247.env</code> — اگر این کلید عوض شود همه‌چیز همچنان کار می‌کند ولی همه باید دوباره لاگین کنند؛ مقدار دقیقش را از همین دو فایل ببین</td></tr>
</table>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۳) جدول دستورهای طلایی — ابزارهای جدید در بالا ----------
old = '''  <tr><td class="field">وضعیت سرویس سایت</td><td><code dir="ltr">systemctl status dr247</code></td></tr>'''
new = '''  <tr><td class="field">معاینهٔ کامل سلامت سایت (اولین دستور برای هر مشکل)</td><td><code dir="ltr">bash /opt/dr247/deploy/status.sh</code> — خروجی کامل را کپی و بفرست؛ سرویس، SSL، DNS، پیکربندی پنل‌ها، دیتابیس، رم و دیسک را با هم چک می‌کند</td></tr>
  <tr><td class="field">آپدیت ضدقطعی با ZIP جدید (حفظ اطلاعات)</td><td>zip را در /root بگذار ← <code dir="ltr">bash /opt/dr247/deploy/safe-install.sh update "/root/Dr247 final project.zip"</code> — کار در پس‌زمینه انجام می‌شود؛ حتی اگر کنسول یا اینترنت قطع شود نصب کامل می‌شود</td></tr>
  <tr><td class="field">دیدن پیشرفت نصب/آپدیت</td><td><code dir="ltr">tail -f /var/log/dr247-install.log</code> — پایان کار با پیام «آپدیت کامل شد» مشخص است</td></tr>
  <tr><td class="field">ترمیم اضطراری ورود پنل‌های مدیریت</td><td><code dir="ltr">bash /opt/dr247/deploy/fix-login.sh</code> — وقتی ادمین/حسابدار لاگین نمی‌کند؛ هیچ داده‌ای پاک نمی‌شود</td></tr>
  <tr><td class="field">نصب کامل از صفر روی سرور تازه</td><td><code dir="ltr">bash /opt/dr247/deploy/safe-install.sh apache</code> — ضدقطعی؛ SSL و آپاچی و سرویس همه خودکار</td></tr>
  <tr><td class="field">پاک‌سازی کامل داده‌ها + نصب از صفر</td><td>تعاملی: <code dir="ltr">bash /root/fresh-start.sh "/root/Dr247 final project.zip"</code> — ضدقطعی بدون سؤال: <code dir="ltr">FRESH_CONFIRM=y bash /opt/dr247/deploy/safe-install.sh fresh "/root/Dr247 final project.zip"</code></td></tr>
  <tr><td class="field">وضعیت سرویس سایت</td><td><code dir="ltr">systemctl status dr247</code></td></tr>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۴) ردیف آپدیت قدیمی — به easy-update اشاره بماند ولی توضیح ضدقطعی ----------
old = '''  <tr><td class="field">آپدیت با نسخهٔ جدید (حفظ اطلاعات)</td><td>zip جدید را در /root بگذار ← <code dir="ltr">bash /opt/dr247/deploy/easy-update.sh</code></td></tr>'''
new = '''  <tr><td class="field">آپدیت روش سادهٔ قدیمی (تعاملی — با قطع کنسول می‌میرد)</td><td>zip جدید را در /root بگذار ← <code dir="ltr">bash /opt/dr247/deploy/easy-update.sh</code> — از این به بعد روش ضدقطعیِ جدول بالا را ترجیح بده</td></tr>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۵) نکتهٔ پایین جدول ----------
old = '''<div class="note"><span class="t">اگر خطا دیدی</span>
کل متن پنجرهٔ کنسول را کپی و در همین گفتگو بفرست — بدون متن خطا نمی‌شود ریشه‌یابی کرد.</div>'''
new = '''<div class="note"><span class="t">اگر خطا دیدی</span>
اول <code dir="ltr">bash /opt/dr247/deploy/status.sh</code> را اجرا کن و «کل خروجی» را کپی و در همین گفتگو بفرست — با همین یک خروجی ریشهٔ مشکل دقیق و سریع پیدا می‌شود؛ اگر خطای مستقیم هم دیدی، متن پنجرهٔ کنسول را اضافه کن.</div>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۶) بخش ۲ — یادآوری fix-login بعد از جدول اعتبارنامه‌ها ----------
old = '''اگر در deploy/.env روی سرور چهار خط PANEL_... هم مقدار داده شده باشد، هر بار اجرای نصب‌کننده/آپدیت‌کننده همین مقادیر را روی دیتابیس بازمی‌نویسد — پس اگر رمز را از داخل پنل عوض کردی، آن چهار خط را هم تغییر بده وگرنه در آپدیت بعدی به مقدار قدیمی برمی‌گردد.</div>'''
new = '''اگر در deploy/.env روی سرور چهار خط PANEL_... هم مقدار داده شده باشد، هر بار اجرای نصب‌کننده/آپدیت‌کننده همین مقادیر را روی دیتابیس بازمی‌نویسد — پس اگر رمز را از داخل پنل عوض کردی، آن چهار خط را هم تغییر بده وگرنه در آپدیت بعدی به مقدار قدیمی برمی‌گردد.
از بستهٔ نهایی، فایل <code dir="ltr">deploy/.env</code> خودش همراه بسته می‌آید و این چهار خط در آن از قبل ثبت شده است — یعنی دیگر هیچ‌وقت خطای «اعتبارنامه مقداردهی نشده» نمی‌گیری. اگر به هر دلیلی باز هم لاگین نشد: <code dir="ltr">bash /opt/dr247/deploy/fix-login.sh</code></div>'''
assert old in txt; txt = txt.replace(old, new)

open(SRC, "w", encoding="utf-8").write(txt)
print("secret-doc.html updated:", len(txt), "bytes")
