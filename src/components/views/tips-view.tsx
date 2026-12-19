"use client";

import {
  AlarmClock,
  Apple,
  Brain,
  Footprints,
  GlassWater,
  HeartPulse,
  MonitorSmartphone,
  Stethoscope,
} from "lucide-react";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { useAppNav } from "@/components/app-nav";
import { cn } from "@/lib/utils";

const TIPS = [
  { icon: GlassWater, title: "قانون آب: ۸ لیوان در روز", desc: "یک بطری روی میزتان بگذارید؛ هر ساعت یک بار بنوشید. رنگ روشن ادرار، بهترین نشانه آب‌کافی بدن است.", tint: "text-cyan-500 bg-cyan-500/10" },
  { icon: Footprints, title: "۷٬۰۰۰ گام روزانه", desc: "قدم‌زدن ارزان‌ترین ورزش دنیاست. هر ایستگاه پیاده‌روی، یک وعده ورزش رایگان است.", tint: "text-emerald-500 bg-emerald-500/10" },
  { icon: AlarmClock, title: "خواب ثابت ۷ تا ۹ ساعته", desc: "ساعت خواب و بیداری را ثابت نگه دارید؛ بدن به الگو عادت می‌کند، نه به شب‌های زودخوابِ گاه‌به‌گاه.", tint: "text-teal-500 bg-teal-500/10" },
  { icon: MonitorSmartphone, title: "قانون ۲۰-۲۰-۲۰ چشم", desc: "هر ۲۰ دقیقه، ۲۰ ثانیه به چیزی که ۲۰ قدم دورتر است نگاه کنید تا خستگی چشم کم شود.", tint: "text-sky-500 bg-sky-500/10" },
  { icon: Apple, title: "نیم‌بشقاب رنگی", desc: "در هر وعده، نیمی از بشقاب را سبزیجات و میوه رنگارنگ پر کنید؛ طیف مغذی‌ها کامل می‌شود.", tint: "text-lime-600 bg-lime-600/10" },
  { icon: Brain, title: "نفس ۴-۷-۸ برای استرس", desc: "۴ ثانیه دم، ۷ ثانیه نگه‌داشتن، ۸ ثانیه بازدم؛ ترمز طبیعی سیستم عصبی شماست. نسخه تعاملی را در خدمات ببینید.", tint: "text-violet-500 bg-violet-500/10" },
  { icon: HeartPulse, title: "هفته‌ای ۱۵۰ دقیقه فعالیت", desc: "توصیه سازمان جهانی بهداشت: ۱۵۰ دقیقه فعالیت متوسط در هفته، خطر بیماری قلبی را کم می‌کند.", tint: "text-rose-500 bg-rose-500/10" },
  { icon: Stethoscope, title: "چکاپ سالانه فراموش نشود", desc: "فشار خون، قند و چربی خون سالی یک بار چک شود؛ تشخیص زودهنگام، نصف درمان است.", tint: "text-teal-600 bg-teal-600/10" },
];

export function TipsView() {
  const nav = useAppNav();
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="راهکارهای سلامت"
        title={<>عادت‌های کوچک، <span className="gradient-text">سلامت بزرگ</span></>}
        subtitle="هشت راهکار علمی و ساده که از همین امروز می‌توانید اجرا کنید."
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {TIPS.map((t, i) => (
          <FadeIn key={t.title} delay={i * 0.06}>
            <div className="card-hover group h-full rounded-3xl border bg-card p-6">
              <span className={cn("mb-4 flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6", t.tint)}>
                <t.icon className="h-6 w-6" />
              </span>
              <h3 className="mb-2 font-bold">{t.title}</h3>
              <p className="text-sm leading-7 text-muted-foreground">{t.desc}</p>
            </div>
          </FadeIn>
        ))}
      </div>

      <FadeIn delay={0.2} className="mt-8 text-center">
        <p className="text-sm text-muted-foreground">
          علائم جدیدی دارید؟ {" "}
          <button onClick={() => nav.navigate("online-visit")} className="font-bold text-primary underline underline-offset-4 hover:text-primary/80">
            ویزیت آنلاین را شروع کنید
          </button>
        </p>
      </FadeIn>

      <FaqSection view="tips" />
    </div>
  );
}
