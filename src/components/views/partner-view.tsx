"use client";

/* ============================================================
   همکاری با دکتر ۲۴۷ — صفحه جذب پزشک و درمانگاه
   معرفی مزایا + فرم همکاری (نام/نام درمانگاه، تماس، آدرس)
   + دکمه مشاوره رایگان (تماس مستقیم). پیگیری کاملاً تلفنی است.
   ============================================================ */

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Handshake,
  Loader2,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FadeIn, SectionTitle } from "@/components/shared";
import { useAppNav } from "@/components/app-nav";
import { postJSON } from "@/lib/api-client";
import { SITE } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const BENEFITS = [
  {
    icon: Sparkles,
    title: "پذیرش هوشمند قبل از ویزیت",
    desc: "شرح‌حال هر بیمار با دستیار هوشمند کامل می‌شود؛ بیمار آماده و با کد یکتا به شما می‌رسد.",
  },
  {
    icon: TrendingUp,
    title: "بیمار بیشتر، کار اداری کمتر",
    desc: "پرونده آماده، یادداشت ویزیت منظم و نسخه الکترونیک؛ وقت شما فقط روی درمان می‌گذارد.",
  },
  {
    icon: ShieldCheck,
    title: "اطلاعات بیمار قفل‌شده و امن",
    desc: "همه داده‌ها رمزنگاری‌شده نگهداری می‌شوند؛ امنیت پرونده بیمار به اندازه مطب شما مهم است.",
  },
  {
    icon: BadgeCheck,
    title: "همراهی تا راه‌اندازی",
    desc: "از ساخت پروفایل پزشکی تا آموزش کار با پنل، قدم‌به‌قدم کنار شما هستیم.",
  },
];

export function PartnerView() {
  const nav = useAppNav();

  /* ---------- فرم ---------- */
  const [kind, setKind] = useState<"doctor" | "clinic">("doctor");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");
  const [error, setError] = useState("");

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await postJSON<{ ok: boolean; message: string }>("/api/partner", {
        kind,
        name,
        phone,
        address,
        note,
      });
      setDoneMsg(res.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ارسال درخواست");
    } finally {
      setBusy(false);
    }
  };

  const namePlaceholder = kind === "clinic" ? "مثلاً درمانگاه تخصصی مهر" : "مثلاً دکتر مریم احمدی";
  const nameLabel = kind === "clinic" ? "نام درمانگاه / مرکز درمانی *" : "نام و نام خانوادگی پزشک *";

  return (
    <div className="relative overflow-hidden">
      {/* پس‌زمینه تماتیک */}
      <div className="blob absolute -top-20 right-10 h-72 w-72 bg-teal-400/20" aria-hidden />
      <div className="blob absolute top-64 -left-16 h-64 w-64 bg-emerald-400/15" aria-hidden />

      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <SectionTitle
          badge={
            <span className="inline-flex items-center gap-1.5">
              <Handshake className="h-4 w-4" />
              همکاری با دکتر ۲۴۷
            </span>
          }
          title={
            <>
              مطب یا درمانگاه‌تان را به <span className="gradient-text">نسل جدید پذیرش</span> وصل کنید
            </>
          }
          subtitle="اگر پزشک هستید یا یک درمانگاه را مدیریت می‌کنید، همین‌جا شروع کنید؛ تیم ما با شما تماس می‌گیرد و همه چیز را قدم‌به‌قدم راه می‌اندازد."
        />

        {/* ---------- مزایا ---------- */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b, i) => (
            <FadeIn key={b.title} delay={i * 0.07}>
              <motion.div
                whileHover={{ y: -6 }}
                transition={{ type: "spring", stiffness: 280, damping: 20 }}
                className="ring-card group h-full rounded-3xl p-5 transition-shadow duration-500 hover:shadow-2xl hover:shadow-teal-500/15"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-400 text-white shadow-lg shadow-teal-500/25 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
                  <b.icon className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-sm font-black">{b.title}</h3>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">{b.desc}</p>
              </motion.div>
            </FadeIn>
          ))}
        </div>

        {/* ---------- فرم + مشاوره ---------- */}
        <FadeIn delay={0.1}>
          <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_320px]">
            {/* فرم همکاری */}
            <div className="ring-card relative overflow-hidden rounded-3xl p-6 lg:p-8">
              <div className="blob absolute -bottom-24 -left-20 h-64 w-64 bg-teal-400/15" aria-hidden />
              <div className="relative">
                <AnimatePresence mode="wait">
                  {doneMsg ? (
                    <motion.div
                      key="done"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="rounded-3xl border-2 border-emerald-400/50 bg-emerald-500/[0.07] p-10 text-center"
                    >
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 260, damping: 18 }}
                        className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30"
                      >
                        <CheckCircle2 className="h-9 w-9" />
                      </motion.span>
                      <p className="mx-auto max-w-md text-sm font-black leading-8 text-emerald-700 dark:text-emerald-300">
                        {doneMsg}
                      </p>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setDoneMsg("");
                          setName("");
                          setPhone("");
                          setAddress("");
                          setNote("");
                        }}
                        className="mt-5 rounded-full border-primary/30 px-6"
                      >
                        ثبت درخواست جدید
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div key="form" exit={{ opacity: 0, y: -8 }} className="space-y-4">
                      {/* انتخاب نوع همکاری */}
                      <div className="grid grid-cols-2 gap-2.5">
                        {(
                          [
                            { key: "doctor", label: "پزشک هستم", icon: Stethoscope },
                            { key: "clinic", label: "درمانگاه دارم", icon: Building2 },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setKind(opt.key);
                              setError("");
                            }}
                            className={cn(
                              "flex items-center gap-2.5 rounded-xl border-2 p-3.5 text-sm font-bold transition-all duration-200",
                              kind === opt.key
                                ? "border-primary bg-primary/10 text-primary shadow-md"
                                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:bg-primary/5"
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                                kind === opt.key ? "bg-primary text-white" : "bg-primary/10 text-primary"
                              )}
                            >
                              <opt.icon className="h-4.5 w-4.5" />
                            </span>
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <Label className="flex items-center gap-1.5">
                          {kind === "clinic" ? <Building2 className="h-3.5 w-3.5 text-primary" /> : <UserRound className="h-3.5 w-3.5 text-primary" />}
                          {nameLabel}
                        </Label>
                        <Input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={namePlaceholder}
                          className="h-11 rounded-xl"
                        />
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label>شماره تماس *</Label>
                          <Input
                            value={phone}
                            onChange={(e) =>
                              setPhone(e.target.value.replace(/[^\d۰-۹]/g, "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).slice(0, 11))
                            }
                            placeholder="09xxxxxxxxx"
                            inputMode="tel"
                            className="h-11 rounded-xl"
                            style={{ direction: "ltr" }}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-primary" />
                            آدرس *
                          </Label>
                          <Input
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="شهر، محله، خیابان…"
                            className="h-11 rounded-xl"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label>توضیح درباره مجموعه (اختیاری)</Label>
                        <textarea
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          rows={2}
                          placeholder="مثلاً: سه پزشک داخلی و یک آزمایشگاه داریم؛ برای شروع همکاری تماس بگیرید…"
                          className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm leading-7"
                        />
                      </div>
                      {error && (
                        <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-300">{error}</p>
                      )}
                      <Button
                        onClick={() => void submit()}
                        disabled={busy || name.trim().length < 3 || !/^09\d{9}$/.test(phone) || address.trim().length < 10}
                        className="btn-accent h-12 w-full rounded-xl text-base sm:w-auto sm:px-10"
                      >
                        {busy ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            در حال ارسال…
                          </>
                        ) : (
                          <>
                            <Send className="h-5 w-5" />
                            ثبت درخواست همکاری
                          </>
                        )}
                      </Button>
                      <p className="text-[10px] leading-5 text-muted-foreground">
                        اطلاعات تماس شما فقط برای پیگیری همکاری استفاده می‌شود و به‌صورت رمزنگاری‌شده ذخیره می‌ماند.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* ستون مشاوره رایگان */}
            <div className="flex flex-col gap-4">
              <motion.div
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                className="relative overflow-hidden rounded-3xl bg-gradient-to-bl from-teal-600 to-emerald-500 p-6 text-white shadow-xl shadow-teal-600/25"
              >
                <div className="blob absolute -top-10 -left-8 h-32 w-32 bg-white/20" aria-hidden />
                <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                  <Phone className="h-6 w-6" />
                </span>
                <h3 className="relative mt-4 text-base font-black">هنوز سوال دارید؟</h3>
                <p className="relative mt-1.5 text-xs leading-6 text-teal-50/90">
                  یک تماس کوتاه، همه سوالات‌تان درباره همکاری جواب می‌گیرد؛ بدون هزینه و بدون تعهد.
                </p>
                <a
                  href={`tel:${SITE.phone}`}
                  className="relative mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-black text-teal-700 shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-50 hover:shadow-2xl"
                >
                  <Phone className="h-4.5 w-4.5" />
                  مشاوره رایگان — تماس مستقیم
                </a>
                <p className="relative mt-3 text-center text-xs font-bold tracking-wide text-white/90" style={{ direction: "ltr" }}>
                  {SITE.phoneFa}
                </p>
              </motion.div>

              <div className="rounded-3xl border bg-card p-5 text-xs leading-6 text-muted-foreground">
                <p className="mb-2 flex items-center gap-1.5 text-sm font-black text-foreground">
                  <Handshake className="h-4 w-4 text-primary" />
                  روند همکاری چطور است؟
                </p>
                <ol className="space-y-2">
                  {[
                    "فرم را پر می‌کنید یا مستقیم تماس می‌گیرید.",
                    "تیم ما برای گفت‌وگو و درک نیاز شما تماس می‌گیرد.",
                    "پروفایل شما ساخته می‌شود و پنل‌تان راه‌اندازی می‌شود.",
                  ].map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-black text-primary">
                        {(i + 1).toLocaleString("fa-IR")}
                      </span>
                      {s}
                    </li>
                  ))}
                </ol>
              </div>

              <button
                onClick={() => nav.navigate("home")}
                className="group flex items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-xs font-bold text-primary transition-all duration-300 hover:border-primary hover:bg-primary/10"
              >
                بازگشت به صفحه اصلی
              </button>
            </div>
          </div>
        </FadeIn>
      </div>
    </div>
  );
}
