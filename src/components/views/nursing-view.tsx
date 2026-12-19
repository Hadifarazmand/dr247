"use client";

/* ============================================================
   مورد ۱۷ — صفحه اختصاصی هر خدمت پرستاری در منزل
   ?view=nursing&service=iv | lab | dressing
   هر خدمت: پس‌زمینه تماتیک + توضیح زیبا + فرم درخواست
   (نام، موبایل، آدرس دقیق) با پیام «در اسرع وقت تماس می‌گیریم»
   ============================================================ */

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardPlus,
  FlaskConical,
  HandHeart,
  HousePlus,
  Loader2,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  Siren,
  Syringe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { useAppNav } from "@/components/app-nav";
import { postJSON } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface NursingService {
  key: "iv" | "lab" | "dressing";
  title: string;
  subtitle: string;
  icon: typeof Syringe;
  /** گَرد رنگی پس‌زمینه */
  blob: string;
  /** گرادیان آیکون اصلی */
  grad: string;
  /** رنگ نوار بالای صفحه */
  strip: string;
  chip: string;
  intro: string;
  includes: string[];
  safety: string[];
}

const SERVICES: NursingService[] = [
  {
    key: "iv",
    title: "خدمات وصل سرم و تزریقات در منزل",
    subtitle: "وصل سرم، تزریق عضلانی، زیرجلدی و داخل وریدی — بدون خروج از خانه",
    icon: Syringe,
    blob: "bg-sky-400/20",
    grad: "from-sky-500 to-indigo-500",
    strip: "from-sky-500 via-indigo-400 to-sky-400",
    chip: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    intro:
      "اگر بیمار شما سرم یا تزریق منظم نیاز دارد، لازم نیست هر بار درمانگاه بروید. تیم پرستاری دکتر ۲۴۷ با تجهیزات استریل و استانداردهای ایمنی، در خانه شما سرم را وصل می‌کند، تزریق را انجام می‌دهد و تا پایان سرم می‌ماند تا خیالتان راحت باشد. همه کارها با ثبت در پرونده و اطلاع‌رسانی به پزشک معالج انجام می‌شود.",
    includes: [
      "وصل سرم داخل وریدی در منزل با پایش کامل",
      "تزریق عضلانی، زیرجلدی و داخل وریدی",
      "تزریق انسولین و آموزش نحوه استفاده",
      "جایگزینی سرم و مدیریت لوله‌ها",
      "آموزش خانواده برای مراقبت بین مراجعه‌ها",
    ],
    safety: [
      "کلیه تجهیزات یک‌بارمصرف و استریل",
      "کنترل علائم حیاتی قبل و بعد از تزریق",
      "پرستار دارای پروانه و سابقه درمانگاهی",
    ],
  },
  {
    key: "lab",
    title: "نمونه‌گیری آزمایش در منزل",
    subtitle: "گرفتن رگ و نمونه‌گیری خون با استاندارد آزمایشگاهی — در خانه شما",
    icon: FlaskConical,
    blob: "bg-teal-400/20",
    grad: "from-teal-500 to-emerald-500",
    strip: "from-teal-500 via-emerald-400 to-teal-400",
    chip: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
    intro:
      "برای آزمایش لازم نیست صبح زود به آزمایشگاه بروید و در صف بایستید. نمونه‌گیر ما سر وقت مشخص‌شده به خانه شما می‌آید، نمونه را با استاندارد آزمایشگاهی می‌گیرد و با زنجیره سرد به آزمایشگاه منتقل می‌کند؛ جواب هم الکترونیک در دسترس شما قرار می‌گیرد. برای کودکان و سالمندان هم این مسیر خیلی راحت‌تر و کم‌استرس‌تر است.",
    includes: [
      "گرفتن رگ و نمونه‌گیری خون در منزل",
      "نمونه‌گیری آزمایش‌های ناشتا (قند، چربی، تیروئید و…)",
      "جابجایی نمونه با استاندارد زنجیره سرد",
      "تحویل جواب به‌صورت الکترونیک",
    ],
    safety: [
      "ولوم و لوله‌های استاندارد آزمایشگاهی",
      "برچسب‌گذاری و ثبت دقیق نمونه",
      "جابجایی سریع به آزمایشگاه طرف قرارداد",
    ],
  },
  {
    key: "dressing",
    title: "خدمات پانسمان و زخم در منزل",
    subtitle: "تعویض پانسمان، مراقبت زخم بستر و زخم دیابتی — دقیق و بدون درد اضافه",
    icon: HandHeart,
    blob: "bg-rose-400/20",
    grad: "from-rose-500 to-orange-500",
    strip: "from-rose-500 via-orange-400 to-rose-400",
    chip: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    intro:
      "زخم، اگر درست مراقبت نشود، هزینه و رنج زیادی می‌سازد. تیم پرستاری ما در منزل شما پانسمان را با مواد نو و پروتکل روز انجام می‌دهد، روند بهبود زخم را عکس‌برداری و ثبت می‌کند و گزارش پیشرفت را در اختیار پزشک معالج می‌گذارد؛ تا زخم بستر، زخم دیابتی یا زخم جراحی، سریع‌تر و امن‌تر بهبود پیدا کند.",
    includes: [
      "تعویض پانسمان جراحی و غیرجراحی",
      "مراقبت تخصصی زخم بستر (فشار) و زخم دیابتی",
      "دبه‌گیری و پانسمان سوختگی سطحی",
      "عکس‌برداری دوره‌ای و ثبت روند بهبود",
      "آموزش مراقبت زخم به اعضای خانواده",
    ],
    safety: [
      "مواد پانسمان نو و بسته‌بندی‌شده",
      "پروتکل ضدعفونی قبل و بعد از کار",
      "گزارش منظم به پزشک معالج",
    ],
  },
];

/** اشکال تزئینی مرتبط با هر خدمت — پس‌زمینه صفحه */
function ServiceDecor({ kind }: { kind: "iv" | "lab" | "dressing" }) {
  const stroke = "currentColor";
  return (
    <svg
      viewBox="0 0 220 220"
      className={cn(
        "pointer-events-none absolute h-64 w-64 opacity-[0.07]",
        kind === "iv" ? "text-sky-600" : kind === "lab" ? "text-teal-600" : "text-rose-600"
      )}
      fill="none"
      stroke={stroke}
      strokeWidth="5"
      strokeLinecap="round"
      aria-hidden
    >
      {kind === "iv" && (
        <>
          <path d="M60 30 v60 a30 30 0 0 0 60 0 V30" />
          <path d="M50 30 h80" />
          <path d="M90 120 v50 h60" />
          <path d="M150 170 l25 0" />
          <circle cx="90" cy="60" r="6" />
        </>
      )}
      {kind === "lab" && (
        <>
          <path d="M85 30 v55 a25 25 0 0 0 50 0 V30" />
          <path d="M75 30 h70" />
          <path d="M95 60 v40 a15 15 0 0 0 30 0 V60" />
          <path d="M40 190 h140" />
          <circle cx="170" cy="60" r="12" />
        </>
      )}
      {kind === "dressing" && (
        <>
          <rect x="60" y="60" width="100" height="100" rx="26" />
          <path d="M60 90 L160 90 M60 130 L160 130" />
          <circle cx="110" cy="110" r="14" />
        </>
      )}
    </svg>
  );
}

export function NursingView() {
  const nav = useAppNav();
  const service = (["iv", "lab", "dressing"].includes(nav.params.service)
    ? nav.params.service
    : "iv") as "iv" | "lab" | "dressing";
  const svc = SERVICES.find((s) => s.key === service)!;

  /* ---------- فرم درخواست ---------- */
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");
  const [error, setError] = useState("");

  /* تغییر خدمت → فرم از نو */
  useEffect(() => {
    setDoneMsg("");
    setError("");
  }, [service]);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await postJSON<{ ok: boolean; message: string }>("/api/nursing", {
        service,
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

  return (
    <div className="relative overflow-hidden">
      {/* نوار رنگی خدمت + پس‌زمینه تماتیک */}
      <span className={cn("absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l", svc.strip)} aria-hidden />
      <div className={cn("blob absolute -top-16 right-10 h-72 w-72", svc.blob)} aria-hidden />
      <ServiceDecor kind={service} />

      <div className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <SectionTitle
          badge="خدمات پرستاری در منزل"
          title={
            <>
              {svc.title.split(" در منزل")[0]}{" "}
              <span className="gradient-text">در منزل شما</span>
            </>
          }
          subtitle={svc.subtitle}
        />

        {/* ---- معرفی خدمت ---- */}
        <FadeIn>
          <div className="ring-card relative overflow-hidden rounded-3xl p-6 lg:p-8">
            <div className="flex flex-wrap items-start gap-4">
              <motion.span
                className={cn("flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg", svc.grad)}
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
              >
                <svc.icon className="h-8 w-8" />
              </motion.span>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-8 text-muted-foreground lg:text-[15px]">{svc.intro}</p>
              </div>
            </div>
          </div>
        </FadeIn>

        {/* ---- شامل چه خدماتی می‌شود + ایمنی ---- */}
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <FadeIn delay={0.08}>
            <div className="h-full rounded-3xl border bg-card p-6">
              <h3 className="mb-4 flex items-center gap-2 font-black">
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", svc.chip)}>
                  <ClipboardPlus className="h-5 w-5" />
                </span>
                این خدمت چه چیزهایی دارد؟
              </h3>
              <ul className="space-y-3">
                {svc.includes.map((it) => (
                  <li key={it} className="flex items-start gap-2.5 text-sm leading-7 text-muted-foreground">
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          </FadeIn>
          <FadeIn delay={0.14}>
            <div className="h-full rounded-3xl border bg-card p-6">
              <h3 className="mb-4 flex items-center gap-2 font-black">
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", svc.chip)}>
                  <ShieldCheck className="h-5 w-5" />
                </span>
                ایمنی و اعتماد
              </h3>
              <ul className="space-y-3">
                {svc.safety.map((it) => (
                  <li key={it} className="flex items-start gap-2.5 text-sm leading-7 text-muted-foreground">
                    <BadgeCheck className="mt-1 h-4 w-4 shrink-0 text-primary" />
                    {it}
                  </li>
                ))}
              </ul>
              <div className={cn("mt-5 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-bold", svc.chip)}>
                <Phone className="h-4 w-4 shrink-0" />
                پیگیری این درخواست کاملاً تلفنی است؛ نیازی به کد رهگیری ندارید.
              </div>
            </div>
          </FadeIn>
        </div>

        {/* ---- فرم درخواست خدمت ---- */}
        <FadeIn delay={0.18}>
          <div className="ring-card relative mt-6 overflow-hidden rounded-3xl p-6 lg:p-8">
            <div className={cn("blob absolute -bottom-20 -left-16 h-64 w-64", svc.blob)} aria-hidden />
            <div className="relative">
              <h3 className="mb-1.5 flex items-center gap-2 text-base font-black">
                <Siren className="h-5 w-5 text-primary" />
                فرم درخواست این خدمت
              </h3>
              <p className="mb-5 text-xs leading-6 text-muted-foreground">
                فرم را پر کنید؛ همکاران ما در اسرع وقت برای هماهنگی زمان و جزئیات با شما تماس می‌گیرند.
              </p>

              <AnimatePresence mode="wait">
                {doneMsg ? (
                  <motion.div
                    key="done"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="rounded-3xl border-2 border-emerald-400/50 bg-emerald-500/[0.07] p-8 text-center"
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
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>نام و نام خانوادگی *</Label>
                        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً مریم احمدی" className="h-11 rounded-xl" />
                      </div>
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
                    </div>
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-primary" />
                        آدرس دقیق محل خدمت *
                      </Label>
                      <textarea
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        rows={3}
                        placeholder="شهر، خیابان، کوچه، پلاک، واحد — و نکات مسیریابی"
                        className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm leading-7"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>توضیح خدمت موردنیاز (اختیاری)</Label>
                      <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        rows={2}
                        placeholder="مثلاً: سرم هر روز ساعت ۹ صبح، بیمار سالمند و کم‌تحرک است…"
                        className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm leading-7"
                      />
                    </div>
                    {error && (
                      <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-300">{error}</p>
                    )}
                    <Button
                      onClick={() => void submit()}
                      disabled={busy || name.trim().length < 3 || !/^09\d{9}$/.test(phone) || address.trim().length < 10}
                      className={cn("h-12 w-full rounded-xl text-base text-white hover:opacity-95 sm:w-auto sm:px-10", `bg-gradient-to-l ${svc.grad}`)}
                    >
                      {busy ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          در حال ارسال…
                        </>
                      ) : (
                        <>
                          <Send className="h-5 w-5" />
                          ارسال اطلاعات
                        </>
                      )}
                    </Button>
                    <p className="text-[10px] text-muted-foreground">
                      با ارسال فرم، فقط اطلاعات تماس شما برای هماهنگی خدمت استفاده می‌شود و محرمانه می‌ماند.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </FadeIn>

        {/* ---- لینک بقیه خدمات ---- */}
        <FadeIn delay={0.2} className="mt-8">
          <div className="grid gap-3 sm:grid-cols-3">
            {SERVICES.filter((s) => s.key !== service).map((s) => (
              <button
                key={s.key}
                onClick={() => nav.navigate("nursing", { service: s.key })}
                className="group flex items-center gap-3 rounded-2xl border bg-card p-4 text-right transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10"
              >
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white", s.grad)}>
                  <s.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-black">{s.title}</span>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">رفتن به صفحه این خدمت</span>
                </span>
                <HousePlus className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-1" />
              </button>
            ))}
          </div>
        </FadeIn>

        <FaqSection view="home-services" />
      </div>
    </div>
  );
}
