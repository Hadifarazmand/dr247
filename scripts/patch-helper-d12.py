#!/usr/bin/env python3
# patch-helper-d12.py — تغییر ۳ کاربر: افزودن «کدهای جدید دی ۱۴۰۵» به فایل کدهای کمک‌کننده
import pathlib

P = pathlib.Path("/home/z/my-project/download/کدهای-کمک-کننده-دکتر۲۴۷.html")
s = P.read_text(encoding="utf-8")

NEW_CH = """
  <div class="chapter"><h2>۱۲<span>کدها و کلیدهای جدید دی ۱۴۰۵ — با توضیح تک‌تک</span></h2>
  <p>کدهایی که با تغییرهای ۱۲گانهٔ این نسخه اضافه شده‌اند؛ هر کد یک‌بار توضیح داده شده تا دقیقاً بدانی چه می‌کند.</p>

  <div class="codecard"><div class="t">وضعیت نصب/آپدیت — بدون حلقه و بدون رفرش (تغییر ۸)</div>
  <pre dir="ltr">bash /opt/dr247/deploy/safe-install.sh status</pre>
  <p><b>توضیح:</b> اگر کنسول وسط نصب بسته شد، این دستور یک‌بار وضعیت فعلی نصب را می‌گوید (در جریان است / تکمیل شد / خطا) و بلافاصله خارج می‌شود — دیگر هیچ نمایشگر رفرش‌شونده‌ای وجود ندارد. <b>کجا:</b> کنسول WinSCP (Ctrl+T).</p></div>

  <div class="codecard"><div class="t">دیدن لاگ کامل نصب (خروج با Ctrl+C)</div>
  <pre dir="ltr">tail -f /var/log/dr247-install.log</pre>
  <p><b>توضیح:</b> لاگ خام همهٔ مراحل نصب. این هم «دنبال‌کنندهٔ زنده» است ولی فقط خط جدید را چاپ می‌کند؛ صفحه را پاک نمی‌کند. برای خروج Ctrl+C — نصب آسیب نمی‌بیند.</p></div>

  <div class="codecard"><div class="t">کلید محتوایی پیام تخفیف (تغییر ۱۱)</div>
  <pre dir="ltr">discount.codeMessage</pre>
  <p><b>توضیح:</b> کلید «متن راهنمای کد تخفیف» در سیستم مدیریت محتوا. از تب «تخفیف‌ها» پنل ادمین با کادر «پیام راهنمای کد تخفیف در سایت (متن دلخواه شما)» ویرایش می‌شود؛ مقدارش در جدول SiteContent ذخیره می‌شود و در بنر تخفیف سایت نمایش داده می‌شود. پیش‌فرض کد: «کد را کپی کن و هنگام ویزیت وارد کن».</p></div>

  <div class="codecard"><div class="t">نسخهٔ نگهداری دادهٔ مرورگر — پاک‌سازی خودکار دادهٔ قدیمی (تغییر ۹)</div>
  <pre dir="ltr">src/lib/storage-reset.ts  →  export const STORAGE_VER = "v3-2026-12-19";</pre>
  <p><b>توضیح:</b> با هر آپدیتی که شکل داده‌های مرورگر عوض شود، فقط این رشته را به <code dir="ltr">v4-...</code> تغییر بده؛ در اولین باز شدن، همهٔ کلیدهای <code dir="ltr">dr247_*</code> قدیمی در مرورگرها پاک می‌شوند (شناسهٔ ناشناس آمار حفظ می‌شود). همین ماژول ریشهٔ «این صفحه روی ویندوز باز نمی‌شد» را حل کرد.</p></div>

  <div class="codecard"><div class="t">نسخهٔ کش سرویس‌ورکر</div>
  <pre dir="ltr">public/sw.js  →  const CACHE = "dr247-shell-v3";</pre>
  <p><b>توضیح:</b> پوستهٔ آفلاین PWA. با تغییر فایل‌های پوسته، این نسخه را بالا ببر (v3 → v4) تا کش‌های قدیمی در activate حذف شوند. معمولاً هم‌زمان با STORAGE_VER تغییر می‌کند.</p></div>

  <div class="codecard"><div class="t">سقف زمانی تحلیل آزمایش (تغییر ۵)</div>
  <pre dir="ltr">src/app/api/lab/analyze/route.ts  →  const CLOUD_MAX_WAIT_MS = 9_000;
src/lib/lab-ocr.ts  →  TOTAL_BUDGET_MS = 8_500 ; PASS_BUDGET_MS = 4_200</pre>
  <p><b>توضیح:</b> ابر حداکثر ۹ ثانیه فرصت دارد؛ OCR محلی بودجهٔ کل ۸٫۵ ثانیه (هر گذر ۴٫۲). اگر سرور کندتر بود و خوانش ناقص می‌شد، این دو عدد را کمی بالا ببر؛ برای سرعت بیشتر پایین بیاور. تضمین «زیر ۱۰ ثانیه» به این بودجه‌ها وابسته است.</p></div>

  <div class="codecard"><div class="t">تست سریع موتور محلی تحلیل (بدون ابر)</div>
  <pre dir="ltr">curl -s -F "file=@/tmp/lab-test.png" -F "type=full" -F "force=local" http://localhost:3000/api/lab/analyze</pre>
  <p><b>توضیح:</b> <code dir="ltr">force=local</code> حتی اگر کلید ابری پیکربندی شده باشد، فقط موتور محلی را می‌آورد — برای تست OCR و موتور تخصصی روی سرور واقعی. جواب JSON با <code dir="ltr">mode=local</code> می‌آید.</p></div>

  <div class="codecard"><div class="t">دکمهٔ ترجمهٔ گوگل — کوکی استاندارد (تغییر ۱)</div>
  <pre dir="ltr">src/components/translate-suggest.tsx</pre>
  <p><b>توضیح:</b> کامپوننت دکمهٔ «ترجمه» در سربرگ. ترجمه با ویجت رسمی گوگل و کوکی <code dir="ltr">googtrans=/fa/XX</code> انجام می‌شود؛ بدون کلید و بدون هزینه. اگر خواستی زبان‌های پیشنهادی را عوض کنی، فهرست <code dir="ltr">LANGS</code> در همین فایل است.</p></div>

  <div class="codecard"><div class="t">مرز خطای هر صفحه — ViewErrorBoundary (تغییر ۹)</div>
  <pre dir="ltr">src/components/view-error-boundary.tsx</pre>
  <p><b>توضیح:</b> اگر یک صفحه خطا بدهد، فقط همان صفحه با کارت «بارگذاری دوباره» جایگزین می‌شود و بقیهٔ سایت سالم می‌ماند. خطاهای Chunk (فایل JS قدیمی بعد از آپدیت) یک‌بار خودکار رفرش سخت می‌شوند.</p></div>
  </div>
"""

# insert before the final checklist chapter (چک‌لیست بعد از هر آپدیت)
anchor = "چک‌لیست بعد از هر آپدیت"
i = s.find(anchor)
if i == -1:
    raise SystemExit("anchor not found")
start = s.rfind('<div class="chapter">', 0, i)
s = s[:start] + NEW_CH + s[start:]

P.write_text(s, encoding="utf-8")
print("patched helper:", len(s))
