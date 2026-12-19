"use client";

/* ============================================================
   پاپ‌آپ برخط نتیجه بررسی فیش واریزی
   - در صفحه گفت‌وگوی پذیرش و صفحه پیگیری، وضعیت پرداخت را هر ۸ ثانیه چک می‌کند
   - به‌محض تایید توسط مدیریت: پاپ‌آپ «فیش واریزی شما با موفقیت ثبت و تایید شد»
   - اگر فیش رد شود: پاپ‌آپ دلیل رد + راهنمای ارسال مجدد
   - فقط روی «تغییر وضعیت» پاپ‌آپ می‌دهد؛ وضعیت قبلی بیمار پاپ‌آپ ندارد
   ============================================================ */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { publicFetch } from "@/lib/api-client";
import { playDone } from "@/lib/sounds";

interface StatusResponse {
  payStatus: string;
  rejectNote?: string | null;
}

interface PaymentStatusWatcherProps {
  /** کد ویزیت DR247-… */
  code: string;
  /** جهت اطلاع‌رسانی به والد بعد از نمایش تایید */
  onVerified?: () => void;
}

export function PaymentStatusWatcher({ code, onVerified }: PaymentStatusWatcherProps) {
  const [popup, setPopup] = useState<null | { type: "verified" | "rejected"; note?: string | null }>(null);
  const lastStatusRef = useRef<string | null>(null);
  const announcedRef = useRef(false);
  const stopRef = useRef(false);

  useEffect(() => {
    if (!code) return;
    stopRef.current = false;

    const tick = async () => {
      try {
        const d = await publicFetch<StatusResponse>(`/api/payments/status?code=${encodeURIComponent(code)}`);
        if (stopRef.current) return;
        const prev = lastStatusRef.current;
        lastStatusRef.current = d.payStatus;
        /* فقط تغییر وضعیت به تایید/رد بعد از اولین خواندن پاپ‌آپ می‌دهد */
        if (prev !== null && !announcedRef.current) {
          if (d.payStatus === "verified") {
            announcedRef.current = true;
            playDone();
            setPopup({ type: "verified" });
            onVerified?.();
          } else if (d.payStatus === "rejected") {
            announcedRef.current = true;
            setPopup({ type: "rejected", note: d.rejectNote ?? null });
          }
        }
        /* بعد از رد، پایش ادامه دارد تا بیمار رسید جدید بفرستد و تایید شود */
        if (d.payStatus === "verified") stopRef.current = true;
      } catch {
        /* قطعی موقت شبکه — دوره بعد تلاش می‌شود */
      }
    };

    void tick();
    const t = setInterval(() => void tick(), 8000);
    return () => {
      stopRef.current = true;
      clearInterval(t);
    };
     
  }, [code]);

  return (
    <Dialog open={popup !== null} onOpenChange={(v) => !v && setPopup(null)}>
      <DialogContent className="max-w-sm rounded-3xl text-center" showCloseButton={false}>
        {popup?.type === "verified" ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <motion.span
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 15 }}
              className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/40"
            >
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full border-2 border-emerald-400"
                animate={{ scale: [1, 1.6], opacity: [0.8, 0] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              />
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full border-2 border-emerald-300"
                animate={{ scale: [1, 1.9], opacity: [0.6, 0] }}
                transition={{ duration: 1.4, repeat: Infinity, delay: 0.5 }}
              />
              <CheckCircle2 className="h-8 w-8" />
            </motion.span>
            <DialogTitle className="text-base font-black leading-7">
              فیش واریزی شما با موفقیت ثبت و تایید شد؛ از پرداخت شما سپاسگذاریم
            </DialogTitle>
            <p className="text-xs leading-6 text-muted-foreground">
              پرداخت شما تایید شد و ویزیت شما قابل شروع است؛ روند ویزیت را از همین صفحه دنبال کنید.
            </p>
            <Button onClick={() => setPopup(null)} className="btn-med h-10 w-full rounded-xl text-sm font-black">
              مشاهده ویزیت
            </Button>
          </div>
        ) : popup?.type === "rejected" ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 15 }}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-500 text-white shadow-xl shadow-rose-500/40"
            >
              <XCircle className="h-8 w-8" />
            </motion.span>
            <DialogTitle className="text-base font-black leading-7">فیش واریزی شما تایید نشد</DialogTitle>
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-bold leading-6 text-rose-600 dark:text-rose-300">
              دلیل: {popup.note || "مغایرت در بررسی فیش واریزی"}
            </p>
            <p className="text-xs leading-6 text-muted-foreground">
              لطفاً از صفحه پیگیری پرونده، عکس رسید درست را دوباره ارسال کنید.
            </p>
            <Button
              variant="outline"
              onClick={() => setPopup(null)}
              className="h-10 w-full rounded-xl text-sm font-black"
            >
              متوجه شدم
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
