#!/usr/bin/env python3
# build-pitch-doc.py — ساخت سند «جستجوی سایت‌های معرفی محصول و کنفرانس‌ها» (خواست ۱۳ کاربر)
OUT = "/home/z/my-project/scripts/pdf-build/pitch-sites.html"

CSS_HEAD = open("/home/z/my-project/scripts/pdf-build/update-fresh-guide.html", encoding="utf-8").read()
style_start = CSS_HEAD.find("<style>")
style_end = CSS_HEAD.find("</style>") + len("</style>")
STYLE = CSS_HEAD[style_start:style_end]
STYLE = STYLE.replace("</style>", """
/* ===== استایل اختصاصی سند معرفی ===== */
.site{ break-inside:avoid; background:#fff; border:1px solid #dbe7e4; border-radius:14px; padding:14px 18px; margin:10px 0; }
.site h4{ margin:0 0 6px; font-size:14px; font-weight:900; color:#0f172a; }
.site h4 .en{ color:#0f9d86; font-weight:800; }
.site p{ margin:0 0 4px; }
.site .url{ direction:ltr; text-align:left; display:block; font-size:11px; color:#0f766e; font-weight:700; background:#eef7f5; border-radius:8px; padding:3px 10px; width:fit-content; max-width:100%; overflow-wrap:anywhere; }
.site .tag{ display:inline-block; border-radius:7px; padding:2px 10px; font-size:10px; font-weight:800; margin-right:6px; }
.tag-free{ background:#dcf5ec; color:#067a5e; }
.tag-paid{ background:#fdeeda; color:#b45309; }
.tag-check{ background:#e7e9fb; color:#4338ca; }
.prio{ break-inside:avoid; border-right:4px solid #0f9d86; background:#f3fbf9; border-radius:10px; padding:10px 16px; margin:8px 0; }
.prio b{ color:#0f766e; }
</style>""")

html = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>کجای دنیا معرفی شویم؟ — نقشهٔ معرفی محصول دکتر۲۴۷</title>
{STYLE}
</head>
<body>

<div class="cover">
  <div class="badge">نتیجهٔ جست‌وجوی واقعی • فقط مکان‌های راستی‌آزمایی‌شده</div>
  <div class="logo">دکتر <span>۲۴۷</span></div>
  <div class="doc-title">کجای دنیا معرفی شویم؟<br>سایت‌ها، پلتفرم‌ها و کنفرانس‌های معرفی محصول</div>
  <div class="doc-sub">بهترین مکان‌های ایرانی و بین‌المللی برای معرفی، ثبت و گسترش دکتر۲۴۷ —
  با لینک دقیق ثبت، رایگان یا پولی بودن و دلیل مناسب‌بودن برای یک محصول سلامت‌فناور</div>
  <div class="chips">
    <div class="chip">۸ مکان ایرانی</div>
    <div class="chip">۷ مکان بین‌المللی</div>
    <div class="chip">کنفرانس‌ها</div>
    <div class="chip">نکات گیتهاب</div>
    <div class="chip">نقشهٔ راه ۵ گامی</div>
  </div>
  <div class="foot">مخصوص مدیر سامانهٔ دکتر۲۴۷ (H.F) — نسخهٔ ۱٫۰ | <b>dr247.ir</b></div>
</div>

<div class="main-content">

  <div class="chapter-header"><span class="kicker">مقدمه</span>
    <h2>این سند چطور ساخته شد و چطور استفاده کنی</h2><div class="divider"></div></div>
  <p>برای این سند، ده‌ها سایت و پلتفرم بررسی شد؛ <b>فقط مکان‌هایی این‌جا آمده‌اند که وجودشان در همین بررسی عملاً تأیید شد</b> (صفحه رسمی باز شد، فرم ثبت یا API دیدم یا robots.txt/تارنمای رسمی راستی‌آزمایی شد). مواردی که در بررسی در دسترس نبودند، صریحاً جدا علامت خورده‌اند تا وقتت تلف نشود. برای هر مکان: آدرس، چیست، <b>دقیقاً از کجا ثبت کنی</b>، رایگان یا پولی، و اینکه چرا برای دکتر۲۴۷ مناسب است. در انتها، یک نقشهٔ راه ۵ گامی به ترتیب اولویت آمده — همان را اجرا کن.</p>
  <div class="warn"><span class="t">قانون کلی قبل از پیچ:</span> اول گیتهاب عمومی + لینک دمو + یک ویدیوی دموی ۱ تا ۲ دقیقه‌ای آماده داشته باش؛ تقریباً همهٔ مکان‌های این سند از تو «لینک محصول» می‌خواهند. ویدیوی معرفی استوری که برای دکتر۲۴۷ ساخته شده، پس از برداشتن برچسب «فقط دمو»، روی آپارات بگذار و لینکش را دست‌مایهٔ همهٔ معرفی‌ها کن.</div>

  <div class="chapter-header"><span class="kicker">بخش ۱</span>
    <h2>سایت‌های ایرانی برای معرفی محصول</h2><div class="divider"></div></div>

  <div class="site"><h4>۱) زومیت <span class="en">Zoomit</span> <span class="tag tag-free">ارسال خبر رایگان</span></h4>
    <span class="url">https://www.zoomit.ir</span>
    <p><b>چیست:</b> بزرگ‌ترین رسانهٔ تکنولوژی فارسی با <b>سکشن اختصاصی «پزشکی و سلامت»</b> — دقیقاً تارگت ما.</p>
    <p><b>نحوهٔ معرفی:</b> صفحهٔ تماس <span class="url">https://www.zoomit.ir/contact-us/</span> یا ایمیل تحریریه <code dir="ltr">hi@zoomit.ir</code>؛ پیشنهاد خبر با این قالب بنویس: «یک ایرانی، کلینیک آنلاین با تحلیل هوشمند آزمایش ساخت — دموی زنده: dr247.ir». همکاری تجاری: <span class="url">https://www.zoomit.ir/advertisement/</span></p>
    <p><b>چرا برای ما:</b> اگر سکشن سلامت پوششمان بدهد، هزاران خوانندهٔ مرتبط می‌بینند و لینک خبر برای رزومه وزن بالایی دارد.</p></div>

  <div class="site"><h4>۲) دیجیاتو <span class="en">Digiato</span> <span class="tag tag-free">ارسال خبر رایگان</span></h4>
    <span class="url">https://digiato.com</span>
    <p><b>چیست:</b> رسانهٔ بزرگ فناوری با پوشش مرتب «استارتاپ‌های ایرانی».</p>
    <p><b>نحوهٔ معرفی:</b> فرم تماس <span class="url">https://digiato.com/contact</span> — معرفی محصول + دمو؛ همکاری تجاری: <span class="url">https://digiato.com/tablighat</span></p>
    <p><b>چرا برای ما:</b> خبر «لانچ نسخهٔ دوزبانهٔ PWA با تحلیل آزمایش رایگان» ارزش خبری پوشش دارد.</p></div>

  <div class="site"><h4>۳) ایتنا <span class="en">ITNA</span> <span class="tag tag-free">خبرگزاری — رایگان</span></h4>
    <span class="url">https://itna.ir</span>
    <p><b>چیست:</b> خبرگزاری تخصصی فناوری اطلاعات و ارتباطات.</p>
    <p><b>نحوهٔ معرفی:</b> اطلاعیهٔ خبری برای تحریریه از طریق صفحهٔ تماس/فوتر سایت. اطلاعیهٔ «عرضهٔ سرویس آنلاین» معمولاً رایگان منتشر می‌شود.</p>
    <p><b>چرا برای ما:</b> خبر رسمیِ خبرگزاری = لینک معتبر دولتی‌گونه برای رزومه و صفحهٔ معرفی.</p></div>

  <div class="site"><h4>۴) سلامت‌نیوز <span class="en">SalamatNews</span> <span class="tag tag-free">اطلاعیه رایگان</span></h4>
    <span class="url">https://salamatnews.com</span>
    <p><b>چیست:</b> خبرگزاری تخصصی حوزهٔ سلامت — مخاطبش پزشک و مراجعان نظام سلامت.</p>
    <p><b>نحوهٔ معرفی:</b> ارسال اطلاعیهٔ سرویس به تحریریه از راه بخش ارسال مطالب/تماس سایت.</p>
    <p><b>چرا برای ما:</b> تنها رسانهٔ تأییدشدهٔ این فهرست که مخاطبش دقیقاً جامعهٔ سلامت است.</p></div>

  <div class="site"><h4>۵) ایوند <span class="en">Evand</span> <span class="tag tag-free">برگزاری رویداد حضوری رایگان</span> <span class="tag tag-paid">وبینار/تبلیغ پولی</span></h4>
    <span class="url">https://evand.com</span>
    <p><b>چیست:</b> بزرگ‌ترین پلتفرم رویدادهای استارتاپی و تخصصی ایران؛ رویدادهای سلامت و استارتاپی فعال دارد.</p>
    <p><b>نحوهٔ معرفی:</b> خودت یک «وبینار معرفی دکتر۲۴۷» بساز (دکمهٔ ایجاد رویداد) یا رویدادهای مرتبط را از <span class="url">https://evand.com/events</span> پیدا کن. تعرفه: <span class="url">https://evand.com/pricing</span> — ایجاد رویداد حضوری رایگان؛ کارمزد را شرکت‌کننده می‌دهد؛ اتاق مجازی وبینار حدوداً از ۱۰۰ هزار تومان/ساعت.</p>
    <p><b>چرا برای ما:</b> بهترین «لانچ عمومی داخل ایران»: مخاطب واقعی + بک‌لینک + محتوایی برای رسانه‌ها و رزومه.</p></div>

  <div class="site"><h4>۶) آپارات <span class="en">Aparat</span> <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://www.aparat.com</span>
    <p><b>چیست:</b> بزرگ‌ترین سرویس اشتراک ویدیوی ایران.</p>
    <p><b>نحوهٔ معرفی:</b> ثبت‌نام رایگان → آپلود دموی ۱-۲ دقیقه‌ای (همان ویدیوی معرفی) → لینک را در README گیتهاب و همهٔ پیچ‌ها بگذار.</p>
    <p><b>چرا برای ما:</b> محصول UI-محور با ویدیو چند برابر بهتر «فروخته» می‌شود و در جست‌وجوی فارسی هم ایندکس می‌شود.</p></div>

  <div class="site"><h4>۷) کافه‌بازار (پورتال توسعه‌دهندگان) <span class="en">CafeBazaar</span> <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://developers.cafebazaar.ir/fa</span>
    <p><b>چیست:</b> مارکت اندروید ایران با میلیون‌ها کاربر — کانال توزیع اپ.</p>
    <p><b>نحوهٔ معرفی:</b> ثبت‌نام توسعه‌دهنده → ارسال APK برای بررسی. نسخهٔ فعلی ما PWA است؛ بعداً با ابزار رسمی <b>PWABuilder</b> یا Bubblewrap از همین وب‌اپ APK بسته‌بندی‌شده می‌سازی و همان را می‌فرستی.</p>
    <p><b>چرا برای ما:</b> حضور در مارکت ایرانی = اعتبار + کانال نصب بدون نیاز به گوگل‌پلی (که برای کاربر ایرانی دردسر تحریم دارد).</p></div>

  <div class="site"><h4>۸) بلاگفا — وبلاگ رسمی محصول <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://blogfa.com</span>
    <p><b>چیست:</b> سرویس وبلاگ‌نویسی رایگان فارسی.</p>
    <p><b>نحوهٔ معرفی:</b> یک وبلاگ «روزنوشت‌های دکتر۲۴۷» بساز؛ هر آپدیت را یک پست کن (تغییرات، تصاویر، درس‌آموزها). لینک وبلاگ را در README و خبرها بگذار.</p>
    <p><b>چرا برای ما:</b> سئوی فارسی + مستندسازی عمومی مسیر ساخت پروژه — برای رزومهٔ دانشجویی فوق‌العاده است و هزینه‌اش صفر.</p></div>

  <div class="warn"><span class="t">بررسی‌شده اما فعلاً تأییدنشده:</span>
    ویرگول (virgool.io) و TINA News در بررسیِ بیرونیِ این سند پاسخ ندادند (ممکن است از داخل ایران باز شوند — دستی چک کن). ایسنا پشت دیوار Cloudflare بود و دامنه‌های نمایشگاه ایران‌هلث هم واکنش ندادند؛ قبل از پیچ، حتماً خودت از داخل ایران باز بودنشان را تست کن.</div>

  <div class="chapter-header"><span class="kicker">بخش ۲</span>
    <h2>پلتفرم‌های بین‌المللی برای لانچ محصول</h2><div class="divider"></div></div>

  <div class="site"><h4>۱) Product Hunt <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://www.producthunt.com</span>
    <p><b>چیست:</b> معروف‌ترین سکوی لانچ روزانهٔ محصولات دیجیتال دنیا.</p>
    <p><b>نحوهٔ ثبت:</b> ثبت‌نام → ساخت صفحهٔ محصول (نام، تگ‌لاین، اسکرین‌شات، لینک دمو) از مسیر انتشار محصول (<code dir="ltr">/p/new</code>) → انتخاب روز لانچ. ترفند رایج جامعه: لانچ در ابتدای هفته و ساعت ۰۰:۰۱ به وقت PT؛ در روز لانچ باید آنلاین باشی و به هر کامنت جواب بدهی.</p>
    <p><b>چرا برای ما:</b> بهترین «تست اعتبار بین‌المللی»؛ بازخورد واقعی سازنده‌ها + بک‌لینک معتبر برای رزومه.</p></div>

  <div class="site"><h4>۲) Hacker News — «Show HN» <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://news.ycombinator.com</span>
    <p><b>چیست:</b> فروم اصلی دنیای استارتاپ؛ بخش «Show HN» مخصوص معرفی کار شخصی خودت است.</p>
    <p><b>نحوهٔ ثبت:</b> صفحهٔ ارسال <span class="url">https://news.ycombinator.com/submit</span> — عنوان ساده بدون تبلیغ: <code dir="ltr">Show HN: Dr247 — Persian telemedicine PWA with free AI lab-report analysis</code> + لینک دمو. قوانین: <span class="url">https://news.ycombinator.com/newsguidelines.html</span> (بدون حروف بزرگ/علامت تعجب در تیتر، بدون تبلیغ صریح).</p>
    <p><b>چرا برای ما:</b> پروژهٔ دانشجوییِ فنی در HN خیلی خوب دیده می‌شود؛ بازخورد فنیِ بی‌رحمانه اما طلایی.</p></div>

  <div class="site"><h4>۳) BetaList <span class="tag tag-free">ارسال رایگان</span> <span class="tag tag-paid">انتشار معمولاً پولی/نوبت طولانی</span></h4>
    <span class="url">https://betalist.com</span>
    <p><b>نحوهٔ ثبت:</b> فرم <span class="url">https://betalist.com/submit</span> — آدرس سایت + توضیح + اسکرین‌شات؛ «هیچ‌چیز منتشر نمی‌شود تا خودت تأیید کنی».</p>
    <p><b>چرا برای ما:</b> دقیقاً برای محصولات اولیه ساخته شده؛ صف انتظار کاربر اولیه می‌سازد.</p></div>

  <div class="site"><h4>۴) Reddit — r/SideProject و r/HealthTech <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://www.reddit.com/r/SideProject/</span>
    <p><b>نحوهٔ ثبت:</b> اکانت بساز، قوانین هر ساب‌ردیت را بخوان؛ در r/SideProject معرفی مستقیم بلااشکال است و در <span class="url">https://www.reddit.com/r/HealthTech/</span> بهتر است به‌شکل «درس‌آموختهٔ ساخت» (build log) بنویسی، نه تبلیغ.</p>
    <p><b>چرا برای ما:</b> r/HealthTech مخاطب متخصص سلامت دیجیتال دارد؛ r/SideProject برای پروژهٔ دانشجویی ایده‌آل است.</p></div>

  <div class="site"><h4>۵) Devpost — هکاتون‌ها <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://devpost.com</span>
    <p><b>چیست:</b> بزرگ‌ترین سکوی هکاتون‌ها و پروژه‌های دانشجویی دنیا؛ فهرست زندهٔ هکاتون‌های باز از API رسمی قابل دیدن است: <span class="url">https://devpost.com/api/hackathons</span></p>
    <p><b>نحوهٔ ثبت:</b> عضویت → ثبت‌نام در یک هکاتون «health/AI» → آپلود پروژه با لینک گیتهاب و ویدیو؛ یا افزودن پروژه به پورتفولیوی خودت.</p>
    <p><b>چرا برای ما:</b> «دانشجویی بودن» این‌جا امتیاز است؛ شرکت در هکاتون سلامت با همین محصول کاملاً واقع‌بینانه است.</p></div>

  <div class="site"><h4>۶) Indie Hackers <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://www.indiehackers.com</span>
    <p><b>نحوهٔ ثبت:</b> ثبت‌نام → پست «چطور دکتر۲۴۷ را ساختم» از مسیر <code dir="ltr">/new-post</code> یا ساخت صفحهٔ محصول <code dir="ltr">/product/…</code> (هر دو مسیر در robots.txt رسمی تأیید شد).</p>
    <p><b>چرا برای ما:</b> فرمت «ساخت در ملاءعام (build in public)» بهترین راه اعتبارسازی محصول اولیه بدون بودجه است.</p></div>

  <div class="site"><h4>۷) گیتهاب — ویترین بین‌المللی <span class="tag tag-free">رایگان</span></h4>
    <span class="url">https://github.com</span>
    <p>خودش پلتفرم معرفی است: تاپیک‌های <span class="url">https://github.com/topics/health</span> و <span class="url">https://github.com/topics/telemedicine</span> مخاطب واقعی دارند و بعد از انتشار مخزن، درخواست PR به فهرست معروف <span class="url">https://github.com/kakoni/awesome-healthcare</span> را بده. (جزئیات کامل در سند «آموزش آپلود در گیتهاب».)</p></div>

  <div class="chapter-header"><span class="kicker">بخش ۳</span>
    <h2>کنفرانس‌ها و رویدادها</h2><div class="divider"></div></div>
  <h3>ایرانی</h3>
  <ul class="check">
    <li><b>ایوند — رویدادهای استارتاپی/سلامت:</b> تنها کانال تأییدشده برای یافتن رویدادهای زنده؛ از <span class="url">https://evand.com/events</span> رویدادهای سلامت و هوش مصنوعی را فیلتر کن.</li>
    <li><b>نمایشگاه بین‌المللی سلامت ایران («ایران هلث» — محل نمایشگاه‌های بین‌المللی تهران):</b> مهم‌ترین رویداد فیزیکی صنعت سلامت؛ در این بررسی از بیرون باز نشد — تاریخ و دبیرخانه را از داخل ایران استعلام کن (جست‌وجوی «ایران هلث» در گوگل + پیج رسمی نمایشگاه).</li>
    <li><b>کنفرانس‌های سلامت دیجیتال دانشگاهی:</b> برای پروژهٔ پایان‌ترم، کم‌هزینه‌ترین و واقع‌بینانه‌ترین گزینه، ارائه در گردهمایی‌های دانشکده/دانشگاه خودت است — از بخش رویدادهای دانشگاه اعلامیه‌ها را دنبال کن.</li>
    <li><b>وبینار خودت در ایوند:</b> با تعرفهٔ تأییدشدهٔ ایوند، یک وبینار معرفی رایگان بگذار — عملاً «کنفرانس اختصاصی محصول» با هزینهٔ نزدیک صفر.</li>
  </ul>
  <h3>خارجی (پذیرش عمومی/دانشجویی)</h3>
  <ul class="check">
    <li><b>Devpost Hackathons:</b> آنلاین و رایگان؛ بهترین شروع برای یک محصول دانشجویی.</li>
    <li><b>Web Summit (برنامهٔ استارتاپ‌ها):</b> <span class="url">https://websummit.com/startups</span> — بزرگ‌ترین گردهمایی استارتاپی دنیا؛ برای فاز فعلی فقط هدف میان‌مدت (انتخاب/بلیت معمولاً پولی).</li>
    <li><b>جوایز سلامت‌فناوری (HIMSS، MedTech Breakthrough، Galen Growth):</b> برای فاز رشد بعدی؛ فرم‌های ثبت‌شان در این بررسی قابل راستی‌آزمایی نبود — بعد از تثبیت محصول پیگیری کن.</li>
  </ul>

  <div class="chapter-header"><span class="kicker">بخش ۴</span>
    <h2>نکات معرفی در گیتهاب + پروژه‌های مشابه</h2><div class="divider"></div></div>
  <div class="steps">
    <div class="step"><span class="h">README استاندارد و دوزبانه</span><p>ساختار رسمی گیتهاب: معرفی یک‌پاراگرافی ← دموی زنده ← اسکرین‌شات/GIF ← معماری ← اجرای محلی ← نقشهٔ راه. برای مخاطب بین‌المللی، بالا انگلیسی و پایین فارسی. الگوی کامل و آماده در سند «آموزش آپلود در گیتهاب» هست.</p></div>
    <div class="step"><span class="h">تاپیک‌های درست</span><p><code dir="ltr">health · telemedicine · digital-health · nextjs · react · typescript · ai · pwa · persian · farsi · rtl · prisma · sqlite</code></p></div>
    <div class="step"><span class="h">لایسنس MIT + سلب مسئولیت پزشکی</span><p>مخزن متن‌بازِ دارای لایسنس اعتبار بیشتری دارد؛ و جملهٔ «خروجی هوش مصنوعی جایگزین تشخیص پزشک نیست» در README، در حوزهٔ سلامت چند برابر اعتماد می‌سازد.</p></div>
  </div>
  <table>
    <tr><th style="width:34%">پروژهٔ مشابه (متن‌باز)</th><th>برای چه نگاه کنی</th></tr>
    <tr><td class="k">opensource-emr/Telemedicine</td><td>نزدیک‌ترین به دکتر۲۴۷ — تله‌مدیسین رایگان با تماس تصویری؛ README ساده‌وش را الگو بگیر</td></tr>
    <tr><td class="k">masslight/ottehr</td><td>سامانه نوبت‌دهی/پرونده production-ready — مستندسازی راه‌اندازی‌اش درس‌دادنی است</td></tr>
    <tr><td class="k">miroslavpejic85/mirotalkc2c</td><td>ویدئوکنفرانس WebRTC سلف‌هاست — README دوزبانه + بج‌ها + دموی زنده، بهترین نمونهٔ معرفی</td></tr>
    <tr><td class="k">kakoni/awesome-healthcare</td><td>فهرست جمع‌بندی نرم‌افزارهای متن‌باز سلامت — بعد از انتشار، درخواست اضافه‌شدن بده</td></tr>
  </table>

  <div class="chapter-header"><span class="kicker">بخش ۵</span>
    <h2>نقشهٔ راه معرفی — ترتیب پیشنهادی ۵ گامی</h2><div class="divider"></div></div>
  <div class="prio"><b>گام ۰ — همین هفته (پیش‌نیاز همه‌چیز):</b> عمومی‌کردن مخزن گیتهاب با README دوزبانه + MIT + تاپیک‌ها + ویدیوی دموی آپارات. <b>چرا اول؟</b> بقیهٔ کانال‌ها به یک «لینک قابل اعتماد» نیاز دارند؛ این گام برای رزومهٔ تو هم بیشترین بازدهٔ دائمی را دارد.</div>
  <div class="prio"><b>گام ۱ — معرفی داخلی (رایگان، سریع‌ترین اثر):</b> ایمیل/فرم پیشنهاد خبر به زومیت (سکشن پزشکی و سلامت) و دیجیاتو + اطلاعیه به ایتنا و سلامت‌نیوز. <b>چرا:</b> رسانه‌های فارسی همان هفته مخاطب هدف می‌آورند و لینک خبر رسمی برای رزومهٔ داخل ایران وزن اصلی را دارد.</div>
  <div class="prio"><b>گام ۲ — لانچ بین‌المللی (رایگان):</b> یک پست «Show HN» در هکرنیوز + معرفی در r/SideProject و پست درس‌آموخته‌ها در r/HealthTech. <b>چرا:</b> رایگان و فوری؛ برای محصول دانشجوییِ فنی بیشترین بازخورد فنی را می‌دهد.</div>
  <div class="prio"><b>گام ۳ — لانچ رسمی Product Hunt:</b> بعد از تثبیت گام‌های ۰ تا ۲؛ اسکرین‌شات‌ها، تگ‌لاین انگلیسی و روزِ پاسخ‌گویی آماده باشد. <b>چرا بعد:</b> PH ترافیک یک‌روزهٔ بزرگ می‌دهد ولی فقط وقتی نتیجه می‌دهد که محصول و README بالغ باشند.</div>
  <div class="prio"><b>گام ۴ — رویداد ایرانی:</b> وبینار رایگان معرفی در ایوند + ثبت پروژه در یک هکاتون سلامت در Devpost. <b>چرا:</b> هر دو رایگان و تأییدشده‌اند؛ رویداد محتوای تازه برای رسانه‌ها و رزومه می‌سازد.</div>
  <div class="prio"><b>گام ۵ — بعدی/اختیاری:</b> BetaList (اگر پلن باب میل بود)، نسخهٔ اندروید در کافه‌بازار با PWABuilder، وبلاگ چنج‌لاگ در بلاگفا، و در فاز رشد: Web Summit و جوایز سلامت‌فناوری.</div>
  <div class="card"><h3>جمع‌بندی یک‌خطی</h3>
    <p>گیتهاب → رسانه‌های ایرانی (زومیت/دیجیاتو/ایتنا/سلامت‌نیوز) → Show HN و Reddit → Product Hunt → ایوند/Devpost → کافه‌بازار و BetaList.</p></div>

  <div class="foot" style="text-align:center;margin-top:34px;font-size:11px;color:#7fa8a1">
    نقشهٔ معرفی محصول — دکتر۲۴۷ | ساخته‌شده با ❤️ توسط H.F | dr247.ir
  </div>
</div>
</body>
</html>'''

open(OUT, "w", encoding="utf-8").write(html)
print("pitch-sites.html written:", len(html) // 1024, "KB")
