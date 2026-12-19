#!/usr/bin/env python3
# patch-html-docs.py — به‌روزرسانی سه سند HTML تحویلی (کدهای کمک‌کننده، محرمانه، معرفی عمومی)

# ============ ۱) کدهای کمک‌کننده ============
P1 = "/home/z/my-project/scripts/helper-codes/helper-codes.html"
t = open(P1, encoding="utf-8").read()

# ۱-الف) بعد از بخش safe-install — اشاره به watch
anchor = t.find("چرا safe-install؟")
assert anchor > 0
# پیدا کردن پایان آن بخش (قبل از h3 بعدی)
next_h3 = t.find("<h3", anchor + 10)
assert next_h3 > anchor
watch_note = '''<div class="note"><b>جدید — نمایشگر زندهٔ پیشرفت:</b> بعد از هر دستور نصب/آپدیت با safe-install، نمایشگر زندهٔ پیشرفت خودش باز می‌شود (شمارهٔ مرحله، درصد، زمان و آخرین رویدادها — هر ۲ ثانیه بروز). برای بازکردن دوباره بعد از بستن: <code dir="ltr">bash /opt/dr247/deploy/safe-install.sh watch</code> — با Ctrl+C فقط نمایش بسته می‌شود و نصب ادامه دارد.</div>
'''
t = t[:next_h3] + watch_note + t[next_h3:]

# ۱-ب) بخش جدید کدهای این نسخه — بعد از بخش «تست سریع تحلیل بدون آپلود عکس»
anchor2 = t.find("تست سریع تحلیل بدون آپلود عکس")
assert anchor2 > 0
next_h3b = t.find("<h3", anchor2 + 10)
new_codes = '''<h3>آمارهٔ دقیق بازدید — تست API جدید (سطح ادمین)</h3>
<div class="cmd"><span class="lbl">پاسخ شامل: بازدیدکنندهٔ یکتا، جدید/بازگشتی، میانگین روزانه، منابع ورود، توزیع ساعتی</span><pre dir="ltr">curl "http://127.0.0.1:3000/api/admin/analytics?days=7" \\
  -H "Cookie: dr247_admin=COOKIE-از-لاگین-ادمین"</pre></div>
<h3>تست موتور محلی تحلیل — بدون دخالت سرویس ابری (force=local)</h3>
<div class="cmd"><span class="lbl">برای اطمینان از این‌که موتور رایگانِ درون‌سرور درست کار می‌کند — حتی وقتی کلید ابری داری</span><pre dir="ltr">curl -X POST "http://127.0.0.1:3000/api/lab/analyze" \\
  -F "file=@/tmp/lab.jpg" -F "type=full" -F "force=local"</pre></div>
<h3>سوییچ زبان سایت — تست مسیر انگلیسی</h3>
<div class="cmd"><span class="lbl">آدرس با ?lang=en — همه‌جا RTL↔LTR می‌چرخد؛ فونت انگلیسی Outfit فعال می‌شود</span><pre dir="ltr">https://dr247.ir/?lang=en</pre></div>
'''
t = t[:next_h3b] + new_codes + t[next_h3b:]
open(P1, "w", encoding="utf-8").write(t)
print("helper-codes patched:", len(t) // 1024, "KB")

# ============ ۲) فایل محرمانه ============
P2 = "/home/z/my-project/scripts/secret-doc/secret-doc.html"
t2 = open(P2, encoding="utf-8").read()
# پیدا کردن جای درج امن: قبل از بسته‌شدن body یا آخرین نویت
anchor3 = t2.find("</body>")
assert anchor3 > 0
secret_add = '''<div class="sec">
  <h2>به‌روزرسانی نسخهٔ جدید — دارایی‌ها و نقاط حساس جدید</h2>
  <div class="box">
    <p><b>۱) ستون‌های جدید آمار بازدید (جدول PageView):</b> <code dir="ltr">visitorId</code> — شناسهٔ ناشناس مرورگر (localStorage: dr247_visitor_id)؛ قابل‌نمایش برای شمارش بازدیدکنندهٔ یکتا؛ هیچ دادهٔ شخصی نیست. <code dir="ltr">referrer</code> — فقط دامنهٔ بیرونی ذخیره می‌شود (حریم خصوصی). <code dir="ltr">hour</code> — ساعت تهرانِ بازدید.</p>
    <p><b>۲) کلیدهای محتوای جدید (جدول SiteContent):</b> گروه‌های جدید <code dir="ltr">header.service.&lt;view&gt;.title/desc/icon</code>، <code dir="ltr">home.quick.&lt;key&gt;.title/badge/show</code>، <code dir="ltr">footer.quick.&lt;view&gt;.label/show</code>، <code dir="ltr">footer.service.&lt;view&gt;.label</code>، <code dir="ltr">footer.makerCredit</code>، <code dir="ltr">footer.supportNote</code>، <code dir="ltr">header.servicesMenuLabel</code>، <code dir="ltr">home.quickTitle/quickSubtitle</code>. نوع جدید <code dir="ltr">kind=icon</code> فقط مقادیر فهرست بستهٔ <code dir="ltr">content-icons.ts</code> را می‌پذیرد (۲۱ آیکون).</p>
    <p><b>۳) نقاط حساس تازه:</b> پارامتر <code dir="ltr">force=local</code> در <code dir="ltr">POST /api/lab/analyze</code> — فقط ادمین/تست؛ اگر کسی آن را در بدنه بفرستد موتور محلی اجرا می‌شود که خودش ایمن است (بدون ارسال به بیرون)، اما آن را محرمانه نگه دار تا مسیر تست دست‌کاری نشود. دادهٔ زبان Tesseract روی خود سرور است؛ هیچ تصویری به بیرون نمی‌رود.</p>
    <p><b>۴) زبان انگلیسی:</b> کلید ذخیرهٔ زبان کاربر <code dir="ltr">dr247_lang</code> در localStorage؛ واژه‌نامهٔ انگلیسی در <code dir="ltr">src/lib/i18n.ts</code> — اگر متنی حساس/قابل‌دعوا به آن اضافه شد، بازبینی شود.</p>
    <p><b>۵) محرمانه‌ها که تغییری نکردند:</b> مسیرهای مخفی پنل‌ها (hq7mk / rxk42 / zb3dw / pb8qs)، اعتبارنامهٔ ادمین و حسابدار، کلیدهای بله/تلگرام/ایمیل و رمز SMTP — همه مثل قبل.</p>
  </div>
</div>
'''
t2 = t2[:anchor3] + secret_add + t2[anchor3:]
open(P2, "w", encoding="utf-8").write(t2)
print("secret-doc patched:", len(t2) // 1024, "KB")

# ============ ۳) معرفی عمومی ============
P3 = "/home/z/my-project/scripts/public-doc/public-doc.html"
t3 = open(P3, encoding="utf-8").read()
anchor4 = t3.find("</body>")
assert anchor4 > 0
pub_add = '''<div class="sec">
  <h2>تازه‌های این نسخه — یک نگاه</h2>
  <div class="box">
    <p><b>تحلیل آزمایش محلی stronger:</b> خوانش چندلایهٔ عکس (۴ حالت پیش‌پردازش) + تحلیل جزئی به‌جای «نتوانستیم بخوانیم» + کادر متن دستی که همیشه تحلیل می‌دهد — بدون هیچ کلید API.</p>
    <p><b>آمار بازدید دقیق:</b> بازدیدکنندهٔ یکتا، جدید/بازگشتی، منابع ورود (گوگل/اینستاگرام/مستقیم) و نمودار ساعات پربازدید در پنل مدیریت.</p>
    <p><b>دوزبانه (FA/EN):</b> سوییچ زبان در هدر؛ چیدمان راست‌چین ↔ چپ‌چین با فونت انگلیسی Outfit — برای کاربران انگلیسی‌زبان.</p>
    <p><b>اپ قابل نصب:</b> پیشنهاد نصب روی موبایل و ویندوز (PWA) با راهنمای iOS — سایت مثل اپ واقعی نصب می‌شود.</p>
    <p><b>ویترین تخفیف:</b> بلیت‌های کنگره‌دار با شمارش معکوس زنده و کد یک‌کلیکی.</p>
    <p><b>مدیریت کامل محتوا:</b> متن‌ها، منوها، آیکون‌ها، فوتر و نام سازنده — همه از پنل ادمین، بدون دانش برنامه‌نویسی.</p>
  </div>
</div>
'''
t3 = t3[:anchor4] + pub_add + t3[anchor4:]
open(P3, "w", encoding="utf-8").write(t3)
print("public-doc patched:", len(t3) // 1024, "KB")
