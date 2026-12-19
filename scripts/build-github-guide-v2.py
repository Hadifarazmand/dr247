#!/usr/bin/env python3
# build-github-guide-v2.py — بازسازی کامل «آموزش آپلود در گیت‌هاب» (تغییر ۳ کاربر)
# سند گام‌به‌گام برای کسی که هیچ دانشی از برنامه‌نویسی ندارد:
# کجا کلیک کند، چه برنامه‌ای باز کند، چه کدی را کجا تایپ کند.
import pathlib

ROOT = pathlib.Path("/home/z/my-project")
STYLE = open("/tmp/style.css", encoding="utf-8").read()

EXTRA_STYLE = """
<style>
/* ===== استایل مخصوص راهنمای گیت‌هاب ===== */
.uiwhere{ background:#fff; border:1px dashed #93c5c4; border-radius:12px; padding:9px 14px; margin:4px 0 8px; break-inside:avoid; font-size:12px; }
.uiwhere .t{ font-weight:800; color:#0f766e; }
.uiwhere p{ margin:2px 0; }
.clickbtn{ display:inline-block; background:#218a39; color:#fff; border-radius:6px; padding:1px 12px;
  font-size:11px; font-weight:700; border:1px solid #196628; margin:0 2px; direction:ltr; }
.clickbtn.gray{ background:#f6f8fa; color:#24292f; border-color:#d0d7de; }
.clickbtn.blue{ background:#0969da; border-color:#0550ae; }
.term{ background:#0d1117; color:#e6edf3; border-radius:10px; padding:11px 14px; direction:ltr;
  text-align:left; font-family:'DejaVu Sans Mono','Consolas',monospace; font-size:11px; line-height:1.9;
  white-space:pre-wrap; word-wrap:break-word; break-inside:avoid; margin:6px 0 10px; border:1px solid #30363d; }
.term .p{ color:#7ee787; font-weight:700; }
.term .c{ color:#8b949e; }
.term .k{ color:#79c0ff; font-weight:700; }
.gitstep{ counter-reset:gs; }
.gitstep .step::before{ background:#24292f; }
.qa{ background:#fff; border:1px solid #dbe7e4; border-radius:12px; padding:10px 15px; margin:0 0 10px; break-inside:avoid; }
.qa .q{ font-weight:800; color:#115e59; }
.qa p{ margin:3px 0; }
.arrowflow{ display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin:6px 0 10px; }
.arrowflow span{ background:#fff; border:1px solid #dbe7e4; border-radius:10px; padding:5px 12px;
  font-size:11.5px; font-weight:700; color:#115e59; }
.arrowflow i{ color:#0f766e; font-weight:900; font-style:normal; }
</style>
"""

HTML = f"""<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>آموزش گام‌به‌گام آپلود پروژه دکتر۲۴۷ در گیت‌هاب</title>
{STYLE}
{EXTRA_STYLE}
</head>
<body>

<!-- ================= COVER ================= -->
<div class="cover">
  <div class="badge">تغییر ۳ کاربر — بازنویسی کامل، گام‌به‌گام و مخصوص فردی که هیچ‌وقت با گیت‌هاب کار نکرده</div>
  <div class="logo">دکتر<span>۲۴۷</span></div>
  <div class="doc-title">آموزش آپلود پروژه در گیت‌هاب<br>از صفر، با تایپ تک‌تک دستورها</div>
  <div class="doc-sub">
    در این سند، هر جا لازم باشد گفته می‌شود: «چه برنامه‌ای را باز کن»، «کجا کلیک کن»،
    «چه کدی را دقیقاً کجا تایپ کن» و «بعدش چه شکلی می‌شود» — بدون فرض هیچ دانش قبلی.
  </div>
  <div class="chips">
    <div class="chip">پروژه: Final Dr247 File</div>
    <div class="chip">ابزارها: فقط یک مرورگر + برنامه Git</div>
    <div class="chip">زمان لازم: حدود ۲۰ دقیقه</div>
    <div class="chip">هزینه: کاملاً رایگان</div>
  </div>
  <div class="foot">نسخهٔ آذر ۱۴۰۵ — همراه با بخش عیب‌یابی ۹ خطای رایج در انتها</div>
</div>

<div class="main-content">

<!-- ============ فصل ۰ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۰</span>
  <h2>قبل از شروع — فقط سه چیز لازم داری</h2>
  <div class="divider"></div>
</div>
<div class="card">
  <p><b>۱) یک مرورگر</b> (کروم/اج/فایرفاکس — همان که سایت را با آن باز می‌کنی).</p>
  <p><b>۲) فایل <code>Final Dr247 File.zip</code></b> روی ویندوزت — و آن را قبلاً با راست‌کلیک ← <b>Extract All</b> باز کرده باشی؛ بعد از باز کردن یک پوشه به اسم <code>Final Dr247 File</code> داری که داخلش فایل‌های پروژه است.</p>
  <p><b>۳) اینترنت.</b> ثبت‌نام گیت‌هاب و آپلود، هر دو آنلاین انجام می‌شوند.</p>
</div>
<div class="tip"><div class="t">گیت‌هاب چیست؟</div>
<p>گیت‌هاب (github.com) یک «انبار اینترنتی برای نگه‌داری کد پروژه» است. مزیت‌ها: اگر لپ‌تاپت بسوزد کدت گم نمی‌شود، تاریخچهٔ همهٔ تغییرات را نگه می‌دارد، و هر وقت خواستی می‌توانی نسخهٔ قبلی را برگردانی. برای پروژهٔ پایان‌ترم و رزومه هم دقیقاً همان چیزی است که استاد و کارفرما می‌خواهند ببینند.</p>
</div>
<div class="warn"><div class="t">قانون طلایی — قبل از هر کاری بخوان</div>
<p>هرگز این موارد را روی گیت‌هاب عمومی نگذار: فایل <code>فایل محرمانه</code>، فایل <code>db/custom.db</code> (دیتابیس واقعی بیماران)، پوشهٔ <code>node_modules</code> (اگر وجود دارد)، و هر فایلی که رمز داخلش است. در فصل ۵ همین سند، دقیقاً آموزش می‌دهم چطور فقط فایل‌های امن را بفرستی.</p>
</div>

<!-- ============ فصل ۱ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۱</span>
  <h2>ساخت حساب گیت‌هاب (فقط بار اول)</h2>
  <div class="divider"></div>
</div>
<div class="steps">
  <div class="step"><span class="h">مرورگر را باز کن و به این آدرس برو:</span>
    <p>آدرس را در نوار بالای مرورگر تایپ کن: <code>https://github.com/signup</code></p>
  </div>
  <div class="step"><span class="h">ایمیلت را بنویس و Continue بزن</span>
    <p>صفحه‌ای می‌بینی که یک کادر سفید دارد با نوشتهٔ <b>Enter your email</b>. ایمیل واقعی‌ات را بنویس (تأییدیه به همین ایمیل می‌آید) و دکمهٔ سبز <span class="clickbtn">Continue</span> را بزن.</p>
  </div>
  <div class="step"><span class="h">یک رمز بساز</span>
    <p>در کادر بعدی <b>Create a password</b> یک رمز قوی بنویس (حداقل ۸ کاراکتر، حرف + عدد). آن را جای امنی یادداشت کن. دکمهٔ سبز <span class="clickbtn">Continue</span>.</p>
  </div>
  <div class="step"><span class="h">نام کاربری (Username) را انتخاب کن</span>
    <p>کادر <b>Enter a username</b>. این نام در آینده در آدرس پروژه‌ت دیده می‌شود، مثلاً <code>github.com/این‌نام/dr247</code>. حروف انگلیسی یا عدد، بدون فاصله. مثلاً: <code>mohammad-hadi-frz</code></p>
  </div>
  <div class="step"><span class="h">ایمیل تأیید را چک کن</span>
    <p>گیت‌هاب یک کد ۸ رقمی به ایمیلت فرستاده. پوشهٔ Inbox ایمیلت را باز کن، ایمیل <b>[GitHub] Please verify your email</b> را باز کن و آن کد را در صفحهٔ گیت‌هاب وارد کن. تمام — حساب ساخته شد.</p>
  </div>
</div>

<!-- ============ فصل ۲ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۲</span>
  <h2>ساختن «مخزن» (Repository) پروژه در سایت گیت‌هاب</h2>
  <div class="divider"></div>
</div>
<p>مخزن یا Repository همان پوشهٔ پروژه در گیت‌هاب است. الان یک مخزن خالی می‌سازیم و بعد از فصل ۴ فایل‌ها را داخلش می‌ریزیم.</p>
<div class="steps">
  <div class="step"><span class="h">وارد github.com شو و دکمهٔ + را بزن</span>
    <div class="uiwhere"><div class="t">این جا، کجا؟</div><p>بعد از ورود، بالای صفحه سمت راست، کنار عکس پروفایلت، یک آیکون <b>+</b> است.</p></div>
    <p>روی <span class="clickbtn gray">+ ▾</span> کلیک کن و از منو <span class="clickbtn gray">New repository</span> را انتخاب کن.</p>
  </div>
  <div class="step"><span class="h">فرم ساخت مخزن را پر کن</span>
    <p><b>Repository name:</b> بنویس <code>dr247</code> (بدون فاصله).</p>
    <p><b>Description (optional):</b> مثلاً بنویس <code>سامانه پذیرش هوشمند پزشکی دکتر۲۴۷</code> — این توضیح اختیاری است.</p>
    <p><b>Private / Public:</b> دایرهٔ <span class="clickbtn gray">Private</span> را انتخاب کن تا فقط خودت ببینی. (هر وقت خواستی برای استاد/رزومه عمومی‌اش کنی، فصل ۸ توضیح داده شده.)</p>
    <p>به هیچ‌کدام از تیک‌های <b>Add a README file</b>، <b>Add .gitignore</b> و <b>Choose a license</b> دست نزن — همه باید خالی باشند تا مخزن «خالی» ساخته شود و خطای رد شدن فایل‌ها نگیری.</p>
  </div>
  <div class="step"><span class="h">دکمهٔ سبز پایین صفحه را بزن</span>
    <p>پایین فرم، دکمهٔ سبز <span class="clickbtn">Create repository</span> را کلیک کن. حالا یک صفحهٔ بزرگ باز می‌شود که نوشته‌اش <b>Quick setup</b> است و چند خط کد داخلش دارد — این صفحه را فعلاً باز نگه دار؛ به آن «صفحهٔ راهنمای مخزن» می‌گویم و تا فصل ۴ بهش نیاز داری.</p>
  </div>
</div>
<div class="tip"><div class="t">آدرس مخزنت چه شد؟</div>
<p>آدرس مخزن چنین شکلی دارد: <code>https://github.com/نام‌کاربری‌تو/dr247.git</code> — آن را در فصل ۴ لازم داری. از همان صفحهٔ راهنمای مخزن کپی‌اش کن (کادر پایین با برچسب HTTPS، دکمهٔ کوچک کپی کنارش است).</p>
</div>

<!-- ============ فصل ۳ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۳</span>
  <h2>نصب برنامهٔ Git روی ویندوز (فقط بار اول)</h2>
  <div class="divider"></div>
</div>
<p>Git برنامه‌ای است که فایل‌های پروژه را با دستور به گیت‌هاب می‌فرستد. نصبش یک بار برای همیشه است.</p>
<div class="steps">
  <div class="step"><span class="h">دانلود</span>
    <p>در مرورگر برو به: <code>https://git-scm.com/download/win</code> — صفحه به‌صورت خودکار دانلود <b>64-bit Git for Windows Setup</b> را شروع می‌کند (فایل حدود ۶۵ مگابایت).</p>
  </div>
  <div class="step"><span class="h">نصب — همه‌جا Next بزن</span>
    <p>فایل دانلودشده را باز کن. در پنجرهٔ نصب، برای همهٔ مرحله‌ها فقط دکمهٔ <span class="clickbtn gray">Next</span> را بزن تا به <span class="clickbtn">Install</span> برسد و بعد <span class="clickbtn gray">Finish</span>. هیچ تیک یا گزینه‌ای را عوض نکن — تنظیمات پیش‌فرض درست است.</p>
  </div>
  <div class="step"><span class="h">تست نصب</span>
    <p>کلید ویندوز را بزن، تایپ کن <code>cmd</code> و Enter بزن (پنجرهٔ سیاه «خط فرمان» باز می‌شود). داخلش بنویس <code>git --version</code> و Enter. اگر جوابی مثل <code>git version 2.47.1</code> دیدی، یعنی نصب موفق بوده. پنجره را ببند.</p>
  </div>
</div>

<!-- ============ فصل ۴ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۴</span>
  <h2>فرستادن پروژه به گیت‌هاب — پنج دستور، همان پنج خط</h2>
  <div class="divider"></div>
</div>
<div class="card">
  <p><b>خلاصهٔ کل کار:</b> <span class="arrowflow"><span>پوشهٔ پروژه را برای Git ثبت می‌کنی</span><i>←</i><span>فایل‌ها را داخل «بسته» می‌گذاری</span><i>←</i><span>بسته را با یک پیام نام‌گذاری می‌کنی</span><i>←</i><span>به مخزن گیت‌هاب وصل می‌کنی</span><i>←</i><span>می‌فرستی</span></span> — همین.</p>
</div>
<div class="steps gitstep">
  <div class="step"><span class="h">پوشهٔ پروژه را باز کن و «خط فرمان» را داخل همان پوشه راه بینداز</span>
    <p>فایل‌کاوس ویندوز (Explorer) را باز کن و برو داخل پوشهٔ <code>Final Dr247 File</code> (جایی که فایل‌های پروژه داخلش است — نه یک لول بالاتر).</p>
    <p>حالا کلید <b>Shift</b> را نگه دار و روی فضای خالیِ همان پنجره <b>راست‌کلیک</b> کن؛ در منو گزینهٔ <span class="clickbtn gray">Open PowerShell window here</span> یا <span class="clickbtn gray">Git Bash Here</span> را بزن. یک پنجرهٔ سیاه باز می‌شود که «همین پوشه» را نشانی می‌گیرد.</p>
    <div class="warn" style="margin-top:8px"><b>اگر آن گزینه را در منو ندیدی:</b> کلید ویندوز را بزن، <code>cmd</code> را باز کن و این را تایپ کن (به‌جای نام کاربری، نام کاربر ویندوزت را بگذار): <code>cd "C:\\Users\\نام‌کاربری\\Downloads\\Final Dr247 File"</code> — دقت کن مسیرِ همان جایی باشد که پوشه را Extract کرده‌ای.</div>
  </div>
  <div class="step"><span class="h">دستور ۱ از ۵ — معرفی خودت به Git (فقط بار اول)</span>
    <p>این دو خط را یکی‌یکی تایپ کن (Enter بعد از هر خط). به‌جای نام و ایمیل، اطلاعات خودت:</p>
    <div class="term"><span class="p">C:\\...&gt;</span> <span class="k">git</span> config --global user.name "Mohammad Hadi"
<span class="p">C:\\...&gt;</span> <span class="k">git</span> config --global user.email "you@example.com"</div>
  </div>
  <div class="step"><span class="h">دستور ۲ از ۵ — شناسنامهٔ پروژه و قانون «این‌ها را نفرست»</span>
    <p>داخل پوشهٔ پروژه، با Notepad یک فایل جدید بساز به اسم <code>.gitignore</code> (نقطه اولش مهم است). محتوایش دقیقاً این باشد:</p>
    <div class="term">node_modules/
.next/
.env
db/custom.db
db/custom.db-shm
db/custom.db-wal
db/.keys.json
*.log</div>
    <p><b>چرا؟</b> این خط‌ها به Git می‌گویند فایل‌های محرمانه و سنگین را هرگز به گیت‌هاب نفرست. سپس در همان پنجرهٔ سیاه:</p>
    <div class="term"><span class="p">C:\\...&gt;</span> <span class="k">git</span> init
<span class="p">C:\\...&gt;</span> <span class="k">git</span> branch -M main</div>
    <p>جواب موفق: <code>Initialized empty Git repository in ...</code></p>
  </div>
  <div class="step"><span class="h">دستور ۳ از ۵ — همهٔ فایل‌ها را داخل «بسته» بگذار</span>
    <div class="term"><span class="p">C:\\...&gt;</span> <span class="k">git</span> add .</div>
    <p>نقطهٔ آخرِ دستور یعنی «همهٔ فایل‌ها». ممکن است چند ثانیه طول بکشد و هیچ پیام موفقیت خاصی ندهد — نگران نشو، چیز عجیبی است نمی‌گذارم چک کنی.</p>
    <p>برای اطمینان بنویس: <code>git status</code> — باید فهرست بلندی از فایل‌های سبز ببینی.</p>
  </div>
  <div class="step"><span class="h">دستور ۴ از ۵ — نام‌گذاری این نسخه</span>
    <div class="term"><span class="p">C:\\...&gt;</span> <span class="k">git</span> commit -m "نسخهٔ نهایی دکتر۲۴۷ - آذر ۱۴۰۵"</div>
    <p>اگر خطای «Please tell me who you are» دیدی یعنی دستور ۱ را نزده‌ای — برگرد دستور ۱ و بعد دوباره همین را بزن.</p>
  </div>
  <div class="step"><span class="h">دستور ۵ از ۵ — اتصال به گیت‌هاب و ارسال</span>
    <p>به‌جای YOUR-USERNAME نام کاربری گیت‌هاب‌ات و به‌جای dr247 نام مخزنی که در فصل ۲ ساختی:</p>
    <div class="term"><span class="p">C:\\...&gt;</span> <span class="k">git</span> remote add origin https://github.com/YOUR-USERNAME/dr247.git
<span class="p">C:\\...&gt;</span> <span class="k">git</span> push -u origin main</div>
    <p><b>نکته:</b> متن پیام commit را انگلیسی بنویس (مثل بالا) — متن فارسی داخل کادرهای کدِ چپ‌به‌راست ممکن است به‌هم بریزد؛ در متن پیام‌ها فارسی هم قابل قبول است ولی انگلیسی امن‌تر است.</p>
    <p><b>پنجرهٔ ورود باز می‌شود:</b> «Sign in to GitHub» — روی <span class="clickbtn blue">Sign in with your browser</span> کلیک کن؛ مرورگر باز می‌شود و دکمهٔ سبز Authorize را می‌زنی. تمام؛ ارسال شروع می‌شود و آخرش می‌بینی: <code>Branch 'main' set up to track...</code></p>
  </div>
</div>
<div class="tip"><div class="t">پایان کار — چطور مطمئن شوم؟</div>
<p>مرورگر را باز کن و آدرس <code>github.com/نام‌کاربری‌تو/dr247</code> را باز کن. باید فایل‌های پروژه (src، deploy، prisma، package.json و…) را ببینی. اگر دیدی — تبریک، پروژه‌ات روی گیت‌هاب است.</p>
</div>

<!-- ============ فصل ۵ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۵</span>
  <h2>بررسی امنیتی — چک‌لیست قبل از انتشار عمومی</h2>
  <div class="divider"></div>
</div>
<div class="check">
  <li>در صفحهٔ مخزن، فایل <code>db/custom.db</code> دیده نمی‌شود (دیتابیس واقعی نباید باشد).</li>
  <li>فایل <code>.env</code> ریشه دیده نمی‌شود.</li>
  <li>پوشهٔ <code>node_modules</code> دیده نمی‌شود.</li>
  <li>فایل محرمانه و راهنماها و ویدیوها (که در پوشهٔ download کامپیوتر توست) اصلاً داخل این پوشه نبوده‌اند.</li>
  <li>فایل <code>deploy/.env</code> اگر دیده می‌شود، فقط DOMAIN و نام‌های پنل است — اگر رمز واقعی سرور داخلش است، حذفش کن و دوباره commit بزن.</li>
</div>
<div class="warn"><div class="t">اگر اشتباهاً فایل محرمانه را فرستادی</div>
<p>نگران نباش — مخزن Private است و کسی نمی‌بیند. برای پاک‌کردنش از تاریخچه هم: فایل را از پوشه حذف کن، بعد سه دستور <code>git add .</code> و <code>git commit -m "remove secret"</code> و <code>git push</code> را بزن. (اگر مخزن Public شده بود و دادهٔ حساس ارسال شده بود، بلافاصله مخزن را Private کن و به من اطلاع بده تا با git filter-repo تمیزش کنیم.)</p>
</div>

<!-- ============ فصل ۶ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۶</span>
  <h2>دفعه‌های بعد — وقتی کد را تغییر دادی (فقط ۳ دستور)</h2>
  <div class="divider"></div>
</div>
<div class="steps">
  <div class="step"><span class="h">خط فرمان را دوباره داخل پوشهٔ پروژه باز کن (مثل فصل ۴، گام ۱)</span></div>
  <div class="step"><span class="h">سه خط زیر را به ترتیب تایپ کن</span>
    <div class="term"><span class="p">C:\\...&gt;</span> <span class="k">git</span> add .
<span class="p">C:\\...&gt;</span> <span class="k">git</span> commit -m "توضیح کوتاه این تغییر"
<span class="p">C:\\...&gt;</span> <span class="k">git</span> push</div>
  </div>
</div>

<!-- ============ فصل ۷ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۷</span>
  <h2>عیب‌یابی — ۹ خطای رایج و جواب دقیقشان</h2>
  <div class="divider"></div>
</div>
<table>
  <tr><th>خطایی که می‌بینی</th><th>یعنی چه؟</th><th>دستور/کار حل</th></tr>
  <tr><td class="cmd">fatal: not a git repository</td><td>داخل پوشهٔ درست نیستی</td><td>پنجره را ببند و داخل پوشهٔ پروژه دوباره باز کن (فصل ۴ گام ۱)</td></tr>
  <tr><td class="cmd">remote origin already exists</td><td>آدرس مخزن قبلاً ثبت شده</td><td class="cmd">git remote set-url origin https://github.com/USER/dr247.git</td></tr>
  <tr><td class="cmd">Updates were rejected … fetch first</td><td>در گیت‌هاب فایلی هست که این‌جا نیست</td><td class="cmd">git pull origin main --allow-unrelated-histories</td></tr>
  <tr><td class="cmd">failed to push some refs</td><td>همین بالا با شکل دیگر</td><td>اول <code>git pull</code> بعد <code>git push</code></td></tr>
  <tr><td class="cmd">Please tell me who you are</td><td>دستور معرفی خودت (فصل ۴، دستور ۱) نزده‌ای</td><td>آن دو خط را بزن و دوباره commit</td></tr>
  <tr><td class="cmd">error: src refspec main …</td><td>قبل از commit خواستی push کنی</td><td>اول <code>git add .</code> و <code>git commit -m "..."</code></td></tr>
  <tr><td class="cmd">authentication failed</td><td>پنجرهٔ ورود را بستی یا رد کردی</td><td>دوباره <code>git push</code> بزن و این‌بار Authorize کن</td></tr>
  <tr><td class="cmd">LF will be replaced by CRLF</td><td>هشدار بی‌خطر پایان خط ویندوز</td><td>کاری لازم نیست؛ ادامه بده</td></tr>
  <tr><td>مخزن ۲ گیگ شد / فایل‌های سنگین رد شدند</td><td>node_modules یا ویدیو ارسال شده</td><td>فایل .gitignore را کامل کن (فصل ۴، دستور ۲) و از نو commit/push</td></tr>
</table>

<!-- ============ فصل ۸ ============ -->
<div class="chapter-header">
  <span class="kicker">فصل ۸</span>
  <h2>سؤال‌های پرتکرار</h2>
  <div class="divider"></div>
</div>
<div class="qa"><div class="q">چطور مخزن را برای استاد/رزومه عمومی کنم؟</div>
<p>صفحهٔ مخزن ← تب <span class="clickbtn gray">Settings</span> (آخرین تب سمت راست بالای کدها) ← پایین صفحه بخش Danger Zone ← دکمهٔ <span class="clickbtn">Change visibility</span> ← <span class="clickbtn gray">Change to public</span> ← تایپ کلمهٔ تأیید و کلیک سبز.</p>
</div>
<div class="qa"><div class="q">میتوانم بدون خط فرمان، با کشیدن و رها کردن آپلود کنم؟</div>
<p>بله: صفحهٔ مخزن ← تب <span class="clickbtn gray">Code</span> ← دکمهٔ <span class="clickbtn blue">Add file</span> ← <span class="clickbtn gray">Upload files</span> ← فایل‌ها را بکش و رها کن ← پایین صفحه <span class="clickbtn green">Commit changes</span>. ولی فقط برای چند فایل راحت است؛ برای کل پروژه همان روش فصل ۴ استاندارد و حرفه‌ای است.</p>
</div>
<div class="qa"><div class="q">اگر ویندوزم عوض شد یا لپ‌تاپ دیگری گرفتم؟</div>
<p>فقط فصل ۳ (نصب Git) و دو خط دستور ۱ را تکرار می‌کنی؛ بعد به‌جای init، از دستور <code>git clone https://github.com/USER/dr247.git</code> استفاده می‌کنی تا کل پروژه بیاید پایین و کار ادامه پیدا کند.</p>
</div>
<div class="qa"><div class="q">روی گیت‌هاب، صفحهٔ مخزن من چه شکلی است و کدام بخش‌ها به کار می‌آیند؟</div>
<p>تب <b>Code</b>: فایل‌ها و تاریخچه. تب <b>Commits</b>: هر تغییر با تاریخ و پیام — برای نشان دادن روند کار عالی است. تب <b>Settings</b>: تنظیمات و عمومی/خصوصی. دکمهٔ سبز <b>Code</b>: آدرس مخزن برای clone کردن.</p>
</div>

<div class="chapter-header" style="margin-top:22px">
  <span class="kicker">جمع‌بندی</span>
  <h2>کل ماجرا در یک نگاه</h2>
  <div class="divider"></div>
</div>
<div class="card">
<div class="term"><span class="c"># یک‌بار برای همیشه:</span>
<span class="k">git</span> init && <span class="k">git</span> branch -M main
<span class="k">git</span> remote add origin https://github.com/USER/dr247.git

<span class="c"># هر بار که کد عوض شد:</span>
<span class="k">git</span> add .
<span class="k">git</span> commit -m "پیام"
<span class="k">git</span> push</div>
</div>

</div>

<!-- ================= ENDING ================= -->
<div class="ending">
  <div class="big">پروژه‌ات حالا روی <span>گیت‌هاب</span> امن است</div>
  <p>از این به بعد هر تغییر را با سه دستور ثبت می‌کنی و هیچ‌وقت هیچ نسخه‌ای از کارت گم نمی‌شود. برای پرسش بعدی، بخش عیب‌یابی همین سند اولین جا برای جست‌وجوست.</p>
  <div class="foot">دکتر۲۴۷ — سند آموزش گیت‌هاب، نسخهٔ بازنویسی‌شدهٔ آذر ۱۴۰۵ (تغییر ۳ کاربر)</div>
</div>

</body>
</html>
"""

out = ROOT / "scripts/pdf-build/github-guide.html"
out.write_text(HTML, encoding="utf-8")
print("written:", out, len(HTML), "chars")
