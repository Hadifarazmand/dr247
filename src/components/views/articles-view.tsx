"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, CheckCircle2, Clock3, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { ARTICLES, type Article } from "@/lib/articles";
import { toFaDigits } from "@/lib/types";

export function ArticlesView() {
  const [selected, setSelected] = useState<Article | null>(null);

  /* ---------- article detail ---------- */
  if (selected) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 lg:py-12">
        <Button
          variant="outline"
          onClick={() => setSelected(null)}
          className="mb-6 rounded-full border-primary/30 hover:bg-primary/10"
        >
          <ArrowRight className="h-4 w-4" />
          بازگشت به مجله
        </Button>

        <motion.article
          key={selected.slug}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Badge className="mb-3 rounded-full bg-primary/15 text-primary border-0 px-3 py-1">
            {selected.category}
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-black leading-[1.5]">{selected.title}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" />
            زمان مطالعه: {toFaDigits(selected.readMinutes)} دقیقه | دپارتمان آموزش سلامت دکتر ۲۴۷
          </p>

          <div className="mt-6 overflow-hidden rounded-3xl border-2 border-primary/15 shadow-lg">
            { }
            <img
              src={selected.image}
              alt={selected.imageAlt}
              className="h-auto w-full object-cover"
            />
          </div>

          <p className="mt-7 rounded-2xl border-r-4 border-primary bg-primary/5 p-5 text-[15px] leading-8 font-medium">
            {selected.excerpt}
          </p>

          {selected.content.map((block, i) => (
            <section key={i} className="mt-8">
              {block.heading && (
                <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
                  <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-teal-500 to-emerald-400" />
                  {block.heading}
                </h2>
              )}
              {block.paragraphs.map((p, j) => (
                <p key={j} className="mb-4 text-[15px] leading-9 text-muted-foreground">
                  {p}
                </p>
              ))}
              {block.bullets && (
                <ul className="space-y-2.5">
                  {block.bullets.map((b, j) => (
                    <li key={j} className="flex items-start gap-2.5 rounded-xl border bg-card p-3.5 text-sm leading-7 transition-colors hover:border-primary/40">
                      <CheckCircle2 className="mt-1 h-4.5 w-4.5 shrink-0 text-emerald-500" />
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="mt-10 rounded-3xl bg-gradient-to-l from-teal-600 to-emerald-500 p-6 text-center text-white sm:p-8">
            <Sparkles className="mx-auto mb-2 h-7 w-7" />
            <h3 className="font-black">مشکل سلامتی دارید؟ اول شرح‌حال هوشمند، بعد ویزیت</h3>
            <p className="mt-1.5 text-sm text-white/85">با AI دکتر ۲۴۷ ۵ دقیقه گفتگو کنید و با پرونده آماده پیش پزشک بروید.</p>
          </div>
        </motion.article>
      </div>
    );
  }

  /* ---------- article list ---------- */
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="مجله سلامت"
        title={<>دانش <span className="gradient-text">سلامت</span> خود را بالا ببرید</>}
        subtitle="مقالات کوتاه، کاربردی و مبتنی بر شواهد؛ نوشته‌شده برای آدم‌های پرمشغله."
      />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {ARTICLES.map((a, i) => (
          <FadeIn key={a.slug} delay={i * 0.07}>
            <button
              onClick={() => setSelected(a)}
              className="group w-full overflow-hidden rounded-3xl border bg-card text-right transition-all duration-500 hover:-translate-y-2 hover:border-primary/45 hover:shadow-2xl hover:shadow-teal-900/20"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                { }
                <img
                  src={a.image}
                  alt={a.imageAlt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" aria-hidden />
                <motion.span
                  className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-teal-700 shadow backdrop-blur"
                  whileHover={{ scale: 1.08 }}
                >
                  {a.category}
                </motion.span>
              </div>
              <div className="p-5">
                <h3 className="font-bold leading-7 transition-colors group-hover:text-primary">{a.title}</h3>
                <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-muted-foreground">{a.excerpt}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <BookOpen className="h-3.5 w-3.5 text-primary" />
                  {toFaDigits(a.readMinutes)} دقیقه مطالعه
                </p>
              </div>
            </button>
          </FadeIn>
        ))}
      </div>

    {/* ================= سوالات متداول ================= */}
    <FaqSection view="articles" />
    </div>
  );
}
