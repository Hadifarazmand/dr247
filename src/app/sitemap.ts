import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site-config";

/* ============================================================
   sitemap.xml خودکار — نقشهٔ بخش‌های عمومی سایت برای موتورهای جست‌وجو
   آدرس رسمی: https://dr247.ir/sitemap.xml  (در robots.txt معرفی شده است)
   ============================================================ */
const BASE = SITE.url.replace(/\/$/, "");

const SECTIONS: { path: string; priority: number; freq: "daily" | "weekly" | "monthly" }[] = [
  { path: "/", priority: 1, freq: "daily" },
  { path: "/?view=doctors", priority: 0.9, freq: "daily" },
  { path: "/?view=triage", priority: 0.9, freq: "weekly" },
  { path: "/?view=online-visit", priority: 0.8, freq: "weekly" },
  { path: "/?view=lab", priority: 0.8, freq: "weekly" },
  { path: "/?view=med-order", priority: 0.8, freq: "weekly" },
  { path: "/?view=home-services", priority: 0.7, freq: "weekly" },
  { path: "/?view=nursing", priority: 0.7, freq: "weekly" },
  { path: "/?view=symptom-guide", priority: 0.7, freq: "weekly" },
  { path: "/?view=articles", priority: 0.6, freq: "weekly" },
  { path: "/?view=tips", priority: 0.6, freq: "weekly" },
  { path: "/?view=bmi", priority: 0.6, freq: "monthly" },
  { path: "/?view=breathing", priority: 0.5, freq: "monthly" },
  { path: "/?view=feedback", priority: 0.5, freq: "monthly" },
  { path: "/?view=about", priority: 0.5, freq: "monthly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return SECTIONS.map((s) => ({
    url: `${BASE}${s.path}`,
    lastModified,
    changeFrequency: s.freq,
    priority: s.priority,
  }));
}
