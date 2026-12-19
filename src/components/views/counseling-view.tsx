"use client";

/* ============================================================
   خدمات روانکاوی و مشاوره — فرم ثبت اطلاعات از سمت کاربر
   کاربر اطلاعات خودش را ثبت می‌کند؛ بعد از ثبت موفق پیام
   «اطلاعات شما ثبت شد و با شما تماس گرفته خواهد شد» نمایش داده
   می‌شود. درخواست‌ها در پنل ادمین (تب روانکاوی و مشاوره) با
   اعلان فوری دیده و پیگیری می‌شوند.
   ============================================================ */

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Brain,
  CheckCircle2,
  Clock3,
  Copy,
  Hash,
  Loader2,
  Phone,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/utils";
import { postJSON } from "@/lib/api-client";
import { sanitizePhoneInput } from "@/lib/phone";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const TOPICS = [
  "اضطراب و استرس",
  "افسردگی و خلق پایین",
  "مشکلات خانواده و زناشویی",
  "مشاوره کودک و نوجوان",
  "اعتماد به نفس و شخصیت",
  "مشاوره شغلی و تحصیلی",
  "سایر موضوعات",
];

const TIME_SLOTS = ["صبح (۹ تا ۱۲)", "ظهر (۱۲ تا ۱۶)", "عصر (۱۶ تا ۲۰)", "شب (۲۰ تا ۲۳)", "هر زمان"];

export function CounselingView() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [topic, setTopic] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  /* کد پیگیری مشاوره — پس از ثبت برای مراجع نمایش داده می‌شود */
  const [trackCode, setTrackCode] = useState("");

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await postJSON<{ ok: boolean; message: string; trackCode?: string }>("/api/counseling", {
        name,
        phone,
        age: age ? Number(age) : undefined,
        topic,
        preferredTime,
        description,
      });
      toast.success("اطلاعات شما ثبت شد", { description: r.message });
      setTrackCode(r.trackCode ?? "");
      setDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ثبت اطلاعات");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-[2rem] border border-emerald-300/50 bg-gradient-to-b from-emerald-500/[0.08] to-transparent p-8 text-center shadow-xl"
        >
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", damping: 12, delay: 0.1 }}
            className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-xl shadow-emerald-500/30"
          >
            <CheckCircle2 className="h-10 w-10" />
          </motion.span>
          <h1 className="text-xl font-black">اطلاعات شما با موفقیت ثبت شد</h1>
          <p className="mx-auto mt-3 max-w-md text-sm font-semibold leading-7 text-muted-foreground">
            درخواست شما در سامانه ثبت و پیگیری می‌شود؛ کارشناسان ما به‌زودی آن را بررسی می‌کنند.
          </p>
          {trackCode && (
            <div className="mx-auto mt-5 max-w-xs rounded-2xl border border-fuchsia-400/40 bg-fuchsia-500/[0.06] p-4">
              <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-black text-fuchsia-600 dark:text-fuchsia-300">
                <Hash className="h-3.5 w-3.5" />
                کد پیگیری مشاوره شما
              </p>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyText(trackCode);
                  if (ok) toast.success("کد پیگیری کپی شد");
                }}
                className="group flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-fuchsia-400/60 bg-card px-3 py-2.5 transition-colors hover:bg-fuchsia-500/10"
                style={{ direction: "ltr" }}
                aria-label="کپی کد پیگیری"
              >
                <span className="text-lg font-black tracking-wider text-foreground">{trackCode}</span>
                <Copy className="h-4 w-4 text-fuchsia-500 transition-transform group-hover:scale-110" />
              </button>
              <p className="mt-2 text-[10.5px] font-semibold leading-5 text-muted-foreground">
                این کد را نگه دارید؛ با آن در صفحهٔ «پیگیری» وضعیت درخواست، مشاور و تماس صوتی را می‌بینید.
              </p>
            </div>
          )}
          <Button
            variant="outline"
            onClick={() => {
              setDone(false);
              setName("");
              setPhone("");
              setAge("");
              setTopic("");
              setPreferredTime("");
              setDescription("");
              setTrackCode("");
            }}
            className="mt-6 rounded-full border-primary/30 px-6"
          >
            ثبت درخواست جدید
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:py-12">
      {/* سربرگ */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 text-center"
      >
        <span className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-xl shadow-violet-500/30">
          <Brain className="h-8 w-8" />
        </span>
        <h1 className="text-2xl font-black sm:text-3xl">
          خدمات <span className="gradient-text">روانکاوی و مشاوره</span>
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm font-semibold leading-7 text-muted-foreground">
          هر موضوعی که می‌خواهید درباره‌اش حرف بزنید را همین‌جا ثبت کنید؛ کارشناسان ما در اولین فرصت با شما تماس می‌گیرند و
          همهٔ اطلاعات کاملاً محرمانه می‌ماند.
        </p>
      </motion.div>

      {/* فرم */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className="rounded-[2rem] border bg-card p-5 shadow-lg sm:p-7"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="c-name" className="text-xs font-black">
              نام و نام خانوادگی *
            </Label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="c-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً زهرا محمدی"
                className="h-11 rounded-xl pr-10"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-phone" className="text-xs font-black">
              شماره موبایل *
            </Label>
            <div className="relative">
              <Phone className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="c-phone"
                value={phone}
                onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                inputMode="numeric"
                placeholder="09xxxxxxxxx"
                className="h-11 rounded-xl pl-10 pr-10 text-left"
                style={{ direction: "ltr" }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-age" className="text-xs font-black">
              سن (اختیاری)
            </Label>
            <Input
              id="c-age"
              value={age}
              onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="مثلاً ۳۲"
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-time" className="text-xs font-black">
              زمان مناسب تماس
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {TIME_SLOTS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPreferredTime(t)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all",
                    preferredTime === t
                      ? "border-primary bg-primary text-white shadow-md"
                      : "bg-background text-muted-foreground hover:border-primary/50 hover:text-primary"
                  )}
                >
                  <Clock3 className="ml-1 inline h-3 w-3" />
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-1.5">
          <Label className="text-xs font-black">موضوع مشاوره *</Label>
          <div className="flex flex-wrap gap-1.5">
            {TOPICS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTopic(t)}
                className={cn(
                  "rounded-full border px-3.5 py-2 text-xs font-bold transition-all",
                  topic === t
                    ? "border-violet-500 bg-violet-500 text-white shadow-md shadow-violet-500/30"
                    : "bg-background text-muted-foreground hover:border-violet-400 hover:text-violet-600"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-1.5">
          <Label htmlFor="c-desc" className="text-xs font-black">
            توضیح کوتاه از موضوع *
          </Label>
          <Textarea
            id="c-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="در چند جمله بنویسید چه موضوعی می‌خواهید درباره‌اش مشاوره بگیرید…"
            className="rounded-xl text-sm leading-7"
          />
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            اطلاعات شما فقط برای تماس و پیگیری استفاده می‌شود
          </p>
          <Button
            onClick={() => void submit()}
            disabled={busy || !name || !phone || !topic || description.length < 5}
            className="btn-med h-12 min-w-40 rounded-xl text-sm font-black"
          >
            {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Send className="h-4.5 w-4.5" />}
            ثبت درخواست مشاوره
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
