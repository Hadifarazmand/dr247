"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Heart,
  Mail,
  MapPin,
  MoonStar,
  Phone,
  Sparkles,
  Stethoscope,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeIn, SectionTitle } from "@/components/shared";
import { Meaning247Banner } from "@/components/home/meaning-247";
import { useAppNav } from "@/components/app-nav";
import { SITE } from "@/lib/site-config";

/* ============================================================
   مورد ۱۵ — صفحه «درباره ما»
   از فوتر باز می‌شود؛ توضیحات رسمی سایت + معنی گرافیکی ۲۴۷
   (بنر معنی ۲۴۷ از صفحه اول به همین‌جا منتقل شد)
   ============================================================ */

const FEATURES = [
  { icon: Stethoscope, title: "پذیرش هوشمند قبل از ویزیت", desc: "شرح‌حال استاندارد با هوش مصنوعی، آماده روی میز پزشک" },
  { icon: Building2, title: "ویزیت آنلاین و حضوری", desc: "تماس صوتی/تصویری از خانه، یا پذیرش در درمانگاه" },
  { icon: Sparkles, title: "تحلیل آزمایش و پرونده پزشکی", desc: "تفسیر هوشمند آزمایش‌ها و نگهداری امن سوابق" },
  { icon: CalendarCheck, title: "سفارش آنلاین دارو", desc: "درب منزل، با نسخه پزشک یا فهرست دلخواه" },
];

export function AboutView() {
  const nav = useAppNav();
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="درباره ما"
        title={<>ما کی هستیم؟ <span className="gradient-text">دکتر ۲۴۷</span></>}
        subtitle="از یک ایده ساده شروع شد تا تمامی خدمات درمانی به بیماران،در سریع‌ترین شکل ممکن انجام شود."
      />

      <FadeIn>
        <div className="relative mb-8 overflow-hidden rounded-[2rem] border border-primary/25 bg-gradient-to-l from-teal-600/[0.08] to-emerald-500/[0.08] p-6 sm:p-9">
          <div className="blob h-56 w-56 bg-teal-400/20 -top-12 -left-10" aria-hidden />
          <div className="relative space-y-4 text-sm leading-8 text-muted-foreground sm:text-[0.95rem]">
            <p>
              به <b style={{ direction: "ltr" }} className="text-emerald-600 dark:text-emerald-400">Dr247</b> خوش آمدید؛
              اینجا می‌خواهیم مسیر درمان برای شما ساده‌تر، سریع‌تر و کم‌دغدغه‌تر از همیشه باشد.
            </p>
            <p>
              سرمان کجاست که حوصله رفت‌وآمد و معطلی در مطب را ندارد؟ در
              <b style={{ direction: "ltr" }} className="mx-1.5 text-emerald-600 dark:text-emerald-400">Dr247</b>
              قبل از رسیدن به پزشک، شرح‌حالت شما با پرسش‌های درست و حساب‌شده آماده می‌شود تا وقت ویزیت فقط برای معاینه و درمان صرف شود.
              از گفت‌وگو با پزشک و بررسی اولیه علائم گرفته تا تحلیل آزمایش‌ها، نگهداری امن پرونده و سفارش دارو؛
              همه در یک جا و بدون پیچ‌وتاب جمع شده‌اند.
            </p>
            <p>
              باور ما همین‌قدر ساده است: خدمات سلامت باید هر ساعتی از شبانه‌روز که لازم‌اش دارید، در دسترستان باشد.
            </p>
            <p className="flex items-center gap-2 rounded-2xl border border-primary/25 bg-card/70 px-4 py-3 font-bold text-foreground">
              <Heart className="h-4.5 w-4.5 shrink-0 fill-rose-500 text-rose-500" />
              بنیان‌گذار و توسعه‌دهنده: {SITE.founder}
            </p>
          </div>
        </div>
      </FadeIn>

      {/* معنی گرافیکی ۲۴۷ — همان بنر زیبای قبلی صفحه اول، حالا اینجا */}
      <Meaning247Banner />

      {/* خدمات در یک نگاه */}
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 * i }}
            className="flex items-start gap-3 rounded-2xl border bg-card p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-teal-500/10"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <f.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-black">{f.title}</p>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{f.desc}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* تماس */}
      <FadeIn>
        <div className="mt-8 grid gap-3 rounded-3xl border bg-card p-6 sm:grid-cols-3">
          <a href={`tel:${SITE.phone}`} className="flex items-center gap-2.5 text-sm font-bold transition-colors hover:text-primary">
            <Phone className="h-5 w-5 text-primary" />
            <span style={{ direction: "ltr" }}>{SITE.phoneFa}</span>
          </a>
          <p className="flex items-center gap-2.5 text-sm font-bold">
            <Mail className="h-5 w-5 text-primary" />
            <span style={{ direction: "ltr" }}>{SITE.email}</span>
          </p>
          <p className="flex items-center gap-2.5 text-sm font-bold">
            <MapPin className="h-5 w-5 text-primary" />
            {SITE.address}
          </p>
        </div>
      </FadeIn>

      <FadeIn>
        <div className="mt-8 flex justify-center">
          <Button onClick={() => nav.navigate("home")} variant="outline" className="h-11 rounded-full border-primary/30 px-6 hover:bg-primary/10 hover:text-primary">
            <ArrowRight className="h-4.5 w-4.5" />
            بازگشت به صفحه اصلی
          </Button>
        </div>
      </FadeIn>
    </div>
  );
}
