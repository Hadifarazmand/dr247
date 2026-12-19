#!/usr/bin/env python3
# patch-helper-codes-free-ai.py — بازسازی بخش‌های گم‌شده + بخش تحلیل رایگان آزمایش
import re

P = "/home/z/my-project/scripts/helper-codes/helper-codes.html"
s = open(P, encoding="utf-8").read()
n = 0

def rep(old, new):
    global s, n
    if old in s:
        s = s.replace(old, new, 1)
        n += 1
    else:
        print("!! NOT FOUND:", old[:100])

# ---------- ۱) نام بسته در پانوشت ----------
rep("همراه بستهٔ Dr247 final project", "همراه بستهٔ Final Dr247 File")

# ---------- ۲) بخش ۸ — getMe + App Password ----------
rep('''<div class="codecard"><div class="bar"><span class="ttl">بله — getUpdates</span><button class="copybtn">کپی</button></div>
<pre>https://tapi.bale.ai/botTOKEN/getUpdates</pre></div>''',
'''<div class="codecard"><div class="bar"><span class="ttl">بله — getMe (تست اعتبار توکن ربات)</span><button class="copybtn">کپی</button></div>
<pre>https://tapi.bale.ai/botTOKEN/getMe</pre></div>
<div class="codecard"><div class="bar"><span class="ttl">بله — getUpdates (گرفتن شناسهٔ چت)</span><button class="copybtn">کپی</button></div>
<pre>https://tapi.bale.ai/botTOKEN/getUpdates</pre></div>''')

rep('''<pre>curl -s -X POST "https://tapi.bale.ai/botTOKEN/sendMessage" -H "Content-Type: application/json" -d '{"chat_id":"CHAT_ID","text":"تست ارسال از سرور دکتر۲۴۷"}'</pre></div>''',
'''<pre>curl -s -X POST "https://tapi.bale.ai/botTOKEN/sendMessage" -H "Content-Type: application/json" -d '{"chat_id":"CHAT_ID","text":"تست ارسال از سرور دکتر۲۴۷"}'</pre></div>

<h3>ایمیل اعلان‌ها — پیش‌زمینهٔ رمز برنامه (App Password)</h3>
<div class="warn"><span class="t">App Password چیست؟</span>
برای Gmail ابتدا در حساب گوگل «اعتبارسنجی دومرحله‌ای» را روشن کن، بعد در <code dir="ltr">myaccount.google.com/apppasswords</code> یک رمز ۱۶-کاراکتری بساز و همان را در پنل مدیریت ← تنظیمات ← کارت «اعلان‌های ایمیلی» در کادر رمز بگذار (رمز اصلی Gmail را هرگز وارد نکن). راهنمای کامل: PDF «راهنمای پیام بله/تلگرام/ایمیل».</div>''')

# ---------- ۳) بخش ۹ — سه ردیف تازه ----------
rep('''  <tr><td class="k">پیگیری مشاوره</td><td>مراجع کد <code>PSY-XXXXXX</code> را در صفحهٔ «پیگیری پرونده» وارد می‌کند: وضعیت + نام مشاور + دکمهٔ پیوستن به تماس صوتی + لینک گوگل‌میت</td></tr>
</table>''',
'''  <tr><td class="k">پیگیری مشاوره</td><td>مراجع کد <code>PSY-XXXXXX</code> را در صفحهٔ «پیگیری پرونده» وارد می‌کند: وضعیت + نام مشاور + دکمهٔ پیوستن به تماس صوتی + لینک گوگل‌میت</td></tr>
  <tr><td class="k">پنل روانشناس — مسیر کوتاه</td><td><code>https://dr247.ir/?view=psych</code> همان پنل <code>?view=pb8qs</code> است (هر دو مسیر مخفی کار می‌کنند)</td></tr>
  <tr><td class="k">تاریخچهٔ تغییر رمزها</td><td>پنل مدیریت ← تب «کاربران سایت» ← کلیک روی نام هر شخص — رخدادهای <code dir="ltr">CredentialEvent</code> با مقدار قدیمی/جدید و IP و زمان (سقف ۵۰۰ رخداد آخر)</td></tr>
  <tr><td class="k">تحلیل آزمایش با هوش مصنوعی</td><td>پیش‌فرض «موتور محلی رایگان» — بدون هیچ کلیدی روی خود سرور (بخش ۱۱). اختیاری: کلید رایگان OpenRouter/Gemini/Groq از پنل مدیریت ← تنظیمات ← کارت «هوش مصنوعی — تحلیل آزمایش‌ها»</td></tr>
</table>''')

# ---------- ۴) بخش ۱۱ تازه — تحلیل آزمایش رایگان ----------
rep('''<!-- ============ ۱۰ — چک‌لیست بعد از هر آپدیت ============ -->''',
'''<!-- ============ ۱۱ — تحلیل آزمایش رایگان ============ -->
<h2><span class="n">۱۱</span>تحلیل آزمایش با هوش مصنوعی — رایگان و بدون کلید</h2>

<p>تحلیل آزمایش در این نسخه <b>بدون هیچ کلید و هیچ هزینه‌ای کار می‌کند</b>: عکس برگه با OCR محلی روی خود سرور خوانده می‌شود (Tesseract؛ برگه از سرور خارج نمی‌شود) و اعداد با جدول مراجع پزشکی ارزیابی و به فارسی تفسیر می‌شود (وضعیت پایین/نرمال/بالا، معنی هر آیتم، توصیه و سطح فوریت). اگر هر وقت کلید سرویس ابری هم ثبت شود (رایگان: OpenRouter / Gemini / Groq — یا پولی: z.ai)، سایت اول سرویس ابری را امتحان می‌کند و اگر جواب نداد خودکار به موتور محلی برمی‌گردد؛ تحلیل هیچ‌وقت از کار نمی‌افتد.</p>

<div class="codecard"><div class="bar"><span class="ttl">وضعیت زندهٔ زنجیرهٔ تحلیل (در کنسول WinSCP)</span><button class="copybtn">کپی</button></div>
<pre>curl -s "https://dr247.ir/api/ai-status?probe=1"</pre></div>

<div class="codecard"><div class="bar"><span class="ttl">ثبت کلید رایگان از سرور (بدون پنل — مثال OpenRouter)</span><button class="copybtn">کپی</button></div>
<pre>grep -q '^OPENROUTER_API_KEY=' /opt/dr247/deploy/.env || echo 'OPENROUTER_API_KEY=sk-or-v1-....' >> /opt/dr247/deploy/.env
grep -q '^OPENROUTER_API_KEY=' /etc/dr247.env || echo 'OPENROUTER_API_KEY=sk-or-v1-....' >> /etc/dr247.env
systemctl restart dr247 && echo OK</pre></div>

<div class="warn"><span class="t">مقدار کلید</span>
در کد بالا مقدار <code dir="ltr">sk-or-v1-....</code> را با کلید واقعی خودت عوض کن (کلید Gemini با <code dir="ltr">AIza</code> و کلید Groq با <code dir="ltr">gsk_</code> شروع می‌شود؛ نام متغیر به‌ترتیب <code dir="ltr">GEMINI_API_KEY</code> و <code dir="ltr">GROQ_API_KEY</code> است). راحت‌ترین راه ثبت کلید، پنل مدیریت ← تنظیمات ← کارت «هوش مصنوعی — تحلیل آزمایش‌ها» است؛ آن‌جا هم دکمهٔ «تست اتصال واقعی» و هم وضعیت هر چهار سرویس را می‌بینی.</div>

<!-- ============ ۱۰ — چک‌لیست بعد از هر آپدیت ============ -->''')

# ---------- ۵) چک‌لیست — تست تحلیل ----------
rep('''  <li><b class="t">تست تماس</b> — با دو دستگاه یک تماس تصویری آزمایشی بگیر.</li>''',
'''  <li><b class="t">تست تماس</b> — با دو دستگاه یک تماس تصویری آزمایشی بگیر.</li>
  <li><b class="t">تست تحلیل آزمایش</b> — در صفحهٔ «تحلیل آزمایش» یک عکس برگهٔ واقعی بارگذاری کن؛ تحلیل کامل فارسی بیاید (بدون کلید با نشان «موتور محلی رایگان»).</li>''')

open(P, "w", encoding="utf-8").write(s)
print(f"helper-codes: {n} جایگزینی انجام شد")

# بررسی کلیدهای مورد انتظار
for k in ["Final Dr247 File", "CredentialEvent", "?view=psych", "App Password", "getMe", "ادمیندر247".replace("ندر","ndr"), "hesabdardr247", "setup-coturn.sh", "safe-install.sh", "تحلیل آزمایش با هوش مصنوعی"]:
    if k not in s:
        print("  STILL MISSING:", k)
print("کلیدها چک شد")
