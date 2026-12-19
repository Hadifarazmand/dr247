import { Wrench, Stethoscope, Clock3, ShieldCheck } from "lucide-react";

/**
 * صفحهٔ «سایت در حال تعمیر است» — حالت تعمیر (Maintenance Mode)
 * کامپوننت سمت سرور؛ بدون هیچ جاوااسکریپت — پیش از لودشدن حتی یک خط از اپ
 * نمایش داده می‌شود و به هیچ وجه اجازهٔ ورود به سایت را نمی‌دهد.
 * تنها مسیر پنل مدیریت (لینک مخفی ادمین) از این قاعده مستثناست تا بتواند
 * تعمیر را خاموش کند.
 */
export function MaintenanceScreen() {
  return (
    <div
      dir="rtl"
      lang="fa"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#07131b] px-4 text-white"
    >
      {/* پس‌زمینهٔ گرافیکی: گرادیان عمیق + حباب‌های شناور + شبکه نقطه‌ای */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(1200px 600px at 85% -10%, rgba(20,184,166,0.28), transparent 60%), radial-gradient(900px 500px at -10% 110%, rgba(16,185,129,0.22), transparent 55%), linear-gradient(160deg, #07131b 0%, #0b1f28 45%, #07131b 100%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
          maskImage:
            "radial-gradient(700px 420px at 50% 42%, black, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(700px 420px at 50% 42%, black, transparent 75%)",
        }}
      />
      {/* حباب‌های شناور */}
      <div className="blob absolute -top-24 right-[-70px] h-80 w-80 bg-teal-500/25" aria-hidden />
      <div className="blob absolute bottom-[-90px] left-[-60px] h-96 w-96 bg-emerald-500/20" aria-hidden />
      <div className="blob absolute top-1/3 left-1/4 h-40 w-40 bg-cyan-400/15 [animation-delay:1.2s]" aria-hidden />

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        {/* نشان دکتر ۲۴۷ */}
        <div className="flex items-center gap-3">
          <span className="relative flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-400 to-emerald-600 shadow-2xl shadow-teal-500/30">
            <Stethoscope className="h-8 w-8 text-white" />
          </span>
          <span className="text-2xl font-black tracking-tight">
            دکتر<span className="text-teal-400">۲۴۷</span>
          </span>
        </div>

        {/* آیکون چرخ‌دنده/آچار با حلقه پالس */}
        <div className="relative mt-10">
          <span className="absolute inset-0 -m-3 rounded-full border-2 border-teal-400/40 animate-ping" aria-hidden />
          <span
            className="relative flex h-24 w-24 items-center justify-center rounded-full border border-teal-400/30 bg-white/[0.06] backdrop-blur"
            aria-hidden
          >
            <Wrench className="h-11 w-11 text-teal-300" />
          </span>
        </div>

        <h1 className="mt-8 text-3xl font-black leading-snug sm:text-4xl">
          سایت در حال تعمیر است
        </h1>
        <p className="mt-4 max-w-lg text-base leading-8 text-white/70 sm:text-lg">
          لطفاً در زمانی دیگر امتحان کنید.
        </p>
        <p className="mt-2 max-w-md text-sm leading-7 text-white/50">
          تیم فنی دکتر ۲۴۷ در حال ارتقای سامانه است تا خدمت بهتری به شما ارائه دهد؛
          خیلی زود با همان آدرس dr247.ir در خدمت شما خواهیم بود.
        </p>

        {/* سه ویژگی کوچک اعتمادساز */}
        <div className="mt-10 grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3.5 backdrop-blur">
            <ShieldCheck className="mx-auto h-5 w-5 text-teal-300" />
            <p className="mt-2 text-xs font-bold text-white/80">اطلاعات شما محفوظ است</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3.5 backdrop-blur">
            <Clock3 className="mx-auto h-5 w-5 text-teal-300" />
            <p className="mt-2 text-xs font-bold text-white/80">به‌زودی دوباره فعال می‌شویم</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3.5 backdrop-blur">
            <Stethoscope className="mx-auto h-5 w-5 text-teal-300" />
            <p className="mt-2 text-xs font-bold text-white/80">پزشکان آمادهٔ خدمت‌رسانی‌اند</p>
          </div>
        </div>

        <p className="mt-10 text-[11px] text-white/40">
          پذیرش هوشمند پزشکی دکتر ۲۴۷ — پاسخگو، شبانه‌روزی
        </p>
      </main>
    </div>
  );
}
