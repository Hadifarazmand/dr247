"use client";

/* ============================================================
   InstallPrompt — پیشنهاد نصب «اپ دکتر۲۴۷» روی دستگاه کاربر
   (خواست ۹ کاربر: چه در موبایل چه در ویندوز، وقتی سایت بالا می‌آید
   کاربر بفهمد سایت اپ هم می‌شود)

   رفتار بر اساس پلتفرم:
   • اندروید/ویندوز/کروم‌پایه → رویداد استاندارد beforeinstallprompt را
     می‌گیریم و با دکمهٔ «نصب» خودِ مرورگر، اپ را مستقیم نصب می‌کنیم.
   • iOS/Safari → دکمهٔ نصب استاندارد ندارد؛ راهنمای شفاف «اشتراک ←
     افزودن به صفحهٔ اصلی» با آیکون‌ها نشان داده می‌شود.

   قواعد نزاحتی (مهم — تجربهٔ کاربر):
   • فقط بعد از ۹ ثانیه از ورود نشان داده می‌شود تا لود اولیه مختل نشود
   • بعد از بستن، ۱۴ روز دوباره نشان داده نمی‌شود
   • بعد از نصب موفق، هرگز دوباره نشان داده نمی‌شود
   • داخل پنل‌های مدیریتی نشان داده نمی‌شود
   ============================================================ */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Share2, Smartphone, X } from "lucide-react";
import { toFaDigits } from "@/lib/types";

/* رویداد نصب استاندارد — در تایپ‌های lib.dom قدیمی نیست */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SUPPRESS_DAYS = 14;
const SUPPRESS_MS = SUPPRESS_DAYS * 24 * 60 * 60 * 1000;
const SHOW_AFTER_MS = 9_000;

function suppressedRecently(): boolean {
  try {
    const last = Number(localStorage.getItem("dr247_install_suppressed") ?? "0");
    return Date.now() - last < SUPPRESS_MS;
  } catch {
    return false;
  }
}
function suppress() {
  try {
    localStorage.setItem("dr247_install_suppressed", String(Date.now()));
  } catch {
    /* ignore */
  }
}
function installedMarked(): boolean {
  try {
    return localStorage.getItem("dr247_installed") === "1";
  } catch {
    return false;
  }
}

function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPhone|iPod/.test(ua) || (/iPad/.test(ua) && !/CriOS|FxiOS/.test(ua));
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  /* اگر اپ همین حالا نصب‌شده اجرا می‌شود، دیگر پیشنهاد نمی‌دهیم */
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function InstallPrompt({ view }: { view: string }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [iosGuide, setIosGuide] = useState(false);
  const [installing, setInstalling] = useState(false);
  const shownOnceRef = useRef(false);

  useEffect(() => {
    /* داخل پنل‌های مدیریتی هیچ پیشنهادی نشان داده نمی‌شود */
    if (["admin", "doctor-auth", "doctor-dashboard", "accountant", "psych-dashboard", "psych-room"].includes(view)) return;

    const canShow = () =>
      !shownOnceRef.current &&
      !installedMarked() &&
      !isStandalone() &&
      !suppressedRecently() &&
      (deferred !== null || isIOS());

    const timer = setTimeout(() => {
      if (canShow()) {
        setVisible(true);
        shownOnceRef.current = true;
        if (isIOS()) setIosGuide(true);
      }
    }, SHOW_AFTER_MS);

    const onBip = (e: Event) => {
      /* رویداد استاندارد نصب را برای استفادهٔ بعدی می‌گیریم */
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      try {
        localStorage.setItem("dr247_installed", "1");
      } catch {
        /* ignore */
      }
      setVisible(false);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [view, deferred]);

  const install = async () => {
    if (!deferred) return;
    setInstalling(true);
    try {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === "accepted") {
        try {
          localStorage.setItem("dr247_installed", "1");
        } catch {
          /* ignore */
        }
      } else {
        suppress();
      }
      setDeferred(null);
    } finally {
      setInstalling(false);
      setVisible(false);
    }
  };

  const dismiss = () => {
    suppress();
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 80 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-3 z-[90] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[380px]"
          role="dialog"
          aria-label="پیشنهاد نصب اپ دکتر ۲۴۷"
        >
          <div className="overflow-hidden rounded-3xl border border-teal-200/80 bg-white/95 shadow-2xl shadow-teal-900/20 backdrop-blur dark:border-teal-500/30 dark:bg-[#0c1f1d]/95">
            {/* نوار بالای کارت */}
            <div className="flex items-center gap-3 bg-gradient-to-l from-teal-600 to-emerald-500 px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 text-white">
                <Smartphone className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-white">اپ دکتر ۲۴۷ را نصب کن</p>
                <p className="text-[10px] font-semibold text-teal-50/90">
                  سریع‌تر، بدون جستجوی دوباره، مثل یک اپ واقعی
                </p>
              </div>
              <button
                onClick={dismiss}
                aria-label="بستن پیشنهاد نصب"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-4 py-3.5">
              {iosGuide ? (
                /* راهنمای iOS — دکمهٔ نصب استاندارد ندارد */
                <div className="space-y-2">
                  <p className="text-[11.5px] font-bold leading-6 text-slate-700 dark:text-slate-200">
                    روی آیفون/آیپد نصب به این شکل است:
                  </p>
                  <ol className="space-y-1.5 text-[11px] leading-6 text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-500/15 text-[9px] font-black text-teal-600 dark:text-teal-400">
                        ۱
                      </span>
                      دکمهٔ
                      <Share2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                      <span dir="ltr">Share</span> پایین مرورگر Safari را بزن
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-500/15 text-[9px] font-black text-teal-600 dark:text-teal-400">
                        ۲
                      </span>
                      گزینهٔ «افزودن به صفحهٔ اصلی» / <span dir="ltr">Add to Home Screen</span> را انتخاب کن
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-500/15 text-[9px] font-black text-teal-600 dark:text-teal-400">
                        ۳
                      </span>
                      دکمهٔ <span className="font-bold">افزودن</span> را بزن — آیکون دکتر۲۴۷ روی گوشی‌ات می‌نشیند
                    </li>
                  </ol>
                </div>
              ) : (
                <p className="text-[11.5px] font-semibold leading-6 text-muted-foreground">
                  با نصب اپ، دکتر۲۴۷ همیشه یک لمس با توست؛ بدون تبلیغات مرورگر، با آیکون اختصاصی روی گوشی یا ویندوزت.
                </p>
              )}

              <div className="mt-3 flex items-center gap-2">
                {!iosGuide && (
                  <button
                    onClick={install}
                    disabled={installing}
                    className="flex h-10 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-emerald-500 text-sm font-black text-white shadow-lg shadow-teal-500/25 transition hover:opacity-95 disabled:opacity-60"
                  >
                    <Download className={installing ? "h-4 w-4 animate-bounce" : "h-4 w-4"} />
                    نصب اپ
                  </button>
                )}
                <button
                  onClick={dismiss}
                  className="flex h-10 items-center rounded-2xl border border-slate-200 px-4 text-xs font-bold text-muted-foreground transition hover:bg-muted dark:border-slate-700"
                >
                  الان نه
                </button>
              </div>
              <p className="mt-2 text-center text-[9px] text-muted-foreground">
                نصب چند ثانیه بیشتر طول نمی‌کشد — بعد از {toFaDigits(14)} روز دوباره پیشنهاد می‌دهیم
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
