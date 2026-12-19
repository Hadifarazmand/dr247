#!/usr/bin/env python3
# patch-pitch-links.py — تغییر ۴ کاربر: افزودن «فهرست کامل همهٔ لینک‌ها» + رسانه‌های سلامت دیجیتال
import re, pathlib

P = pathlib.Path("/home/z/my-project/scripts/pdf-build/pitch-sites.html")
s = P.read_text(encoding="utf-8")

NEW_CHAPTER = """
<!-- ================= فهرست کامل لینک‌ها (تغییر ۴ کاربر) ================= -->
<div class="chapter-header">
  <span class="kicker">تغییر ۴ کاربر — فصل جدید</span>
  <h2>فهرست کامل همهٔ لینک‌ها در یک نگاه</h2>
  <div class="divider"></div>
</div>
<p>همهٔ آدرس‌هایی که در این سند آمده، یک‌جا و در یک جدول — کافی است هر سطر را در مرورگر کپی کنی. ستون آخر می‌گوید در آن صفحه دقیقاً چه کاری انجام می‌دهی.</p>

<h3>الف — رسانه‌های ایرانی</h3>
<table>
  <tr><th>نام</th><th>آدرس دقیق</th><th>در آن صفحه چه کنم؟</th></tr>
  <tr><td>زومیت (خبرگزاری فناوری)</td><td class="cmd">https://www.zoomit.ir/contact-us/</td><td>فرم تماس با سردبیری؛ معرفی محصول + پرس دربارهٔ کاوری</td></tr>
  <tr><td>زومیت (تبلیغات/همکاری)</td><td class="cmd">https://www.zoomit.ir/advertisement/</td><td>اگر خواستی تبلیغ حرفه‌ای سفارش بدهی</td></tr>
  <tr><td>دیجیاتو</td><td class="cmd">https://digiato.com/contact</td><td>فرم ارتباط با تحریریه برای پیشنهاد معرفی</td></tr>
  <tr><td>دیجیاتو (تبلیغات)</td><td class="cmd">https://digiato.com/tablighat</td><td>اطلاع‌رسانی سفارش تبلیغ</td></tr>
  <tr><td>ایتنا (ITNA)</td><td class="cmd">https://itna.ir</td><td>خبرگزاری فناوری؛ از بخش تماس پیشنهاد خبر بفرست</td></tr>
  <tr><td>سلامت‌نیوز</td><td class="cmd">https://salamatnews.com</td><td>رسانهٔ حوزهٔ سلامت؛ معرفی محصول سلامت‌محور</td></tr>
  <tr><td>ورگول (انتشار متن معرفی)</td><td class="cmd">https://virgool.io</td><td>یک پست بلند معرفی دکتر۲۴۷ بنویس؛ خوانندهٔ زیادی دارد</td></tr>
  <tr><td>آپارات (ویدیو معرفی)</td><td class="cmd">https://www.aparat.com</td><td>ویدیوی ۳۰ ثانیهٔ معرفی را بارگذاری کن</td></tr>
  <tr><td>کافه‌بازار (توسعه‌دهندگان)</td><td class="cmd">https://developers.cafebazaar.ir/fa</td><td>اگر نسخهٔ اپ اندروید ساختی، ثبت اپ این‌جاست</td></tr>
  <tr><td>ایوند (رویدادها)</td><td class="cmd">https://evand.com/events</td><td>رویدادهای استارتاپی و سلامت؛ برو و شبکه‌سازی کن</td></tr>
</table>

<h3>ب — پلتفرم‌های بین‌المللی لانچ</h3>
<table>
  <tr><th>نام</th><th>آدرس دقیق</th><th>در آن صفحه چه کنم؟</th></tr>
  <tr><td>Product Hunt</td><td class="cmd">https://www.producthunt.com/posts/new</td><td>صفحهٔ مستقیم ثبت محصول جدید (فقط انگلیسی)</td></tr>
  <tr><td>Hacker News</td><td class="cmd">https://news.ycombinator.com/submit</td><td>ارسال لینک معرفی (Title + URL)</td></tr>
  <tr><td>BetaList</td><td class="cmd">https://betalist.com/submit</td><td>ثبت محصول در مرحلهٔ بتا — بازخورد اولیه می‌گیری</td></tr>
  <tr><td>Reddit — SideProject</td><td class="cmd">https://www.reddit.com/r/SideProject/</td><td>پست معرفی با اسکرین‌شات</td></tr>
  <tr><td>Reddit — HealthTech</td><td class="cmd">https://www.reddit.com/r/HealthTech/</td><td>معرفی تخصصی برای جامعهٔ سلامت دیجیتال</td></tr>
  <tr><td>Devpost</td><td class="cmd">https://devpost.com</td><td>هاکاتون‌های سلامت؛ پروژه را ثبت و نمایش بده</td></tr>
  <tr><td>Indie Hackers</td><td class="cmd">https://www.indiehackers.com</td><td>کامیونیتی سازندگان محصول؛ داستان ساخت را بنویس</td></tr>
  <tr><td>GitHub — topic سلامت</td><td class="cmd">https://github.com/topics/health</td><td>پروژه‌های مشابه را ببین؛ مخزن خودت را کامل توصیف کن</td></tr>
  <tr><td>Awesome Healthcare</td><td class="cmd">https://github.com/kakoni/awesome-healthcare</td><td>فهرست معروف ابزارهای متن‌باز سلامت — برای الهام و دیدن رقبا</td></tr>
</table>

<h3>ج — رسانه‌ها و ژورنال‌های سلامت دیجیتال جهانی</h3>
<table>
  <tr><th>نام</th><th>آدرس دقیق</th><th>در آن صفحه چه کنم؟</th></tr>
  <tr><td>TechCrunch</td><td class="cmd">https://techcrunch.com/contact/</td><td>فرم ارسال خبر — برای داستان لانچ محصول</td></tr>
  <tr><td>MobiHealthNews</td><td class="cmd">https://www.mobihealthnews.com</td><td>رسانهٔ تخصصی سلامت موبایل — از بخش تماس پیشنهاد خبر</td></tr>
  <tr><td>Healthcare IT News</td><td class="cmd">https://www.healthcareitnews.com</td><td>اخبار فناوری سلامت؛ معرفی محصول به تحریریه</td></tr>
  <tr><td>Medgadget</td><td class="cmd">https://medgadget.com</td><td>بلاگ قدیمی تکنولوژی پزشکی؛ ارسال معرفی محصول</td></tr>
  <tr><td>Springwise</td><td class="cmd">https://www.springwise.com</td><td>ژورنال نوآوری؛ پروژه‌های خلاقانه را گزارش می‌کند</td></tr>
  <tr><td>Web Summit (STARTUPS)</td><td class="cmd">https://websummit.com/startups/</td><td>بزرگ‌ترین رویداد استارتاپی — سالانه اکتبر لیسبون</td></tr>
</table>
<div class="warn"><div class="t">نکتهٔ ارسال</div><p>برای رسانه‌های خارجی متن انگلیسی لازم است — یک پاراگراف معرفی + یک اسکرین‌شات آماده داشته باش. برای رسانه‌های ایرانی همان متن فارسی سند «معرفی عمومی» کافی است.</p></div>

"""

# insert the new chapter right after the first chapter-header block ends —
# simplest: before the chapter with «سایت‌های ایرانی برای معرفی محصول»
anchor = s.find("سایت‌های ایرانی برای معرفی محصول")
if anchor == -1:
    raise SystemExit("anchor not found")
# find the start of that chapter-header div
start = s.rfind('<div class="chapter-header">', 0, anchor)
s = s[:start] + NEW_CHAPTER + s[start:]

P.write_text(s, encoding="utf-8")
print("patched, new size:", len(s))
