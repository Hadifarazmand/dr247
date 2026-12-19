#!/usr/bin/env python3
# build-github-doc.py — ساخت سند «آموزش آپلود در گیتهاب» (خواست ۱۱ کاربر) با اسکرین‌شات‌های سایت
import base64, io, os
from PIL import Image

ROOT = "/home/z/my-project"
SHOTS = f"{ROOT}/download/site-shots"
OUT = f"{ROOT}/scripts/pdf-build/github-guide.html"

def img_b64(name, width=1000, quality=68, crop_top=None):
    """اسکرین‌شات را به JPEG کم‌حجم فشرده و base64 می‌کند
    crop_top: فقط N پیکسل بالای تصویر (برای عکس‌های تمام‌صفحهٔ خیلی بلند)"""
    im = Image.open(f"{SHOTS}/{name}").convert("RGB")
    w, h = im.size
    if crop_top:
        im = im.crop((0, 0, w, min(h, crop_top)))
        w, h = im.size
    if w > width * 2:  # retina — نصف کن
        im = im.resize((w // 2, h // 2), Image.LANCZOS)
    if im.size[0] > width:
        r = width / im.size[0]
        im = im.resize((width, int(im.size[1] * r)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality, optimize=True)
    return base64.b64encode(buf.getvalue()).decode(), im.size

shots = {}
for key, fname, w, crop in [
    ("home", "01-home-hero.png", 1050, None),   # شات تمیز هیرو (viewport کامل)
    ("dark", "02-home-dark.png", 1000, None),
    ("lab", "03-lab-hub.png", 1000, None),
    ("mobile", "08-mobile-home.png", 420, None),
    ("admin", "06-admin-analytics.png", 1050, None),
    ("cms", "07-admin-content.png", 1050, None),
    ("english", "09-home-english.png", 1000, None),
]:
    shots[key], _ = img_b64(fname, w, crop_top=crop)
    print(key, len(shots[key]) // 1024, "KB")

CSS_HEAD = open(f"{ROOT}/scripts/pdf-build/update-fresh-guide.html", encoding="utf-8").read()
# استایل مشترک: از فایل راهنما فقط بخش <style> و اسکلت کلاس‌ها را برمی‌داریم
style_start = CSS_HEAD.find("<style>")
style_end = CSS_HEAD.find("</style>") + len("</style>")
STYLE = CSS_HEAD[style_start:style_end]
# اضافه‌کردن استایل تصاویر سند
STYLE = STYLE.replace("</style>", """
/* ===== استایل تصاویر و گالری سند گیتهاب ===== */
.shot{ width:100%; border-radius:14px; border:1px solid #dbe7e4; box-shadow:0 8px 26px -12px rgba(15,23,42,.35);
  display:block; margin:10px auto 4px; }
.shot-mobile{ width:44%; }
.shot-cap{ text-align:center; font-size:10.5px; color:#5b7470; margin:0 0 14px; }
.gallery{ display:flex; gap:14px; align-items:flex-start; justify-content:center; flex-wrap:wrap; }
.gallery .col{ width:48.5%; }
.shot-half{ width:100%; border-radius:12px; border:1px solid #dbe7e4; display:block; }
.check{ list-style:none; padding:0; margin:6px 0; }
.check li{ padding-right:26px; position:relative; margin-bottom:7px; }
.check li::before{ content:"✔"; position:absolute; right:0; top:0; color:#0f9d86; font-weight:900; }
.gitbox{ background:#0d1526; color:#d6e6f5; border-radius:12px; padding:14px 18px; font-family:'Vazirmatn';
  direction:ltr; text-align:left; font-size:11.5px; line-height:1.9; overflow-x:auto; white-space:pre; margin:8px 0 14px; }
.gitbox .c{ color:#7fa8c9; }
.badge-row{ display:flex; gap:8px; flex-wrap:wrap; margin:6px 0 14px; }
.badge-row span{ background:#eef7f5; border:1px solid #cfe7e2; color:#0f766e; border-radius:8px; padding:3px 12px; font-size:11px; font-weight:700; }
</style>""")

html = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>آموزش کامل آپلود پروژه در گیتهاب — دکتر ۲۴۷</title>
{STYLE}
</head>
<body>

<!-- ================= COVER ================= -->
<div class="cover">
  <div class="badge">آموزش گام‌به‌گام • به‌همراه تصاویر واقعی از محیط سایت</div>
  <div class="logo">دکتر <span>۲۴۷</span></div>
  <div class="doc-title">آموزش آپلود پروژه در گیتهاب<br>معرفی عمومی محصول به دنیا</div>
  <div class="doc-sub">از ساخت حساب و ساخت مخزن تا آپلود کد، نوشتن README حرفه‌ای دوزبانه با تصاویر،
  انتخاب تاپیک‌ها و لایسنس و بهترین روش‌های معرفی پروژه‌های سلامت مشابه — همه در یک فایل</div>
  <div class="chips">
    <div class="chip">ساخت حساب</div>
    <div class="chip">ساخت مخزن</div>
    <div class="chip">آپلود کد</div>
    <div class="chip">README دوزبانه</div>
    <div class="chip">لایسنس و تاپیک</div>
    <div class="chip">پروژه‌های مشابه</div>
  </div>
  <div class="foot">مخصوص مدیر سامانهٔ دکتر۲۴۷ (H.F) — نسخهٔ ۱٫۰ | <b>dr247.ir</b> + <b>github.com</b></div>
</div>

<!-- ================= CONTENT ================= -->
<div class="main-content">

  <!-- فصل ۰ -->
  <div class="chapter-header">
    <span class="kicker">فصل ۰</span>
    <h2>چرا گیتهاب برای این پروژه طلاست؟</h2>
    <div class="divider"></div>
  </div>
  <p>گیتهاب بزرگ‌ترین آرشیو کد دنیا و «ویترین رزومهٔ» هر برنامه‌نویس است. وقتی پروژهٔ دکتر۲۴۷ آن‌جا عمومی شود:</p>
  <ul class="check">
    <li><b>رزومهٔ قابل‌اثبات:</b> به‌جای ادعای «یک سایت ساختم»، لینکی داری که هر کارفرما یا استادی می‌تواند کد، ساختار و کیفیت کارت را ببیند — برای پروژهٔ پایان‌ترم، لینک گیتهاب در CV چند برابر ارزش دارد.</li>
    <li><b>اعتبار بین‌المللی:</b> پروژه‌های تله‌مدیسین متن‌باز در گیتهاب جامعهٔ فعال دارند؛ مخزن تو هم دیده می‌شود و بازخورد می‌گیری.</li>
    <li><b>بک‌لینک برای همهٔ معرفی‌ها:</b> هر جا محصول را معرفی می‌کنی (زومیت، Product Hunt، هکرنیوز…) باید یک لینک معتبر داشته باشی — گیتهاب همان لینک است.</li>
    <li><b>نسخه‌بندی و امنیت:</b> هر تغییر تاریخ‌دار ذخیره می‌شود؛ اگر روزی چیزی خراب شد، نسخهٔ سالم همیشه هست.</li>
  </ul>
  <div class="warn"><span class="t">نکتهٔ امنیتی حیاتی — قبل از هر چیز بخوان:</span>
    در مخزن عمومی <b>هیچ‌کدام از این‌ها نباید باشد:</b> رمزهای پنل‌ها (admindr247 و حسابدار)، کلیدهای API (z.ai/OpenRouter/Gemini/Groq)، فایل <code dir="ltr">.env</code> ریشه، فایل <code dir="ltr">db/.keys.json</code>، فایل محرمانهٔ پروژه و دیتابیس واقعی بیماران. در فصل ۵ یاد می‌گیری با <code dir="ltr">.gitignore</code> همهٔ این‌ها را از آپلود دور نگه داری. اگر روزی اشتباهاً رمزی آپلود شد، فوراً آن رمز را عوض کن و از تاریخچه پاکش کن.</div>

  <!-- فصل ۱ -->
  <div class="chapter-header">
    <span class="kicker">فصل ۱</span>
    <h2>آماده‌سازی پروژه برای انتشار عمومی</h2>
    <div class="divider"></div>
  </div>
  <p>قبل از آپلود، بستهٔ «Final Dr247 File» را باز کن (همان که روی سرور نصب کردی) و این ۳ کار را در آن انجام بده:</p>
  <div class="steps">
    <div class="step"><span class="h">۱ — فایل .gitignore بساز</span>
      <p>در ریشهٔ پروژه یک فایل به نام <code dir="ltr">.gitignore</code> بساز (با Notepad — بدون پسوند) و این خط‌ها را داخلش بگذار. این فایل یعنی «این‌ها را هرگز به گیتهاب نفرست»:</p>
      <div class="gitbox"># --- secrets ---
.env
deploy/.env
db/.keys.json
*.pem
*.key

# --- data & build ---
db/
!db/.gitkeep
backups/
node_modules/
.next/
dev.log
*.log

# --- private docs ---
*محرمانه*
Final Dr247 File.zip
</div></div>
    <div class="step"><span class="h">۲ — یک README.md حرفه‌ای بساز</span>
      <p>فایل <code dir="ltr">README.md</code> اولین چیزی است که هر بازدیدکننده می‌بیند. در فصل ۴ الگوی کامل آمادهٔ دوزبانه را می‌بینی — کپی کن و جاهای خالی را پر کن.</p></div>
    <div class="step"><span class="h">۳ — لایسنس MIT اضافه کن</span>
      <p>فایلی به نام <code dir="ltr">LICENSE</code> بساز و متن استاندارد لایسنس MIT را در آن بگذار (از گیتهاب هنگام ساخت مخزن هم می‌توانی انتخابش کنی). لایسنس مشخص می‌کند دیگران با چه اجازه‌ای می‌توانند کد را ببینند و استفاده کنند؛ برای رزومه، مخزنِ دارای لایسنس حرفه‌ای‌تر است.</p></div>
  </div>

  <!-- فصل ۲ -->
  <div class="chapter-header">
    <span class="kicker">فصل ۲</span>
    <h2>ساخت حساب و مخزن در گیتهاب — با جزئیات پنل</h2>
    <div class="divider"></div>
  </div>
  <div class="steps">
    <div class="step"><span class="h">۱ — حساب بساز</span>
      <p>به <code dir="ltr">github.com/signup</code> برو. نام کاربری را جدی انتخاب کن — این نام تا سال‌ها در لینک رزومه‌ات می‌ماند (مثلاً <code dir="ltr">github.com/hf-dr247</code>). ایمیل واقعی بده و ایمیل تأیید را بزن.</p></div>
    <div class="step"><span class="h">۲ — مخزن جدید بساز</span>
      <p>بالا-راست صفحه، روی <b>+</b> بزن و <b>New repository</b> را انتخاب کن. فرم ساخت مخزن این فیلدها را دارد — دقیقاً این‌طور پر کن:</p>
      <ul class="check">
        <li><b>Repository name:</b> <code dir="ltr">dr247</code> (کوتاه و حرفه‌ای — یا <code dir="ltr">dr247-telemedicine</code>)</li>
        <li><b>Description:</b> «Smart online clinic — telemedicine PWA with free AI lab analysis | کلینیک هوشمند آنلاین» (دوزبانه؛ بین‌المللی‌ها انگلیسی می‌خوانند)</li>
        <li><b>Public / Private:</b> حتماً <b>Public</b> — چون هدف دیده‌شدن برای عموم است</li>
        <li><b>Add a README file:</b> تیک بزن (فایل اولیه ساخته می‌شود؛ بعداً کاملش می‌کنی)</li>
        <li><b>Add .gitignore:</b> در فهرست، <code dir="ltr">Node</code> را انتخاب کن (الگوی آمادهٔ پروژه‌های Node می‌سازد)</li>
        <li><b>Choose a license:</b> <code dir="ltr">MIT License</code></li>
      </ul></div>
    <div class="step"><span class="h">۳ — توضیحات و تاپیک‌های مخزن را تنظیم کن</span>
      <p>در صفحهٔ مخزن، راست بالا روی <b>About ⚙ (چرخ‌دنده)</b> بزن: توضیحات را بنویس، در فیلد <b>Website</b> آدرس <code dir="ltr">https://dr247.ir</code> را بگذار، و در بخش <b>Topics</b> این برچسب‌ها را اضافه کن تا در جست‌وجو و صفحات موضوعی دیده شوی:</p>
      <div class="badge-row"><span>health</span><span>telemedicine</span><span>digital-health</span><span>nextjs</span><span>react</span><span>typescript</span><span>ai</span><span>pwa</span><span>persian</span><span>farsi</span><span>rtl</span><span>sqlite</span><span>prisma</span></div></div>
  </div>

  <!-- فصل ۳ -->
  <div class="chapter-header">
    <span class="kicker">فصل ۳</span>
    <h2>آپلود کد — دو روش (وب و خط فرمان)</h2>
    <div class="divider"></div>
  </div>
  <div class="card"><h3>روش الف — آپلود از خود سایت گیتهاب (ساده‌ترین، بدون نصب هیچ‌چیز)</h3>
    <div class="steps">
    <div class="step"><span class="h">۱</span><p>در صفحهٔ مخزن، روی لینک <b>uploading an existing file</b> کلیک کن (زیر باکس درگ‌اند‌دراپِ صفحهٔ خالیِ مخزن یا از دکمهٔ <b>Add file → Upload files</b>).</p></div>
    <div class="step"><span class="h">۲</span><p>محتویات پوشهٔ پروژه را (نه خود پوشه، بلکه فایل‌ها و پوشه‌های داخلش) با موس بگیر و داخل باکس رها کن. پوشه‌های <code dir="ltr">node_modules</code> و <code dir="ltr">.next</code> و <code dir="ltr">db</code> را اصلاً برندار — گیتهاب هم خودشان را با .gitignore نادیده می‌گیرد.</p></div>
    <div class="step"><span class="h">۳</span><p>پایین صفحه، در باکس <b>Commit changes</b> یک پیام بنویس (مثلاً <code dir="ltr">Initial release of Dr247</code>) و دکمهٔ سبز <b>Commit changes</b> را بزن. تمام — کد عمومی شد.</p></div>
    </div></div>
  <div class="card"><h3>روش ب — خط فرمان git (روش حرفه‌ای؛ برای آپدهای بعدی هم همین است)</h3>
    <p>روی همان لپ‌تاپ ویندوزی، <b>Git for Windows</b> را از <code dir="ltr">git-scm.com</code> نصب کن (همین یک‌بار). بعد در پوشهٔ پروژه، روی فضا راست‌کلیک و <b>Git Bash Here</b>، و این دستورها به ترتیب:</p>
    <div class="gitbox"><span class="c"># ۱) معرفی خودت به گیتهاب (فقط بار اول)</span>
git config --global user.name  "H.F"
git config --global user.email "ایمیل-حساب-گیتهابت"

<span class="c"># ۲) پوشهٔ پروژه را مخزن git کن</span>
git init
git add .
git status        <span class="c"># چک کن: نباید .env یا db/ در لیست سبز باشد!</span>

<span class="c"># ۳) اولین ذخیرهٔ تاریخچه</span>
git commit -m "Dr247 — smart online clinic (first public release)"

<span class="c"># ۴) اتصال به مخزن گیتهاب و آپلود</span>
git branch -M main
git remote add origin https://github.com/USERNAME-TO/dr247.git
git push -u origin main
</div>
    <p>دفعات بعدی هر وقت کد را تغییر دادی فقط سه دستور کافی است: <code dir="ltr">git add .</code> سپس <code dir="ltr">git commit -m "توضیح تغییر"</code> و در آخر <code dir="ltr">git push</code>.</p>
    <div class="warn"><span class="t">احراز هویت push:</span> گیتهاب پسورد معمولی نمی‌پذیرد؛ وقتی اولین push را زدی پنجرهٔ ورود باز می‌شود یا از توکن استفاده می‌کند. ساده‌ترین راه: در مرورگر وارد گیتهاب باش و پنجرهٔ OAuth را تأیید کن؛ یا از <b>GitHub Desktop</b> (برنامهٔ رسمی ویندوز) استفاده کن که همهٔ این کارها را با دکمه‌های گرافیکی می‌کند.</div></div>

  <!-- فصل ۴ -->
  <div class="chapter-header">
    <span class="kicker">فصل ۴</span>
    <h2>README حرفه‌ای دوزبانه — الگوی آماده + تصاویر واقعی سایت</h2>
    <div class="divider"></div>
  </div>
  <p>مخازن مشابه موفق (مثل ottehr و mirotalk که در فصل ۶ معرفی‌ام) همه یک الگوی مشترک دارند: معرفی کوتاه ← دمو ← تصاویر ← امکانات ← فناوری‌ها ← راه‌اندازی محلی ← لایسنس. همین الگو را برای دکتر۲۴۷ آماده کرده‌ام؛ کپی کن، <code dir="ltr">USERNAME-TO</code> را با نام کاربری‌ات عوض کن و در <code dir="ltr">README.md</code> بریز:</p>

  <div class="chapter-header" style="margin-top:14px"><span class="kicker">نمونهٔ ظاهر سایت برای گنجاندن در README</span>
    <h2 style="font-size:15px">تصاویری که باید در مخزن بگذاری و در README صدا بزنی</h2><div class="divider"></div></div>
  <p>این تصاویر را در پوشهٔ <code dir="ltr">docs/screenshots</code> داخل مخزن بگذار (نمایش واقعی‌شان پایین همین فصل آمده):</p>
  <div class="badge-row"><span>home.jpg</span><span>home-dark.jpg</span><span>lab.jpg</span><span>admin-analytics.jpg</span><span>admin-content.jpg</span><span>english.jpg</span><span>mobile.jpg</span></div>
  <div class="gitbox" style="direction:ltr;text-align:left"><span class="c"># README.md — بخش تصاویر</span>
<p align="center">
  <img src="docs/screenshots/home.jpg" width="70%" alt="Dr247 home"/>
  <img src="docs/screenshots/lab.jpg" width="48%" alt="AI lab analysis"/>
  <img src="docs/screenshots/admin-analytics.jpg" width="48%" alt="Admin analytics"/>
</p>
<p align="center">
  <b>فارسی (RTL)</b> و <b>English (LTR)</b> — bilingual, PWA-ready
</p></div>

  <div class="gallery">
    <div class="col"><img class="shot-half" src="data:image/jpeg;base64,{shots['home']}"><p class="shot-cap">صفحهٔ اصلی — دسترسی سریع به دکتر و دارو (فارسی، RTL)</p></div>
    <div class="col"><img class="shot-half" src="data:image/jpeg;base64,{shots['english']}"><p class="shot-cap">همان صفحه در حالت انگلیسی (LTR) — سوییچ زبان در هدر</p></div>
    <div class="col"><img class="shot-half" src="data:image/jpeg;base64,{shots['lab']}"><p class="shot-cap">تحلیل آزمایش — ۸ نوع تفسیر با موتور محلی رایگان</p></div>
    <div class="col"><img class="shot-half" src="data:image/jpeg;base64,{shots['admin']}"><p class="shot-cap">پنل مدیریت — آمار دقیق بازدید (یکتا، جدید/بازگشتی، منابع ورود)</p></div>
    <div class="col"><img class="shot-half" src="data:image/jpeg;base64,{shots['dark']}"><p class="shot-cap">حالت تاریک سایت</p></div>
    <div class="col"><img class="shot-half" src="data:image/jpeg;base64,{shots['cms']}"><p class="shot-cap">مدیریت کامل محتوای سایت از پنل ادمین (متن‌ها، منوها، آیکون‌ها)</p></div>
  </div>
  <div class="gallery">
    <div class="col" style="text-align:center"><img class="shot shot-mobile" style="width:44%" src="data:image/jpeg;base64,{shots['mobile']}"><p class="shot-cap">نسخهٔ موبایل — PWA قابل نصب روی گوشی و ویندوز</p></div>
  </div>

  <div class="card"><h3>چطور خودم عکس بگیرم و در مخزن بگذارم؟</h3>
    <div class="steps">
      <div class="step"><span class="h">۱ — عکس بگیر</span><p>سایت را در مرورگر با Ctrl+F5 باز کن؛ در هر صفحه‌ای که خوش‌ظاهر است از کل صفحه عکس بگیر (ویندوز: <code dir="ltr">Win+Shift+S</code>) یا از فایل‌های آمادهٔ کنار همین سند استفاده کن.</p></div>
      <div class="step"><span class="h">۲ — پوشهٔ docs بساز</span><p>در صفحهٔ مخزن گیتهاب: <b>Add file → Upload files</b>؛ در فیلد نام فایل، اول بنویس <code dir="ltr">docs/screenshots/home.jpg</code> و بعد فایل را رها کن — گیتهاب خودش پوشه می‌سازد. برای هر عکس تکرار کن.</p></div>
      <div class="step"><span class="h">۳ — README را بنویس</span><p>روی <b>Add file → Create new file</b>، نام <code dir="ltr">README.md</code>، و الگوی زیر را بریز و جاهای <code dir="ltr">…</code> را پر کن.</p></div>
    </div></div>

  <div class="gitbox" style="direction:ltr;text-align:left"><span class="c"># Dr247 — Smart Online Clinic  |  کلینیک هوشمند آنلاین</span>

<b>Dr247</b> is a bilingual (FA/EN) telemedicine web app: online doctor visits,
<b>free AI-powered lab-report analysis (8 report types, no API key needed)</b>,
medicine delivery, home nursing and counseling — packaged as an installable
<b>PWA</b> built with Next.js 16 + React 19 + Prisma/SQLite.

<p align="center">
  <img src="docs/screenshots/home.jpg" width="70%" alt="Dr247 home"/>
</p>

<span class="c">## ✨ Features</span>
- 🩺 <b>Online visits</b> — smart intake, visit codes, e-referrals &amp; prescriptions
- 🧪 <b>AI lab analysis</b> — on-server OCR + 8 specialized medical engines (100% free, no external API)
- 💊 <b>Medicine ordering</b> — prescription photo → doorstep delivery
- 🏠 <b>Home services</b> — nursing &amp; care at home
- 🧠 <b>Counseling</b> — confidential psychology workflows with secure call room
- 📊 <b>Admin analytics</b> — unique visitors, new/returning, referrers, hourly trends
- 🌐 <b>Bilingual RTL/LTR</b> with a header language switcher
- 📱 <b>PWA</b> — installable on Android/iOS/Windows with per-panel manifests
- 🛠 <b>Full no-code CMS</b> — header, menus, icons, footer &amp; homepage editable from admin panel

<span class="c">## 🧰 Tech stack</span>
Next.js 16 · React 19 · TypeScript · Prisma + SQLite · Socket.io · Tailwind CSS 4 · Tesseract OCR · WeasyPrint

<span class="c">## 🚀 Run locally</span>
npm install
npx prisma db push
npm run dev      <span class="c"># → http://localhost:3000</span>

<span class="c">## ⚠️ Medical disclaimer</span>
AI outputs are informational only and are NOT a substitute for professional medical advice.
خروجی هوش مصنوعی فقط اطلاع‌رسانی است و جایگزین تشخیص پزشک نمی‌شود.

<span class="c">## 📄 License</span>
MIT — see [LICENSE](LICENSE)
</div>

  <!-- فصل ۵ -->
  <div class="chapter-header">
    <span class="kicker">فصل ۵</span>
    <h2>بعد از انتشار — کارهای مهم روز اول</h2>
    <div class="divider"></div>
  </div>
  <div class="steps">
    <div class="step"><span class="h">۱ — لینک دموی زنده را در بالای README بگذار</span><p>یک خط بالای معرفی: <code dir="ltr">🔗 Live demo: https://dr247.ir</code> — بازدیدکننده بدون بیلد کردن، محصول را می‌بیند؛ مهم‌ترین عامل جذب توجه است.</p></div>
    <div class="step"><span class="h">۲ — یک Release بساز</span><p>از منوی راستِ مخزن: <b>Releases → Create a new release</b>؛ تگ <code dir="ltr">v1.0.0</code>، عنوان «First public release»، توضیح کوتاه امکانات، و فایل «Final Dr247 File.zip» را ضمیمه کن (چون در گیتهاب‌آپلود سنگین نیست، به‌عنوان فایل release بهترین جاست). ریلیزها نشان می‌دهند پروژه زنده و منظم است.</p></div>
    <div class="step"><span class="h">۳ — پروفایل گیتهابت را کامل کن</span><p>عکس پروفایل، نام واقعی، بیو کوتاه («Builder of Dr247 — telemedicine PWA») و یک مخزن <code dir="ltr">USERNAME/USERNAME</code> اختصاصی که خودش را معرفی کند (GitHub Profile README). کارفرما اول پروفایل را می‌بیند.</p></div>
    <div class="step"><span class="h">۴ — مخزن را به جوامع مشابه معرفی کن</span><p>بعد از انتشار، درخواست افزودن به فهرست‌های متن‌باز سلامت (مثل awesome-healthcare) بده و از بخش‌های بعدی سند «معرفی محصول» استفاده کن.</p></div>
  </div>
  <div class="warn"><span class="t">اگر روزی رمزی لو رفت:</span> فوراً همان رمز/کلید را در سایت عوض کن، در گیتهاب فایل را اصلاح کن و برای پاک‌شدن از تاریخچه با ابزار <code dir="ltr">git filter-repo</code> یا ساخت مخزن تازه اقدام کن. بهترین دفاع، همان .gitignore فصل ۱ است.</div>

  <!-- فصل ۶ -->
  <div class="chapter-header">
    <span class="kicker">فصل ۶</span>
    <h2>پروژه‌های مشابه منتشرشده در گیتهاب — برای الهام</h2>
    <div class="divider"></div>
  </div>
  <p>این مخزن‌های واقعیِ متن‌بازِ حوزهٔ تله‌مدیسین را ببین تا ساختار README، دسته‌بندی فایل‌ها و سطح مستندسازی‌شان را الگو بگیری:</p>
  <table>
    <tr><th style="width:30%">پروژه</th><th>چیست — از او چه یاد بگیر</th></tr>
    <tr><td class="k">opensource-emr/Telemedicine</td><td>نزدیک‌ترین پروژه به دکتر۲۴۷ — تله‌مدیسین رایگان با تماس تصویری پزشک-بیمار. README ساده و شفافش را ببین.</td></tr>
    <tr><td class="k">masslight/ottehr</td><td>سامانه نوبت‌دهی و پروندهٔ بیمار، production-ready. ساختار مستندات و مستندسازی راه‌اندازی‌اش حرفه‌ای است.</td></tr>
    <tr><td class="k">miroslavpejic85/mirotalkc2c</td><td>ویدئوکنفرانس WebRTC سلف‌هاست — نمونهٔ عالیِ README دوزبانه، دموی زنده و بج‌های جذاب برای معرفی بهتر.</td></tr>
    <tr><td class="k">kakoni/awesome-healthcare</td><td>فهرست جمع‌بندی نرم‌افزارهای متن‌باز سلامت — بعد از انتشار، درخواستِ اضافه‌شدن دکتر۲۴۷ به این فهرست را بده تا دیده شوی.</td></tr>
  </table>
  <div class="card"><h3>چند بج (badge) که مخزن را حرفه‌ای‌تر نشان می‌دهد</h3>
    <p>این خط‌ها را بالای README بگذار تا کنار عنوان، بج‌های رنگی‌باش نمایش داده شود:</p>
    <div class="gitbox" style="direction:ltr;text-align:left">![Next.js](https://img.shields.io/badge/Next.js-16-black)
![React](https://img.shields.io/badge/React-19-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![License](https://img.shields.io/badge/License-MIT-green)
![PWA](https://img.shields.io/badge/PWA-ready-teal)</div></div>

  <div class="chapter-header"><span class="kicker">جمع‌بندی</span>
    <h2>چک‌لیست نهایی انتشار</h2><div class="divider"></div></div>
  <ul class="check">
    <li>.gitignore ساخته شد و رمزها/دیتابیس/فایل محرمانه خارج هستند</li>
    <li>مخزن Public با نام و توضیح دوزبانه + وبسایت dr247.ir + تاپیک‌ها</li>
    <li>کد آپلود شد، Commit پیام‌دار است، تاریخچه تمیز است</li>
    <li>README دوزبانه با تصاویر واقعی + دکمهٔ دموی زنده + سلب مسئولیت پزشکی</li>
    <li>لایسنس MIT + بج‌ها + Release v1.0.0</li>
    <li>پروفایل گیتهاب کامل شد و مخزن به فهرست‌های سلامت معرفی شد</li>
  </ul>

  <div class="foot" style="text-align:center;margin-top:34px;font-size:11px;color:#7fa8a1">
    آموزش آپلود در گیتهاب — دکتر۲۴۷ | ساخته‌شده با ❤️ توسط H.F | dr247.ir
  </div>
</div>
</body>
</html>'''

open(OUT, "w", encoding="utf-8").write(html)
print("github-guide.html written:", len(html) // 1024, "KB")
