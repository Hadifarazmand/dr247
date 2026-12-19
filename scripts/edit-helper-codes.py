#!/usr/bin/env python3
# edit-helper-codes.py — افزودن safe-install.sh و status.sh به سند کدهای کمک‌کننده
import re

SRC = "/home/z/my-project/scripts/helper-codes/helper-codes.html"
txt = open(SRC, encoding="utf-8").read()

# ---------- ۱) چیپ‌های جلد ----------
txt = txt.replace(
    '<span class="chip">دامنه: dr247.ir (SSL فعال)</span>',
    '<span class="chip">دامنه: dr247.ir (SSL فعال)</span>\n    <span class="chip">جدید: نصب ضدقطعی با safe-install.sh</span>'
)

# ---------- ۲) قانون چهارم WinSCP + نکته ضدقطعی ----------
old_rule3_end = '''  <li><b class="t">root بدون sudo</b>
  با کاربر root وارد شده‌ای؛ هیچ‌وقت sudo تایپ نکن — دستورهای راهنما را همان‌طور که هستند بزن.</li>
</ul>'''
new_rule3_end = '''  <li><b class="t">root بدون sudo</b>
  با کاربر root وارد شده‌ای؛ هیچ‌وقت sudo تایپ نکن — دستورهای راهنما را همان‌طور که هستند بزن.</li>
  <li><b class="t">نصب‌های طولانی = همیشه safe-install</b>
  کاری که بیشتر از یک دقیقه طول می‌کشد (نصب، آپدیت، بیلد) را هرگز مستقیم در کنسول اجرا نکن؛ با <code dir="ltr">safe-install.sh</code> اجرا کن تا اگر کنسول یا اینترنت قطع شد، کار نیمه‌تمام نماند (بخش ۳).</li>
</ul>'''
assert old_rule3_end in txt
txt = txt.replace(old_rule3_end, new_rule3_end)

# tip آپلود — بعدش یک نکتهٔ CRLF اضافه می‌کنیم
old_tip = '''<div class="tip"><span class="t">آپلود فایل با WinSCP</span>
فایل ZIP یا هر فایلی را از کامپیوترت بکش (Drag) و در پنل سمت راست WinSCP روی پوشهٔ مقصد (مثلاً <code>/root</code>) رها کن.</div>'''
new_tip = old_tip + '''
<div class="tip"><span class="t">اگر اسکریپتی «اجرا نمی‌شود» یا خطاهای عجیب مثل <code dir="ltr">$'\\r': command not found</code> داد</span>
یعنی فایل در ویندوز خراب شده (خط‌های CRLF). اسکریپت‌های این بسته موقع اجرا خودشان را ترمیم می‌کنند؛ ولی برای اطمینان یک بار این دستور را بزن — هیچ داده‌ای را تغییر نمی‌دهد، فقط خط‌های خراب را درست می‌کند:
<div class="codecard"><div class="bar"><span class="ttl">ترمیم خط‌های خراب (CRLF) همهٔ اسکریپت‌ها</span><button class="copybtn">کپی</button></div>
<pre>sed -i 's/\\r$//' /opt/dr247/deploy/*.sh /opt/dr247/scripts/*.sh 2>/dev/null; echo OK</pre></div></div>'''
assert old_tip in txt
txt = txt.replace(old_tip, new_tip)

# ---------- ۳) بخش ۲ — معاینهٔ سلامت با status.sh ----------
old_sec2_start = '''<!-- ============ ۲ — وضعیت سرویس ============ -->
<h2><span class="n">۲</span>وضعیت، ری‌استارت و لاگ سایت</h2>

<div class="codecard"><div class="bar"><span class="ttl">وضعیت سرویس سایت</span><button class="copybtn">کپی</button></div>
<pre>systemctl status dr247</pre></div>'''
new_sec2_start = '''<!-- ============ ۲ — وضعیت سرویس ============ -->
<h2><span class="n">۲</span>وضعیت، ری‌استارت و لاگ سایت</h2>

<div class="codecard"><div class="bar"><span class="ttl">معاینهٔ کامل سلامت سایت — همهٔ چیزها با یک دستور (پیشنهادشده)</span><button class="copybtn">کپی</button></div>
<pre>bash /opt/dr247/deploy/status.sh</pre></div>
<div class="note"><span class="t">این دستور چه چیزهایی چک می‌کند</span>
سرویس سایت، پاسخ‌گویی پورت 3000، آپاچی و گواهی SSL، درستی DNS، تنظیم‌بودن چهار خط پیکربندی پنل‌ها (بدون نمایش رمز)، سلامت دیتابیس و دسترسی نوشتن آن، رم و دیسک و ۱۰ خط آخر لاگ. هر وقت «چیزی کار نمی‌کند» اول همین را بزن و خروجی کاملش را کپی و در چت بفرست — با همین یک خروجی ریشهٔ مشکل دقیق پیدا می‌شود.</div>

<div class="codecard"><div class="bar"><span class="ttl">وضعیت سرویس سایت</span><button class="copybtn">کپی</button></div>
<pre>systemctl status dr247</pre></div>'''
assert old_sec2_start in txt
txt = txt.replace(old_sec2_start, new_sec2_start)

# ---------- ۴) بخش ۳ — بازنویسی با safe-install ----------
old_sec3 = '''<h3>آپدیت بدون از دست رفتن داده‌ها (روش اصلی)</h3>
<ul class="steps">
  <li><b class="t">فایل ZIP جدید را آپلود کن</b> — بکش و داخل پوشهٔ <code>/root</code> رها کن.</li>
  <li><b class="t">دستور آپدیت را بزن</b> — خودش ZIP را پیدا می‌کند، بکاپ می‌گیرد و همه‌چیز را جایگزین می‌کند:</li>
</ul>
<div class="codecard"><div class="bar"><span class="ttl">آپدیت سایت با ZIP جدید</span><button class="copybtn">کپی</button></div>
<pre>bash /root/easy-update.sh</pre></div>

<h3>پاک‌سازی کامل داده‌ها و شروع از صفر</h3>
<div class="warn"><span class="t">هشدار — همهٔ داده‌ها پاک می‌شود</span>
این دستور فقط پنل‌ها را نگه می‌دارد و همهٔ پزشکان/بیماران/سفارش‌ها را از نو شروع می‌کند؛ خودش اول از همه‌چیز بکاپ کامل در <code>/opt/dr247/backups</code> می‌گیرد.</div>
<div class="codecard"><div class="bar"><span class="ttl">نصب از نو با دیتابیس خالی</span><button class="copybtn">کپی</button></div>
<pre>bash /root/fresh-start.sh</pre></div>
<div class="codecard"><div class="bar"><span class="ttl">پاک‌سازی + نصب ZIP جدید هم‌زمان</span><button class="copybtn">کپی</button></div>
<pre>bash /root/fresh-start.sh "/root/Dr247 final project.zip"</pre></div>

<div class="codecard"><div class="bar"><span class="ttl">آپدیت کامل با اسکریپت اصلی (روش دستی‌تر)</span><button class="copybtn">کپی</button></div>
<pre>bash /opt/dr247/deploy/update.sh</pre></div>'''
new_sec3 = '''<h3>چرا safe-install؟ (راه‌حل «نصب وسط راه قطع می‌شود»)</h3>
<div class="warn"><span class="t">مشکل و راه‌حل</span>
اگر نصب یا آپدیت را مستقیم در کنسول اجرا کنی و پنجرهٔ کنسول یا اینترنت وسط کار قطع شود، نصب می‌میرد و سایت نصفه‌کاره می‌ماند. اسکریپت <code dir="ltr">safe-install.sh</code> کار را «جدار از کنسول» در پس‌زمینه اجرا می‌کند: بعد از زدن دستور می‌توانی WinSCP و کنسول را ببندی و حتی اینترنتت قطع شود — نصب کامل می‌شود و همهٔ گزارشش در لاگ نوشته می‌شود. این اسکریپت قبل از شروع، خط‌های خراب CRLF فایل‌ها را هم خودکار ترمیم و مطمئن می‌شود swap برای بیلد هست.</div>

<h3>آپدیت بدون از دست رفتن داده‌ها (روش اصلی)</h3>
<ul class="steps">
  <li><b class="t">فایل ZIP جدید را آپلود کن</b> — بکش و داخل پوشهٔ <code>/root</code> رها کن (نامش باید دقیقاً «Dr247 final project.zip» باشد).</li>
  <li><b class="t">درستی فایل را چک کن</b> — یک بار دستور «تست ZIP» پایین را بزن؛ اگر OK داد ادامه بده.</li>
  <li><b class="t">دستور آپدیت ضدقطعی را بزن</b> — کار در پس‌زمینه شروع می‌شود و دیگر با قطع‌شدن کنسول از بین نمی‌رود:</li>
</ul>
<div class="codecard"><div class="bar"><span class="ttl">آپدیت ضدقطعی با ZIP جدید (پیشنهادشده — داده‌ها دست نمی‌خورد)</span><button class="copybtn">کپی</button></div>
<pre>bash /opt/dr247/deploy/safe-install.sh update "/root/Dr247 final project.zip"</pre></div>

<div class="codecard"><div class="bar"><span class="ttl">تست درستی فایل ZIP بعد از آپلود</span><button class="copybtn">کپی</button></div>
<pre>unzip -t "/root/Dr247 final project.zip" | tail -1</pre></div>

<div class="codecard"><div class="bar"><span class="ttl">دیدن پیشرفت زندهٔ نصب/آپدیت</span><button class="copybtn">کپی</button></div>
<pre>tail -f /var/log/dr247-install.log</pre></div>
<div class="note"><span class="t">نکته</span>
با <kbd>Ctrl+C</kbd> فقط «نمایشِ لاگ» بسته می‌شود؛ خودِ نصب در پس‌زمینه ادامه دارد. پایان کار در لاگ با پیام «نصب کامل شد» یا «آپدیت کامل شد» مشخص می‌شود. اگر خواستی نسخهٔ قدیمیِ تعاملی را اجرا کنی: <code dir="ltr">bash /root/easy-update.sh</code> — ولی یادت باشد اگر کنسول قطع شود آن روش نیمه‌کاره می‌ماند.</div>

<h3>نصب کامل از صفر (اولین نصب روی سرور تازه)</h3>
<div class="codecard"><div class="bar"><span class="ttl">نصب کامل سرور (آپاچی + SSL + سرویس) به‌صورت ضدقطعی</span><button class="copybtn">کپی</button></div>
<pre>bash /opt/dr247/deploy/safe-install.sh apache</pre></div>
<div class="note"><span class="t">اولین نصب — ترتیب کارها</span>
۱) بسته را با WinSCP در <code>/opt/dr247</code> باز کن ۲) دستور بالا را بزن ۳) ۵ تا ۱۵ دقیقه صبر و پیشرفت را با <code dir="ltr">tail -f /var/log/dr247-install.log</code> ببین ۴) اگر DNS تازه تنظیم شده، بعد از آماده‌شدن DNS یک بار دیگر همان دستور را اجرا کن تا SSL فعال شود.</div>

<h3>پاک‌سازی کامل داده‌ها و شروع از صفر</h3>
<div class="warn"><span class="t">هشدار — همهٔ داده‌ها پاک می‌شود</span>
این دستور فقط پنل‌ها را نگه می‌دارد و همهٔ پزشکان/بیماران/سفارش‌ها را از نو شروع می‌کند؛ خودش اول از همه‌چیز بکاپ کامل در <code>/opt/dr247/backups</code> می‌گیرد.</div>
<div class="codecard"><div class="bar"><span class="ttl">پاک‌سازی + نصب ZIP جدید هم‌زمان (تعاملی — تایید می‌گیرد)</span><button class="copybtn">کپی</button></div>
<pre>bash /root/fresh-start.sh "/root/Dr247 final project.zip"</pre></div>
<div class="codecard"><div class="bar"><span class="ttl">همان کار به‌صورت ضدقطعی (بدون سؤال — فقط وقتی مطمئنی!)</span><button class="copybtn">کپی</button></div>
<pre>FRESH_CONFIRM=y bash /opt/dr247/deploy/safe-install.sh fresh "/root/Dr247 final project.zip"</pre></div>
<div class="codecard"><div class="bar"><span class="ttl">فقط پاک‌سازی داده‌ها با نسخهٔ فعلی (بدون ZIP)</span><button class="copybtn">کپی</button></div>
<pre>bash /root/fresh-start.sh</pre></div>

<div class="codecard"><div class="bar"><span class="ttl">آپدیت کامل با اسکریپت اصلی (روش دستی‌تر)</span><button class="copybtn">کپی</button></div>
<pre>bash /opt/dr247/deploy/update.sh</pre></div>'''
assert old_sec3 in txt
txt = txt.replace(old_sec3, new_sec3)

# ---------- ۵) فوتر — نکتهٔ ترمیم ورود را به‌روزرسانی ----------
old_note = 'یعنی نسخهٔ روی سرور قدیمی است؛ یا بستهٔ جدید را با <code>bash /root/easy-update.sh</code> نصب کن'
new_note = 'یعنی نسخهٔ روی سرور قدیمی است؛ یا بستهٔ جدید را با <code>bash /opt/dr247/deploy/safe-install.sh update</code> نصب کن'
if old_note in txt:
    txt = txt.replace(old_note, new_note)

open(SRC, "w", encoding="utf-8").write(txt)
print("helper-codes.html updated:", len(txt), "bytes")
