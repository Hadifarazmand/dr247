#!/usr/bin/env python3
# edit-update-fresh-guide.py — به‌روزرسانی راهنمای آپدیت و نصب با روش ضدقطعی safe-install
SRC = "/home/z/my-project/scripts/pdf-build/update-fresh-guide.html"
txt = open(SRC, encoding="utf-8").read()

# ---------- ۱) قانون ۴ — با safe-install بستن پنجره مجاز است ----------
old = '''    <div class="mini"><div class="h">قانون ۴ — صبر تا پیام پایانی</div>
      <p>اسکریپت‌های نصب و آپدیت چند دقیقه طول می‌کشند (بیلد پروژه). پنجرهٔ ترمینال را نبند و تا دیدن پیام پایانی <b>✔</b> صبر کن؛ وسط کار قطع‌کردن اتصال سایت را نیمه‌کاره می‌گذارد.</p></div>
  </div>'''
new = '''    <div class="mini"><div class="h">قانون ۴ — کارهای طولانی فقط با safe-install</div>
      <p>نصب و آپدیت چند دقیقه طول می‌کشد (بیلد پروژه). این کارها را با دستور <code dir="ltr">safe-install.sh</code> اجرا کن تا کار در پس‌زمینه انجام شود؛ بعدش حتی پنجرهٔ ترمینال و WinSCP را ببندی و اینترنتت هم قطع شود، هیچ‌چیز نیمه‌تمام نمی‌ماند. (فصل بعد را ببین)</p></div>
  </div>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۲) فصل جدید ضدقطعی — بعد از نکتهٔ آپلود ----------
old = '''  <div class="tip"><span class="t">نکتهٔ آپلود فایل:</span> برای انتقال فایل ZIP به سرور، فقط فایل را از کامپیوترت بکش (Drag) و داخل پنل سمت راست WinSCP — پوشهٔ <code>/root</code> — رها کن (Drop). آپلود که تمام شد فایل در سرور موجود است و ترمینال می‌تواند آن را ببیند.</div>'''
new = old + '''

  <!-- ============ فصل جدید: نصب ضدقطعی ============ -->
  <div class="chapter-header">
    <span class="kicker">جدید در این نسخه — مهم‌ترین فصل</span>
    <h2>نصب و آپدیت ضدقطعی — کار در پس‌زمینه با safe-install.sh</h2>
    <div class="divider"></div>
  </div>
  <p>
    مشکل شناخته‌شدهٔ همهٔ ادمین‌ها: نصب یا آپدیت را مستقیم در ترمینال اجرا می‌کنی و وسط کار، پنجرهٔ WinSCP یا اینترنتت قطع می‌شود —
    نصب می‌میرد، بیلد نصفه‌کاره می‌ماند و سایت بالا نمی‌آید. راه‌حل رسمی این نسخه، اسکریپت جدید <code dir="ltr">safe-install.sh</code> است:
    کار را «جدار از کنسول» در پس‌زمینه اجرا می‌کند؛ پس از زدن دستور می‌توانی WinSCP و ترمینال را ببندی، اینترنتت را خاموش کنی یا حتی کامپیوترت را ری‌استارت کنی —
    نصب روی سرور کامل می‌شود و گزارش کاملش در فایل لاگ ذخیره می‌شود.
  </p>
  <div class="card"><h3>safe-install.sh دقیقاً چه کارهایی می‌کند؟</h3>
    <p>۱) قبل از شروع، اگر فایل‌های اسکریپت در ویندوز خراب شده باشند (خطاهای <code dir="ltr">CRLF</code> که باعث می‌شود اسکریپت اصلاً اجرا نشود)، خودکار ترمیمشان می‌کند؛
    ۲) مطمئن می‌شود حافظهٔ swap برای بیلد امن هست (اگر نیست، ۲ گیگابایت می‌سازد) — تا بیلد هرگز به‌خاطر کمبود رم نیمه‌کاره نماند؛
    ۳) اسکریپت اصلی را در پس‌زمینهٔ مستقل از کنسول اجرا می‌کند و همهٔ خروجی را در <code dir="ltr">/var/log/dr247-install.log</code> می‌نویسد؛
    ۴) در پایان پیام پایانی در همان فایل لاگ ثبت می‌شود و می‌توانی هر وقت خواستی پیشرفت را ببینی.</p></div>
  <div class="steps">
    <div class="step"><span class="h">دستور را بزن — بسته به کاری که می‌خواهی (فقط یکی):</span>
      <pre>bash /opt/dr247/deploy/safe-install.sh update "/root/Dr247 final project.zip"</pre>
      <p>برای «آپدیت با حفظ کامل داده‌ها». برای نصب کامل از صفر روی سرور تازه: <code dir="ltr">bash /opt/dr247/deploy/safe-install.sh apache</code> — برای آپدیت آسان: <code dir="ltr">bash /opt/dr247/deploy/safe-install.sh easy "/root/Dr247 final project.zip"</code></p></div>
    <div class="step"><span class="h">پنجره را ببند یا صبر کن — فرقی نمی‌کند.</span>
      <p>بلافاصله پیام «نصب در پس‌زمینه شروع شد» با شناسهٔ پروسه را می‌بینی. از این لحظه بستن WinSCP، قطع‌شدن اینترنت یا خاموش‌شدن کامپیوترت هیچ تأثیری روی نصب ندارد؛ فقط سرور باید روشن بماند.</p></div>
    <div class="step"><span class="h">پیشرفت را هر وقت خواستی ببین.</span>
      <pre>tail -f /var/log/dr247-install.log</pre>
      <p>با <b>Ctrl+C</b> فقط «نمایشِ لاگ» بسته می‌شود؛ خودِ نصب ادامه دارد. پایان کار در لاگ با پیام <b>«آپدیت کامل شد»</b> یا <b>«نصب کامل شد!»</b> مشخص است. کل نصب حدود ۵ تا ۱۵ دقیقه طول می‌کشد.</p></div>
  </div>
  <div class="warn"><span class="t">تنها استثنا — پاک‌سازی کامل داده‌ها:</span>
    دستور پاک‌سازی (<code dir="ltr">fresh-start.sh</code>) چون برگشت‌ناپذیر است به‌صورت پیش‌فرض تعاملی اجرا می‌شود و باید «مطمئنی؟» را تایپ کنی؛ اگر همین را هم ضدقطعی می‌خواهی، با تایید صریح اجرا کن:
    <code dir="ltr">FRESH_CONFIRM=y bash /opt/dr247/deploy/safe-install.sh fresh "/root/Dr247 final project.zip"</code> — فقط وقتی مطمئنی!</div>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۳) بخش ۱ آپدیت — گام ۳ با safe-install + تست ZIP ----------
old = '''    <div class="step"><span class="h">دستور آپدیت آسان را اجرا کن.</span>
      <p>دستور زیر را کپی کن، در ترمینال راست‌کلیک (چسباندن) و Enter بزن:</p>
      <pre>bash /root/easy-update.sh</pre>
      <p>اسکریپت خودش تازه‌ترین فایل ZIP موجود در سرور را پیدا می‌کند؛ پس اسم فایل هم مهم نیست. فقط صبر کن تا هر ۴ مرحله با <b>✔</b> تمام شود.</p></div>'''
new = '''    <div class="step"><span class="h">درستی فایل ZIP را تست کن (اختیاری ولی هوشمندانه).</span>
      <pre>unzip -t "/root/Dr247 final project.zip" | tail -1</pre>
      <p>اگر جواب «OK» داد، فایل در طول آپلود سالم مانده است؛ اگر خطا داد، دوباره آپلودش کن.</p></div>
    <div class="step"><span class="h">دستور آپدیت ضدقطعی را اجرا کن.</span>
      <p>دستور زیر را کپی کن، در ترمینال راست‌کلیک (چسباندن) و Enter بزن:</p>
      <pre>bash /opt/dr247/deploy/safe-install.sh update "/root/Dr247 final project.zip"</pre>
      <p>کار در پس‌زمینه شروع می‌شود — حتی اگر کنسول قطع شود نصب کامل می‌شود. پیشرفت با <code dir="ltr">tail -f /var/log/dr247-install.log</code> دیده می‌شود و پایان کار با پیام <b>«آپدیت کامل شد»</b> است.</p></div>
    <div class="step"><span class="h">روش جایگزین تعاملی (اگر safe-install روی سرور نبود).</span>
      <pre>bash /root/easy-update.sh</pre>
      <p>اسکریپت خودش تازه‌ترین فایل ZIP موجود در سرور را پیدا می‌کند. اما یادت باشد: این روش به ترمینال وصل است — اگر وسط کار کنسول قطع شود، آپدیت نیمه‌تمام می‌ماند و باید دوباره اجرا کنی.</p></div>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۴) بخش ۲ — حالت ضدقطعی پاک‌سازی ----------
old = '''<div class="tip"><span class="t">می‌خواهی پاک‌سازی و آپدیت با هم باشد؟</span> همان دستور را با اسم فایل ZIP اجرا کن: <code>bash /root/fresh-start.sh "/root/Dr247 final project.zip"</code> — چون اسم فایل فاصله دارد، حتماً داخل گیومه بنویس. اگر اسم فایل متفاوت است، همان اسم واقعی را داخل گیومه بگذار.</div>'''
new = '''<div class="tip"><span class="t">می‌خواهی پاک‌سازی و آپدیت با هم باشد؟</span> همان دستور را با اسم فایل ZIP اجرا کن: <code>bash /root/fresh-start.sh "/root/Dr247 final project.zip"</code> — چون اسم فایل فاصله دارد، حتماً داخل گیومه بنویس. اگر اسم فایل متفاوت است، همان اسم واقعی را داخل گیومه بگذار.</div>
  <div class="tip"><span class="t">حالت ضدقطعی پاک‌سازی (بدون سؤال):</span> اگر کنسولت موقع پاک‌سازی قطع نمی‌شود و می‌خواهی بدون تاییدِ دستی هم اجرا شود:
  <code dir="ltr">FRESH_CONFIRM=y bash /opt/dr247/deploy/safe-install.sh fresh "/root/Dr247 final project.zip"</code> — این حالت در پس‌زمینه اجرا می‌شود و گزارشش در لاگ می‌آید. فقط وقتی از پاک‌سازی مطمئنی!</div>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۵) بخش ۳ نصب از صفر — قدم نصب با safe-install ----------
old = '''    <div class="step"><span class="h">نصب کامل از ابتدا را اجرا کن.</span>
      <pre>bash /opt/dr247/deploy/apache-lamp.sh</pre>
      <p>همه‌چیز خودکار است: ساخت پیکربندی از نمونهٔ همراه بسته (DOMAIN از قبل dr247.ir است)، نصب پیش‌نیازها، بیلد پروژه، ساخت دیتابیس خالی با اعتبارنامهٔ پنل‌ها، سرویس systemd با ری‌استارت خودکار، آپاچی و درخواست گواهی SSL.</p></div>'''
new = '''    <div class="step"><span class="h">نصب کامل از ابتدا را ضدقطعی اجرا کن.</span>
      <pre>bash /opt/dr247/deploy/safe-install.sh apache</pre>
      <p>همه‌چیز خودکار است: ساخت پیکربندی از فایل همراه بسته (دامنه، اعتبارنامهٔ پنل‌ها و کلید امنیتی از قبل داخل بسته ثبت شده‌اند)، نصب پیش‌نیازها، بیلد پروژه، ساخت دیتابیس خالی با اعتبارنامهٔ پنل‌ها، سرویس systemd با ری‌استارت خودکار، آپاچی و درخواست گواهی SSL. پیشرفت با <code dir="ltr">tail -f /var/log/dr247-install.log</code> و پایان کار با پیام <b>«نصب کامل شد!»</b>.</p></div>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۶) عیب‌یابی — سه ردیف جدید ----------
old = '''    <tr><td>دستورها در ترمینال اجرا نمی‌شوند</td>
      <td>قوانین طلایی را چک کن: Ctrl+T و OK برای باز کردن ترمینال، راست‌کلیک برای چسباندن، و بدون sudo با کاربر root.</td></tr>
  </table>'''
new = '''    <tr><td>دستورها در ترمینال اجرا نمی‌شوند</td>
      <td>قوانین طلایی را چک کن: Ctrl+T و OK برای باز کردن ترمینال، راست‌کلیک برای چسباندن، و بدون sudo با کاربر root.</td></tr>
    <tr><td>اسکریپت اصلاً اجرا نمی‌شود یا خطای عجیب <code dir="ltr">$'\\r': command not found</code> می‌دهد</td>
      <td>فایل در ویندوز/WinSCP خراب شده (خط‌های CRLF). ترمیمش با این یک خط (هیچ داده‌ای تغییر نمی‌کند): <code>sed -i 's/\\r$//' /opt/dr247/deploy/*.sh</code> — از این به بعد اجرای اسکریپت‌ها با <code dir="ltr">safe-install.sh</code> این ترمیم را خودکار هم انجام می‌دهد.</td></tr>
    <tr><td>نصب/آپدیت وسط کار قطع می‌شود (کانکشن می‌افتد)</td>
      <td>اگر با روش تعاملی اجرا کرده‌ای، کنسول قطع‌شده یعنی کار مرده — دوباره از اول با روش ضدقطعی اجرا کن: <code dir="ltr">bash /opt/dr247/deploy/safe-install.sh update "/root/Dr247 final project.zip"</code>. این اسکریپت کار را از کنسول جدا می‌کند؛ قطع‌شدن اینترنت یا بستن پنجره دیگر هیچ اثری ندارد. پیشرفت را با <code dir="ltr">tail -f /var/log/dr247-install.log</code> ببین.</td></tr>
    <tr><td>از سلامت سایت مطمئن نیستم — همه‌چیز را یک‌جا چک کن</td>
      <td>دستور جدید معاینهٔ کامل: <code dir="ltr">bash /opt/dr247/deploy/status.sh</code> — سرویس، پورت 3000، آپاچی و SSL، DNS، پیکربندی پنل‌ها، دیتابیس و دسترسی نوشتن، رم و دیسک و ۱۰ خط آخر لاگ را یک‌جا نشان می‌دهد؛ کل خروجی را کپی و در گفتگو بفرست تا ریشهٔ مشکل دقیق پیدا شود.</td></tr>
  </table>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۷) کارت مرجع — ردیف‌های جدید ----------
old = '''    <tr><td>آپدیت بدون از دست رفتن داده</td><td class="cmd">bash /root/easy-update.sh</td></tr>
    <tr><td>پاک‌سازی داده‌ها + نصب نسخهٔ جدید</td><td class="cmd">bash /root/fresh-start.sh</td></tr>
    <tr><td>نصب کامل از صفر</td><td class="cmd">bash /opt/dr247/deploy/apache-lamp.sh</td></tr>
    <tr><td>بازسازی بدون فایل جدید</td><td class="cmd">bash /opt/dr247/deploy/update.sh</td></tr>
    <tr><td>وضعیت سرویس سایت</td><td class="cmd">systemctl status dr247</td></tr>'''
new = '''    <tr><td>آپدیت ضدقطعی با ZIP جدید (روش اصلی)</td><td class="cmd">bash /opt/dr247/deploy/safe-install.sh update "/root/Dr247 final project.zip"</td></tr>
    <tr><td>آپدیت بدون از دست رفتن داده (روش تعاملی)</td><td class="cmd">bash /root/easy-update.sh</td></tr>
    <tr><td>پاک‌سازی داده‌ها + نصب نسخهٔ جدید</td><td class="cmd">bash /root/fresh-start.sh</td></tr>
    <tr><td>پاک‌سازی ضدقطعی (بدون سؤال)</td><td class="cmd">FRESH_CONFIRM=y bash /opt/dr247/deploy/safe-install.sh fresh "/root/Dr247 final project.zip"</td></tr>
    <tr><td>نصب کامل از صفر (ضدقطعی)</td><td class="cmd">bash /opt/dr247/deploy/safe-install.sh apache</td></tr>
    <tr><td>بازسازی بدون فایل جدید</td><td class="cmd">bash /opt/dr247/deploy/update.sh</td></tr>
    <tr><td>پیشرفت نصب/آپدیت پس‌زمینه</td><td class="cmd">tail -f /var/log/dr247-install.log</td></tr>
    <tr><td>معاینهٔ کامل سلامت سایت</td><td class="cmd">bash /opt/dr247/deploy/status.sh</td></tr>
    <tr><td>تست سلامت فایل ZIP آپلودشده</td><td class="cmd">unzip -t "/root/Dr247 final project.zip" | tail -1</td></tr>
    <tr><td>ترمیم فایل‌های اسکریپت خراب (CRLF)</td><td class="cmd">sed -i 's/\\r$//' /opt/dr247/deploy/*.sh /opt/dr247/scripts/*.sh 2>/dev/null</td></tr>
    <tr><td>وضعیت سرویس سایت</td><td class="cmd">systemctl status dr247</td></tr>'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۸) پایانی ----------
old = '''    هر وقت نسخهٔ جدیدی از بستهٔ نهایی تحویل گرفتی، فقط بخش ۱ همین راهنما کافی است —
    و هر وقت خواستی همه‌چیز از نو و تمیز شروع شود، بخش‌های ۲ یا ۳.
    اگر خروجی اسکریپت‌ها پیام قرمز ✘ داد، همان خروجی را کامل کپی کن و بررسی شود؛ هیچ‌وقت خودت دستی فایل‌های سیستمی را بازنویسی نکن.'''
new = '''    هر وقت نسخهٔ جدیدی از بستهٔ نهایی تحویل گرفتی، فقط بخش ۱ همین راهنما کافی است —
    و هر وقت خواستی همه‌چیز از نو و تمیز شروع شود، بخش‌های ۲ یا ۳. نصب‌های طولانی را همیشه با <b>safe-install.sh</b> اجرا کن تا قطع‌شدن اتصال دیگر هیچ بلایی سر کارت نیاورد.
    اگر خروجی اسکریپت‌ها پیام قرمز ✘ داد، اول <code dir="ltr">status.sh</code> را بزن و کل خروجی را کپی کن و بفرست؛ هیچ‌وقت خودت دستی فایل‌های سیستمی را بازنویسی نکن.'''
assert old in txt; txt = txt.replace(old, new)

# ---------- ۹) پوشهٔ جلد — چیپ جدید ----------
old = '''    <div class="chip">ابزار: WinSCP</div>
  </div>'''
new = '''    <div class="chip">ابزار: WinSCP</div>
    <div class="chip">جدید: نصب ضدقطعی safe-install.sh</div>
  </div>'''
assert old in txt; txt = txt.replace(old, new)

open(SRC, "w", encoding="utf-8").write(txt)
print("update-fresh-guide.html updated:", len(txt), "bytes")
