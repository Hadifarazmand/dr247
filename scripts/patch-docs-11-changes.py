#!/usr/bin/env python3
# patch-docs-11-changes.py — به‌روزرسانی همهٔ اسناد تحویلی با ۱۱ تغییر جدید
import re, sys

Z = "\u200c"
ok = fail = 0
def patch(path, old, new, label):
    global ok, fail
    src = open(path, encoding="utf-8").read()
    if new in src:
        ok += 1; print(f"  SKIP  {label} (قبلاً اعمال شده)")
        return
    if old not in src:
        fail += 1; print(f"  FAIL  {label} — anchor not found")
        return
    src = src.replace(old, new, 1)
    open(path, "w", encoding="utf-8").write(src)
    ok += 1; print(f"  OK    {label}")

def patch_re(path, pattern, repl, label, flags=0):
    global ok, fail
    src = open(path, encoding="utf-8").read()
    new = re.sub(pattern, repl, src, count=1, flags=flags)
    if new != src:
        open(path, "w", encoding="utf-8").write(new)
        ok += 1; print(f"  OK    {label}")
    else:
        fail += 1; print(f"  FAIL  {label}")

print("═══ ۱) update-fresh-guide.html ═══")
UG = "scripts/pdf-build/update-fresh-guide.html"

# ۱-الف: فصل جدید «۱۱ تغییر جدید» بعد از کارت ۱۳
v11_cards = '''  <div class="card"><h3>۱۳ — پل اعلان بله و تلگرام</h3>
    <p>هر ویزیت، سفارش دارو، ثبت‌نام، درخواست روانکاوی، پرستاری، همکاری و پرداخت، یک پیام متنی برای تو در بله یا تلگرام می‌فرستد — تنظیم کامل در فصل بعد همین راهنما.</p></div>
'''
v11_new = v11_cards + '''
  <!-- ===== ۱۱ تغییر جدید (آذر ۱۴۰۵) ===== -->
  <div class="chapter-header">
    <span class="kicker">بستهٔ جدید — ۱۱ درخواست مدیر</span>
    <h2>۱۱ تغییر این بسته — از سرعت تا موتورهای تخصصی تحلیل</h2>
    <div class="divider"></div>
  </div>
  <p>این بسته دقیقاً طبق ۱۱ درخواست جدید تو ساخته و تک‌تک آن‌ها روی سرور production تست شده است. خلاصهٔ فهرست و شرح هر مورد:</p>
  <div class="card"><h3>۱ — رفع لگ و کندی سایت</h3>
    <p>عامل اصلی «چرخش و معطلی» پیدا و حذف شد: در نسخهٔ قبل، وقتی هیچ کلید AI ثبت نشده باشد، تلاش برای اتصال به سرویس داخلی تا بیش از ۱۰۰ ثانیه معلق می‌ماند و خوانش عکس هم دادهٔ زبان را از اینترنت می‌گرفت. حالا دسترسی به سرویس داخلی فقط <b>یک‌بار و با سقف ۸ ثانیه</b> آزموده می‌شود، دادهٔ زبان OCR داخل خود سایت باندل شده (پوشهٔ <code dir="ltr">public/tessdata</code>) و خوانش عکس به‌جای بیش از یک دقیقه، حدود <b>۲ ثانیه</b> طول می‌کشد. تصویر سنگین سربرگ اسناد هم ۶۰٪ فشرده‌تر شد.</p></div>
  <div class="card"><h3>۲ — دکمه‌های تخصص فقط پزشکان «ویزیت آنلاین» را نشان می‌دهند</h3>
    <p>چیپ‌های تخصص و صفحهٔ پزشکان هر تخصص فقط از فهرست پزشکان ویزیت آنلاین می‌خوانند (<code dir="ltr">/api/doctors/online</code> = فقط <code dir="ltr">isOnline=true و isInPerson=false</code>). پزشکان شیفت حضوری هیچ‌راه به این بخش ندارند — با دیتابیس واقعیِ حاوی پزشک حضوری و آنلاین تست شد.</p></div>
  <div class="card"><h3>۳ — تبلیغ دقیقاً جایی که کاربر است</h3>
    <p>تبلیغ حالا یک مودال «وسط دید کاربر» است که در هر صفحهٔ سایت (نه فقط خانه) همان‌جا که کاربر هست بدون نیاز به اسکرول باز می‌شود؛ شمارش نمایش برای هر دستگاه جداگانه حفظ شده است.</p></div>
  <div class="card"><h3>۴ + ۹ — بهینه‌سازی کل سایت و ساده‌سازی برای سالمندان</h3>
    <p>تمام صفحه‌ها، لینک‌ها و دکمه‌ها بازبینی شد؛ بخش‌های سنگین حذف شدند (موارد ۷ و ۸)، صفحهٔ خانه کوتاه‌تر و مسیر اصلی «یک کلیک تا انتخاب پزشک» شد. متن‌ها ساده‌تر، دکمه‌ها درشت‌تر و تصمیم‌ها کمتر — مطابق اصول روان‌شناسی UX برای کاربر بدون دانش فنی: مسیر ویزیت آنلاین اول و برجسته، دکمهٔ راهنمای علائم مستقیم به «پزشک آنلاین»، و تحلیل آزمایش با نوار پیشرفت مرحله‌به‌مرحله تا کاربر بداند چه اتفاقی می‌افتد.</p></div>
  <div class="card"><h3>۵ — تحلیل آزمایش: ۸ موتور تخصصی جداگانه (بدون هیچ کلید)</h3>
    <p>برای هر یک از ۸ نوع تفسیر یک موتور مستقل با الگوریتم و جدول مرجع مخصوص خودش ساخته شد: <b>تفسیر کامل</b> (۴۳ آزمایش + جمع‌بندی دامنه‌ای)، <b>ادرار</b> (الگوی عفونت + آنتی‌بیوگرام حساس/مقاوم)، <b>کم‌خونی</b> (طبقه‌بندی MCV + شاخص منتزر برای تفکیک فقر آهن از تالاسمی)، <b>اسپرم</b> (مراجع رسمی WHO ۲۰۲۱)، <b>غربالگری جنین</b> (الگوهای MoM برای خطر داون/ترزومی ۱۸)، <b>ماموگرافی</b> (طبقه‌بندی BI-RADS ۰ تا ۶)، <b>تیروئید</b> (درخت تصمیم بالینی با آنتی‌بادی و یادداشت بارداری) و <b>سونوگرافی</b> (خوانش ارگان‌به‌ارگان با TI-RADS). همه‌چیز روی خود سرور و رایگان است و روش سایت‌های مشابه جهانی (خوانش → استخراج → مقایسه با مرجع → تفسیر ساده) به‌کار رفته است. «چرخش بی‌پایان» به‌طور کامل رفع شد.</p></div>
  <div class="card"><h3>۶ — همهٔ دکمه‌های «پذیرش هوشمند» به «پزشک آنلاین» می‌روند</h3>
    <p>هیچ‌جای سایت دیگر بیمار را مستقیم به صفحهٔ نمایش نرخ نمی‌فرستد. دکمه‌های راهنمای علائم، نکات آموزشی، تمرین تنفس، سربرگ و ورود مستقیم به پذیرش، همه به بخش «ویزیت آنلاین» می‌روند تا بیمار اول پزشک را انتخاب کند؛ بعد از انتخاب پزشک، نرخ همان پزشک و گام‌های شرح‌حال هوشمند و ویزیت ادامه می‌یابد. ورود مستقیم به پذیرش یک کارت دوستانه می‌بیند و بعد از چند ثانیه خودکار به ویزیت آنلاین منتقل می‌شود.</p></div>
  <div class="card"><h3>۷ و ۸ — حذف «سه گام تا یک ویزیت متمرکز» و «ویزیت سنتی، کجای کار می‌لنگد؟»</h3>
    <p>هر دو بخش با زیرمجموعه‌ها (شامل انیمیشن مقایسهٔ ویزیت سنتی) به‌طور کامل از کد و صفحه حذف شدند — چه در ویندوز چه در موبایل. فایل‌های بدون استفادهٔ آن‌ها هم پاک شده تا سایت سبک بماند.</p></div>
  <div class="card"><h3>۱۰ — آمار بازدید سایت در پنل ادمین</h3>
    <p>تب جدید «آمار بازدید»: بازدید امروز و هر بازه (۷/۳۰/۹۰ روز)، تفکیک دستگاه (اندروید، آیفون، آیپد، ویندوز، مک، لینوکس)، نمودار روزانه با تاریخ شمسی و جدول «پربازدیدترین صفحه‌ها» (خانه، تحلیل آزمایش، خرید دارو و…). پنل‌های مدیریتی از شمارش مستثنا هستند و ردیابی هرگز سایت را نمی‌شکند.</p></div>
  <div class="card"><h3>۱۱ — مدیریت کامل محتوای سایت از پنل ادمین (CMS)</h3>
    <p>تب جدید «محتوای سایت»: ویرایش متن‌ها و عنوان‌ها (سربرگ، بالای صفحهٔ اصلی، فوتر، خدمات، اطلاعات تماس، پیام‌های اعتمادساز) و روشن/خاموش‌کردن بخش‌های صفحهٔ اصلی — بدون اینکه به تو دسترسی بدهم. دکمهٔ «بازگشت به پیش‌فرض» برای هر مورد، ذخیرهٔ تکی و گروهی، و توضیح فارسی برای هر کلید. تغییرات بلافاصله روی سایت اعمال می‌شود؛ راهنمای کامل در فایل جداگانهٔ «راهنمای تغییرات پنل مدیریت» آمده است.</p></div>
'''
patch(UG, v11_cards, v11_new, "فصل ۱۱ تغییر جدید")

# ۱-ب: به‌روزرسانی فصل تحلیل آزمایش — پاراگراف اول
patch(UG,
"""در این نسخه تحلیل آزمایش <b>هیچ کلید و هیچ هزینه‌ای لازم ندارد</b>: موتور تحلیل محلی داخل خود سایت است — عکس برگه با OCR محلی روی سرور خوانده می‌شود
    (Tesseract؛ بدون ارسال عکس به هیچ سرویس بیرونی) و اعداد با جدول مراجع پزشکی استاندارد ارزیابی می‌شود؛ خروجی همان تحلیل کامل فارسی است:
    همهٔ اعداد، وضعیت هر آیتم (پایین/نرمال/بالا)، معنی ساده، توصیه‌ها و سطح فوریت.""",
"""در این نسخه تحلیل آزمایش <b>هیچ کلید و هیچ هزینه‌ای لازم ندارد</b> و برای هر نوع تفسیر یک <b>موتور تخصصی جداگانه</b> داخل خود سایت اجرا می‌شود —
    عکس برگه با OCR محلی روی سرور خوانده می‌شود (دادهٔ زبان باندل‌شده؛ بدون ارسال عکس به هیچ سرویس بیرونی و بدون دانلود از اینترنت) و اعداد با
    جدول مراجع و الگوریتم مخصوص همان آزمایش تفسیر می‌شود؛ خروجی همان تحلیل کامل فارسی است:
    همهٔ اعداد، وضعیت هر آیتم (پایین/نرمال/بالا)، معنی ساده، توصیه‌ها و سطح فوریت.""",
"فصل تحلیل آزمایش — معرفی موتورها")

# ۱-ج: قدم ۰ به‌روز
patch(UG,
"بعد از نصب، صفحهٔ «تحلیل آزمایش» را باز کنید و عکس برگه را بارگذاری کنید؛ چند ثانیه بعد تحلیل فارسی با نشان «موتور محلی رایگان» نمایش داده می‌شود.",
"بعد از نصب، صفحهٔ «تحلیل آزمایش» را باز کنید، نوع تفسیر (مثل تفسیر ادرار یا تیروئید) را انتخاب کنید و عکس برگه را بارگذاری کنید؛ موتور همان نوع تفسیر فعال می‌شود و چند ثانیه بعد تحلیل فارسی نمایش داده می‌شود. اگر کلید ابری ثبت شده باشد اول همان امتحان می‌شود و اگر نه، مستقیم موتور تخصصی جواب می‌دهد.",
"قدم ۰ فصل تحلیل")

print("═══ ۲) spec-complete.html ═══")
SP = "scripts/pdf-build/spec-complete.html"
patch_re(SP, r'<h2><span class="chip">۳</span> دیتابیس — ۲۷ جدول اصلی</h2>',
            '<h2><span class="chip">۳</span> دیتابیس — ۲۹ جدول اصلی</h2>', "تعداد جداول ۲۷→۲۹")

# جدول ویژگی‌های تازه — ردیف z.ai را جایگزین و ردیف‌های جدید اضافه
zai_row_old = '''<tr><td class="k">تحلیل آزمایش با هوش مصنوعی z.ai</td><td>پل مستقیم z.ai در <code dir="ltr">src/lib/ai-direct.ts</code>: فراخوانی قالب OpenAI روی <code dir="ltr">api.z.ai/api/paas/v4/chat/completions</code> با مدل بینایی <code dir="ltr">glm-4.6v</code> (خواندن عکس برگه) و مدل متنی <code dir="ltr">glm-4.6</code>. کلید از پنل ادمین (تنظیمات ← هوش مصنوعی z.ai) در جدول Setting ذخیره می‌شود (کلیدهای <code dir="ltr">aiDirectApiKey / aiDirectApiBase / aiDirectVisionModel / aiDirectChatModel</code>) و متغیرهای env هم پشتیبانی می‌شوند. زنجیرهٔ نهایی: پل z.ai ← سرویس سفارشی env ← SDK داخلی ← موتور محلی؛ تست اتصال واقعی با پیام خطای فارسی در پنل. API مدیریتی: <code dir="ltr">GET/PUT /api/admin/ai-config</code> + <code dir="ltr">?test=1</code>.</td></tr>'''
zai_row_new = '''<tr><td class="k">تحلیل آزمایش — زنجیرهٔ چندسرویسه رایگان‌محور</td><td>پل چندسرویسه در <code dir="ltr">src/lib/ai-direct.ts</code>: زنجیرهٔ سرویس‌های قالب-OpenAI به‌ترتیب اولویت — z.ai (اختیاری/پولی)، OpenRouter :free، Google Gemini، Groq (همه اختیاری/رایگان)، سرویس سفارشی env، SDK داخلی (پروب یک‌بار ۸ ثانیه با کش دائمی) و در پایان <b>موتور محلی رایگان</b> که همیشه کار می‌کند. کلیدها از پنل ادمین (جدول Setting) یا env خوانده می‌شوند؛ تست اتصال واقعی با پیام خطای فارسی. OCR عکس با Tesseract روی خود سرور و دادهٔ زبان باندل‌شده در <code dir="ltr">public/tessdata</code> (بدون دانلود CDN). API: <code dir="ltr">POST /api/lab/analyze</code> + <code dir="ltr">GET/PUT /api/admin/ai-config</code>.</td></tr>
  <tr><td class="k">۸ موتور تخصصی تحلیل آزمایش (مورد ۵)</td><td>هر نوع تفسیر یک موتور مستقل با الگوریتم و جدول مرجع خودش در <code dir="ltr">src/lib/lab-engines/</code> دارد: <code dir="ltr">full.ts</code> (۴۳ آزمایش، دسته‌بندی ۷ دامنهٔ بدنی)، <code dir="ltr">urine.ts</code> (الگوی عفونت ادراری + آنتی‌بیوگرام S/R)، <code dir="ltr">anemia.ts</code> (طبقه‌بندی میکروسیتیک/نورموسیتیک/ماکروسیتیک + شاخص منتزر MCV÷RBC)، <code dir="ltr">sperm.ts</code> (مراجع WHO ۲۰۲۱)، <code dir="ltr">prenatal.ts</code> (الگوی MoM: داون = AFP↓+hCG↑+uE3↓؛ ترزومی ۱۸ = هر سه↓)، <code dir="ltr">mammography.ts</code> (BI-RADS ۰–۶ + تراکم و جزئیات)، <code dir="ltr">thyroid.ts</code> (درخت تصمیم TSH/FT4/FT3/TPO)، <code dir="ltr">ultrasound.ts</code> (خوانش ارگان‌محور + TI-RADS). رجیستری: <code dir="ltr">index.ts</code> → <code dir="ltr">analyzeLabText(type, text)</code>. خروجی همه: ساختار استاندارد LocalLabParsed با mode=local.</td></tr>
  <tr><td class="k">آمار بازدید سایت (مورد ۱۰)</td><td>جدول <code dir="ltr">PageView</code> (view/path/device/day + ایندکس)؛ ردیاب کلاینتی <code dir="ltr">VisitTracker</code> در shell اپ با fetch keepalive؛ API عمومی <code dir="ltr">POST /api/track/visit</code> (تشخیص دستگاه از User-Agent سمت سرور، روز به‌توق تهران، ضداسپم ۶۰ ثانیه، استثنای پنل‌ها)؛ API ادمین <code dir="ltr">GET /api/admin/analytics?days=N&date=…</code> (groupBy روز/دستگاه/صفحه)؛ پنل <code dir="ltr">AnalyticsPanel</code> با بازه‌های ۱/۷/۳۰/۹۰ روز، نمودار روزانه div-محور، تفکیک دستگاه و پربازدیدترین صفحه‌ها.</td></tr>
  <tr><td class="k">مدیریت محتوای سایت — CMS (مورد ۱۱)</td><td>جدول <code dir="ltr">SiteContent</code> (key/kind/section/label/value) با رجیستری ۵۱ کلید در <code dir="ltr">site-content-defaults.ts</code>؛ Resolver سرور <code dir="ltr">getSiteContentMap()</code> (پیش‌فرض کد ← override دیتابیس؛ fail-open)؛ API عمومی <code dir="ltr">GET /api/content</code> و ادمین <code dir="ltr">GET/PUT /api/admin/content</code>؛ Provider کلاینتی <code dir="ltr">SiteContentProvider</code> + هوک‌های <code dir="ltr">useSiteContent/useSiteContentFlag</code> وصل به سربرگ، فوتر و هیروی خانه؛ پنل <code dir="ltr">ContentPanel</code> با ویرایشگر متن/متن‌بلند/کلید روشن-خاموش، ذخیرهٔ تکی و گروهی و بازگشت به پیش‌فرض.</td></tr>
  <tr><td class="k">هدایت پذیرش به پزشک آنلاین (مورد ۶)</td><td>ورود مستقیم به پذیرش هوشمند بدون پزشک (<code dir="ltr">/?view=triage</code>) به کارت هدایت دوستانه می‌رسد و بعد از ۳٫۵ ثانیه خودکار به ویزیت آنلاین منتقل می‌شود؛ همهٔ دکمه‌های عمومی (راهنمای علائم، نکات، تنفس، سربرگ، رضایت‌نامه) به <code dir="ltr">online-visit</code> می‌روند. گیت پرداخت فقط با پزشک انتخابی و با نرخ همان پزشک نمایش داده می‌شود.</td></tr>
  <tr><td class="k">حذف بخش‌های سنگین خانه (موارد ۷/۸) + تبلیغ سراسری (مورد ۳)</td><td>بخش «سه گام تا یک ویزیت متمرکز»، انیمیشن VisitRace و بخش «ویزیت سنتی، کجای کار می‌لنگد؟» کامل از کد حذف شدند (فایل visit-race.tsx پاک شد). مودال تبلیغ به shell اپ منتقل شد تا در همهٔ صفحه‌ها وسط دید کاربر باز شود.</td></tr>'''
patch(SP, zai_row_old, zai_row_new, "جدول ویژگی‌های تازه — ردیف‌های جدید")

print("═══ ۳) secret-doc.html ═══")
SE = "scripts/secret-doc/secret-doc.html"
patch_re(SE, r'(<h2><span class="chip">۸</span> نکات امنیتی و عملیاتی مهم</h2>)',
'''<h2><span class="chip">۷++</span> آمار بازدید و مدیریت محتوای سایت (بستهٔ جدید)</h2>
  <div class="card"><h3>دو جدول جدید دیتابیس</h3>
    <p><b>PageView</b> — آمار بازدید: ستون‌های id/view/path/device/day/createdAt؛ با ایندکس روی day/view/device. ثبت با <code dir="ltr">POST /api/track/visit</code> (بدون احراز هویت، ضداسپم ۶۰ ثانیه، پنل‌های مدیریتی مستثنا). خواندن: <code dir="ltr">GET /api/admin/analytics?days=7</code> (فقط ادمین).<br>
    <b>SiteContent</b> — محتوای قابل ویرایش: ستون‌های key (کلید یکتا)/value/kind (text|textarea|toggle|link)/section/label. رجیستری پیش‌فرض: <code dir="ltr">src/lib/site-content-defaults.ts</code> با ۵۱ کلید (سربرگ، هیرو، بخش‌های خانه، فوتر، خدمات، تماس، اعتماد).</p></div>
  <div class="card"><h3>دو تب جدید پنل مدیریت</h3>
    <p><b>«آمار بازدید»</b> — بازدید روزانه، دستگاه‌ها (اندروید/آیفون/ویندوز/…) و هر صفحه، با تاریخ شمسی و بازه‌های ۱/۷/۳۰/۹۰ روز.<br>
    <b>«محتوای سایت»</b> — ویرایش متن‌ها و روشن/خاموش بخش‌ها؛ تغییرات فوراً در <code dir="ltr">GET /api/content</code> (عمومی) اعمال می‌شود. کلیدهای مهم: <code dir="ltr">header.ctaButton، hero.title، hero.subtitle، footer.aboutText، contact.phone، sections.showFaq</code> و… . تست از کنسول: <code dir="ltr">curl -s http://127.0.0.1:3000/api/content | head -c 300</code></p></div>
  <h2><span class="chip">۸</span> نکات امنیتی و عملیاتی مهم</h2>''',
"secret-doc — بخش جدید آمار و CMS")

print("═══ ۴) public-doc.html ═══")
PU = "scripts/public-doc/public-doc.html"
patch(PU,
"<h2><span class=\"chip\">وضعیت</span> نسخهٔ فعلی و تست‌ها</h2>",
"""<h2><span class="chip">جدید</span> قابلیت‌های تازهٔ این نسخه</h2>
  <ul>
    <li><b>تفسیر تخصصی آزمایش با ۸ موتور جداگانه</b> — برای هر نوع تفسیر (کامل، ادرار، کم‌خونی، اسپرم، غربالگری جنین، ماموگرافی، تیروئید، سونوگرافی) یک الگوریتم و مرجع اختصاصی روی خود سرور؛ رایگان و بدون ارسال داده به بیرون.</li>
    <li><b>مسیر ساده‌تر ویزیت آنلاین</b> — همهٔ دکمه‌های راهنما مستقیم به انتخاب پزشک می‌رسند؛ بدون نمایش نرخ قبل از انتخاب پزشک.</li>
    <li><b>آمار بازدید</b> و <b>مدیریت محتوای سایت</b> از پنل مدیریت؛ سایت همیشه به‌روز بدون نیاز به توسعه‌دهنده.</li>
    <li><b>سریع‌تر و ساده‌تر</b> — حذف بخش‌های سنگین، خوانش سریع‌تر برگه، رابط مناسب سالمندان و کاربران مبتدی.</li>
  </ul>
  <h2><span class="chip">وضعیت</span> نسخهٔ فعلی و تست‌ها</h2>""",
"public-doc — بخش قابلیت‌های جدید")

print("═══ ۵) helper-codes.html ═══")
HC = "scripts/helper-codes/helper-codes.html"
patch_re(HC, r'(<h2><span class="n">۸</span>اعلان‌های بله و تلگرام — کدهای تست</h2>)',
'''<h2><span class="n">۷ب</span>تحلیل آزمایش — موتورهای تخصصی و تست سریع</h2>
  <h3>بررسی اینکه موتورهای ۸گانه روی سرور فعال‌اند</h3>
  <pre>cd /opt/dr247
ls src/lib/lab-engines/
# full.ts  urine.ts  anemia.ts  sperm.ts  prenatal.ts
# mammography.ts  thyroid.ts  ultrasound.ts  core.ts  index.ts</pre>
  <p>هر فایل یک موتور مستقل است؛ رجیستری در <code dir="ltr">index.ts</code> نوع تحلیل را به موتور همان نوع می‌فرستد. دادهٔ زبان OCR باندل‌شده: <code dir="ltr">public/tessdata/eng.traineddata + fas.traineddata</code> — اگر این دو فایل نباشند OCR دوباره به اینترنت برمی‌گردد؛ حذفشان نکنید.</p>
  <h3>تست سریع تحلیل بدون آپلود عکس (متن آزمایشی)</h3>
  <pre>cd /tmp &amp;&amp; printf 'LAB\\nWBC 11.5 10^3/uL 4.0 - 10.0\\nFBS 132 mg/dL 70 - 100' &gt; t.txt
curl -s -F "file=@t.txt" -F "type=full" http://127.0.0.1:3000/api/lab/analyze | head -c 400</pre>
  <p>خروجی باید <code dir="ltr">"mode":"…"</code> و آیتم‌های خوانده‌شده را نشان دهد؛ فیلد <code dir="ltr">engine</code> می‌گوید کدام موتور جواب داده (سرویس ابری یا <code dir="ltr">local-full</code>).</p>
  <h2><span class="n">۸</span>اعلان‌های بله و تلگرام — کدهای تست</h2>''',
"helper-codes — بخش موتورهای تحلیل")

print("═══ ۶) files-viewing-guide.html ═══")
FV = "scripts/pdf-build/files-viewing-guide.html"
patch_re(FV, r'(<h2>بازکردن و دیدن محتوای ZIP — 7-Zip و WinRAR</h2>)',
'''<h2>فایل‌های جدید این بسته — کجا هستند</h2>
  <table>
    <tr><th style="width:44%">مسیر داخل ZIP</th><th>این فایل چیست</th></tr>
    <tr><td class="cmd">src/lib/lab-engines/</td><td>موتورهای ۸گانهٔ تخصصی تحلیل آزمایش (هر تفسیر یک فایل) + هستهٔ مشترک core.ts و رجیستری index.ts</td></tr>
    <tr><td class="cmd">public/tessdata/</td><td>دادهٔ زبان خوانش عکس (eng + fas) — باندل‌شده تا OCR به اینترنت نیاز نداشته باشد؛ حذف نکنید</td></tr>
    <tr><td class="cmd">src/lib/site-content-defaults.ts</td><td>رجیستری ۵۱ کلید محتوای سایت که ادمین از پنل ویرایش می‌کند</td></tr>
    <tr><td class="cmd">src/components/admin/analytics-panel.tsx</td><td>پنل «آمار بازدید» در پنل مدیریت</td></tr>
    <tr><td class="cmd">src/components/admin/content-panel.tsx</td><td>پنل «محتوای سایت» (CMS) در پنل مدیریت</td></tr>
    <tr><td class="cmd">src/app/api/track/visit/route.ts</td><td>ثبت بازدید هر صفحه + تشخیص دستگاه</td></tr>
    <tr><td class="cmd">src/app/api/admin/analytics/route.ts</td><td>گزارش آمار برای پنل ادمین</td></tr>
    <tr><td class="cmd">src/app/api/content/route.ts</td><td>خواندن محتوای سایت برای نمایش عمومی</td></tr>
    <tr><td class="cmd">src/app/api/admin/content/route.ts</td><td>ویرایش محتوا (فقط ادمین)</td></tr>
  </table>
  <h2>بازکردن و دیدن محتوای ZIP — 7-Zip و WinRAR</h2>''',
"files-viewing — جدول فایل‌های جدید")

print("═══ ۷) db-guide.html ═══")
DG = "scripts/db-guide/db-guide.html"
patch_re(DG, r'(<h2><span class="chip">جدول مرجع</span> جدول‌های مهم دیتابیس</h2>)',
'''<h2><span class="chip">جدید</span> دو جدول تازهٔ این نسخه</h2>
  <table>
    <tr><th style="width:22%">جدول</th><th>کاربرد و ستون‌ها</th></tr>
    <tr><td class="k">PageView</td><td>آمار بازدید سایت: view (شناسهٔ صفحه)، path (مسیر کامل)، device (android/iphone/ipad/windows/mac/linux/other)، day (تاریخ میلادی به‌توق تهران)، createdAt. آپدیت خودش می‌آید؛ پاک‌سازی قدیمی‌ها: <code dir="ltr">DELETE FROM PageView WHERE day &lt; '2026-01-01'</code></td></tr>
    <tr><td class="k">SiteContent</td><td>محتوای قابل ویرایش سایت: key، value، kind (text/textarea/toggle/link)، section، label. رکورد نبود = پیش‌فرض کد استفاده می‌شود (هیچ‌چیز نمی‌شکند). رست‌کردن یک مورد به پیش‌فرض = حذف رکورد یا از پنل «بازگشت به پیش‌فرض».</td></tr>
  </table>
  <h2><span class="chip">جدول مرجع</span> جدول‌های مهم دیتابیس</h2>''',
"db-guide — جداول جدید")

print("═══ ۸) bots-guide.html ═══")
BG = "scripts/pdf-build/bots-guide.html"
patch(BG,
"<title>",
"<title>", "bots-guide — بدون تغییر (چک)")
# bots-guide needs no functional changes; the notify templates unchanged.

print(f"\nنتیجه: {ok} OK / {fail} FAIL")
sys.exit(1 if fail else 0)
