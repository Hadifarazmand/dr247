"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, MessageCircleQuestion } from "lucide-react";
import { cn } from "@/lib/utils";
import { toFaDigits } from "@/lib/types";
import { FAQS } from "@/lib/faqs";

/**
 * بخش «سوالات متداول» — پایین هر صفحه، با سوالاتی مرتبط با همان بخش.
 */
export function FaqSection({ view, title = "سوالات متداول" }: { view: string; title?: string }) {
  const items = FAQS[view] ?? [];
  const [open, setOpen] = useState<number | null>(0);

  if (items.length === 0) return null;

  return (
    <section className="py-14 lg:py-16" aria-label={title}>
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="mb-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
            <MessageCircleQuestion className="h-4 w-4" />
            {title}
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold">
            شاید سوال تو هم این‌جا باشد
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            پرتکرارترین پرسش‌های کاربران درباره همین بخش، با پاسخ کوتاه و روشن.
          </p>
        </div>

        <div className="space-y-3">
          {items.map((item, i) => {
            const isOpen = open === i;
            return (
              <motion.div
                key={item.q}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ delay: i * 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  "overflow-hidden rounded-2xl border bg-card transition-colors duration-300",
                  isOpen ? "border-primary/40 shadow-lg shadow-teal-900/8" : "hover:border-primary/30"
                )}
              >
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-3 px-5 py-4 text-right"
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black transition-all duration-300",
                      isOpen ? "bg-primary text-white" : "bg-primary/10 text-primary"
                    )}
                  >
                    {toFaDigits(i + 1)}
                  </span>
                  <span className={cn("flex-1 text-[15px] font-bold leading-7", isOpen && "text-primary")}>
                    {item.q}
                  </span>
                  <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                      isOpen ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground"
                    )}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <p className="border-t border-border/60 bg-primary/[0.03] px-5 py-4 pr-14 text-sm leading-8 text-muted-foreground">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
