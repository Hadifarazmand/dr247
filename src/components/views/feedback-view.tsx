"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Heart,
  Loader2,
  MapPin,
  MessageSquareHeart,
  Quote,
  Send,
  Sparkles,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FadeIn, SectionTitle } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { cn } from "@/lib/utils";
import { publicFetch, postJSON } from "@/lib/api-client";
import { timeAgoFa, toFaDigits } from "@/lib/types";

interface FeedbackItem {
  id: string;
  name: string;
  city: string | null;
  rating: number;
  comment: string;
  createdAt: string;
}

/* ستاره‌های امتیاز — قابل کلیک با انیمیشن */
function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const active = hover || value;
  const labels = ["", "اصلاً راضی نبودم", "متوسط", "خوب بود", "خیلی خوب بود", "فوق‌العاده!"];
  return (
    <div className="text-center">
      <div className="flex items-center justify-center gap-1.5" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((s) => (
          <motion.button
            key={s}
            type="button"
            aria-label={`${s.toLocaleString("fa-IR")} ستاره`}
            onClick={() => onChange(s)}
            onMouseEnter={() => setHover(s)}
            whileTap={{ scale: 0.8 }}
            animate={{ scale: s <= active ? 1.12 : 1, rotate: s <= active ? 0 : -6 }}
            transition={{ type: "spring", stiffness: 300, damping: 15 }}
            className="p-1"
          >
            <Star
              className={cn(
                "h-9 w-9 transition-colors duration-200",
                s <= active
                  ? "fill-amber-400 text-amber-400 drop-shadow-[0_2px_8px_rgba(251,191,36,0.5)]"
                  : "fill-transparent text-muted-foreground/40"
              )}
            />
          </motion.button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        {active > 0 && (
          <motion.p
            key={active}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mt-2 text-sm font-black text-amber-600 dark:text-amber-400"
          >
            {labels[active]}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FeedbackView() {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  /* دیوار نظرات واقعی */
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [average, setAverage] = useState<number | null>(null);
  const [count, setCount] = useState(0);

  const loadWall = () => {
    publicFetch<{ feedback: FeedbackItem[]; average: number | null; count: number }>("/api/feedback?take=12")
      .then((r) => {
        setItems(r.feedback);
        setAverage(r.average);
        setCount(r.count);
      })
      .catch(() => setItems([]));
  };

  useEffect(loadWall, []);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await postJSON("/api/feedback", { name, city, rating, comment });
      setDone(true);
      loadWall();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ثبت نظر");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 lg:py-12">
      <SectionTitle
        badge="نظرسنجی"
        title={<>تجربه‌ات را <span className="gradient-text">به ما بگو</span></>}
        subtitle="نظر تو برای ما طلاست؛ تجربه‌ات را با ستاره و چند خط بنویس تا هم ما بهتر شویم و هم بیماران دیگر با خیال راحت انتخاب کنند."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* فرم نظرسنجی */}
        <FadeIn>
          <div className="ring-card p-6 sm:p-8">
            {done ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-10 text-center"
              >
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1, rotate: [0, -10, 10, 0] }}
                  transition={{
                    /* نکته: انیمیشن spring فقط دو فریم را پشتیبانی می‌کند؛ برای چند فریم
                       باید tween باشد — وگرنه Runtime Error می‌دهد (مورد ۸ خواسته کاربر) */
                    duration: 0.8,
                    ease: [0.34, 1.56, 0.64, 1],
                  }}
                  className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-xl shadow-emerald-500/30"
                >
                  <CheckCircle2 className="h-8 w-8" />
                </motion.span>
                <p className="flex items-center justify-center gap-1.5 text-xl font-black">
                  نظرت ثبت شد، ممنون!
                  <Sparkles className="h-5 w-5 text-emerald-500" />
                </p>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-muted-foreground">
                  نظر تو همین حالا در دیوار نظرات همین صفحه و صفحه اصلی سایت نمایش داده می‌شود.
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setDone(false);
                    setName("");
                    setCity("");
                    setRating(0);
                    setComment("");
                  }}
                  className="mt-5 rounded-full border-primary/30"
                >
                  ثبت نظر جدید
                </Button>
              </motion.div>
            ) : (
              <div className="space-y-5">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-black">
                    <Star className="h-4 w-4 text-amber-500" />
                    به تجربه‌ات چند ستاره می‌دهی؟
                  </p>
                  <StarPicker value={rating} onChange={setRating} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-muted-foreground">نام شما *</label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً سارا محمدی" className="h-11 rounded-xl" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-muted-foreground">شهر (اختیاری)</label>
                    <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="مثلاً تهران" className="h-11 rounded-xl" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted-foreground">تجربه‌ات را بنویس *</label>
                  <Textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="چه چیزی برایت مفید بود؟ چه چیزی می‌توانست بهتر باشد؟"
                    className="min-h-28 rounded-xl leading-7"
                  />
                </div>
                {error && (
                  <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-300">{error}</p>
                )}
                <Button
                  onClick={() => void submit()}
                  disabled={busy || rating < 1 || name.trim().length < 2 || comment.trim().length < 5}
                  className="h-12 w-full rounded-2xl bg-gradient-to-l from-teal-600 to-emerald-500 text-base text-white hover:opacity-95"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      در حال ثبت…
                    </>
                  ) : (
                    <>
                      <Send className="h-5 w-5 -scale-x-100" />
                      ثبت نظر در سایت
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </FadeIn>

        {/* میانگین + توضیح */}
        <FadeIn delay={0.1}>
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500/15 to-orange-500/10 p-6 text-center">
              <motion.span
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/25 text-amber-600 dark:text-amber-400"
              >
                <Heart className="h-6 w-6" />
              </motion.span>
              {average !== null ? (
                <>
                  <p className="text-4xl font-black text-foreground">{toFaDigits(average)}</p>
                  <p className="mt-1 text-xs font-bold text-muted-foreground">
                    میانگین رضایت از {toFaDigits(count.toLocaleString("fa-IR"))} نظر ثبت‌شده
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg font-black">اولین نظر را تو ثبت کن!</p>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    هنوز نظری ثبت نشده است؛ تجربه تو اولین سنگ‌بنای اعتماد بیماران بعدی است.
                  </p>
                </>
              )}
            </div>
            <div className="rounded-3xl border bg-card p-5">
              <p className="flex items-center gap-2 text-sm font-black">
                <MessageSquareHeart className="h-4.5 w-4.5 text-primary" />
                نظرات شفاف است
              </p>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                نظرات بیماران بدون ویرایش متن (فقط در صورت نامناسب‌بودن توسط مدیر پنهان می‌شود) در سایت نمایش داده می‌شود؛
                پس هر دو روی خوب و بهبودپذیر را بنویس.
              </p>
            </div>
          </div>
        </FadeIn>
      </div>

      {/* دیوار نظرات */}
      <div className="mt-10">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-black">
          <Quote className="h-5 w-5 text-primary" />
          نظرات ثبت‌شده بیماران
        </h2>
        {items === null ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-primary/30 bg-card/60 p-10 text-center">
            <MessageSquareHeart className="mx-auto mb-3 h-9 w-9 text-primary/50" />
            <p className="font-black">هنوز نظری ثبت نشده است</p>
            <p className="mt-1.5 text-xs text-muted-foreground">اولین نفری باش که تجربه‌اش را می‌نویسد.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>
              {items.map((f, i) => (
                <motion.div
                  key={f.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.05, 0.4) }}
                  className="relative rounded-3xl border bg-card p-5"
                >
                  <Quote className="absolute left-4 top-4 h-5 w-5 text-primary/20" />
                  <div className="mb-2 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={cn(
                          "h-4 w-4",
                          s <= f.rating ? "fill-amber-400 text-amber-400" : "fill-transparent text-muted-foreground/30"
                        )}
                      />
                    ))}
                  </div>
                  <p className="text-sm leading-7 text-foreground">{f.comment}</p>
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
                    <span className="text-foreground">{f.name}</span>
                    {f.city && (
                      <>
                        <MapPin className="h-3 w-3" />
                        {f.city}
                      </>
                    )}
                    <span>• {timeAgoFa(f.createdAt)}</span>
                  </p>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <FaqSection view="feedback" />
    </div>
  );
}
