/* ============================================================
   Dr247 Service Worker — قابلیت اپ‌شدن سایت (مورد ۱۱ کاربر)
   استراتژی‌ها:
   • ناوبری صفحات: شبکه اول؛ اگر اینترنت قطع بود، آخرین نسخهٔ کش‌شده
     یا پوستهٔ اصلی سایت باز می‌شود (خطای دایناسور دیده نمی‌شود)
   • فایل‌های استاتیک (CSS/JS/فونت/آیکون): کش اول — سریع و کم‌مصرف
   • API ها و سیگنالینگ تماس: هرگز توسط SW مدیریت نمی‌شوند — دادهٔ
     زندهٔ پزشکی و long-poll تماس باید همیشه مستقیم به سرور برود
   تغییر ۹ کاربر: نسخهٔ کش به v3 رفت؛ با هر آپدیتِ نیازمند پاک‌سازی،
   نسخه را بالا ببر تا در activate همهٔ کش‌های قدیمی حذف شوند و
   مرورگر هیچ‌وقت فایلِ نسخهٔ قبلی را نشناسد.
   ============================================================ */

const CACHE = "dr247-shell-v3";
const CORE = [
  "/",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/dr247-icon-192.png",
  "/dr247-icon-512.png",
  "/dr247-icon-180.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => Promise.allSettled(CORE.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* پیام «رفرش فوری» — به‌محض به‌روزرسانی SW، همهٔ تب‌های باز سایت تازه می‌شوند */
self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  /* API + سیگنالینگ — بدون دخالت SW (دادهٔ زنده) */
  if (url.pathname.startsWith("/api/")) return;

  /* ناوبری صفحات — شبکه اول با پشتیبان کش */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          /* آخرین نسخهٔ هر صفحه برای حالت آفلاین نگه‌داری می‌شود */
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match("/")) || Response.error())
    );
    return;
  }

  /* استاتیک‌ها — کش اول */
  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/fonts/") ||
    /\.(png|jpe?g|gif|svg|webp|ico|woff2?|css|js)$/.test(url.pathname);
  if (isStatic) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
            return res;
          })
      )
    );
  }
});
