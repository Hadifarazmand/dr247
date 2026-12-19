"use client";

/**
 * پنل مدیریت محتوای سایت (مورد ۱۱ب) — ویرایشگر متن‌ها، برچسب دکمه‌ها و کلیدهای
 * نمایش بخش‌ها. مالک سایت بدون توسعه‌دهنده می‌تواند همهٔ متن‌های عمومی را عوض کند.
 *
 * ساختار: کارت‌های تاشو به تفکیک بخش (سربرگ، هیرو، بخش‌های صفحهٔ اصلی، …) —
 * هر ردیف: برچسب فارسی + کلید خام (ltr) + ادیتور متناسب با kind + دکمهٔ ذخیرهٔ
 * همان ردیف. ردیف‌های ویرایش‌نشده با حاشیهٔ کهربایی مشخص می‌شوند و بعد از ذخیرهٔ
 * موفق یک نشان سبز «ذخیره شد» دو ثانیه نمایش داده می‌شود.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Info,
  LayoutGrid,
  Loader2,
  PanelBottom,
  PanelTop,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { publicFetch } from "@/lib/api-client";
import { toFaDigits } from "@/lib/types";
import {
  CONTENT_ICON_OPTIONS,
  CONTENT_ICONS,
} from "@/lib/content-icons";
import {
  SITE_CONTENT_DEFAULTS,
  SITE_CONTENT_SECTIONS,
} from "@/lib/site-content-defaults";
import { cn } from "@/lib/utils";

/** شکل ردیف — دقیقاً همسان با خروجی GET /api/admin/content (SiteContentListRow) */
interface ContentRow {
  key: string;
  value: string;
  kind: "text" | "textarea" | "toggle" | "link" | "icon";
  section: string;
  label: string;
  isOverridden: boolean;
}

/* آیکن هر بخش — با ترتیب SITE_CONTENT_SECTIONS هماهنگ است */
const SECTION_ICONS: Record<string, LucideIcon> = {
  header: PanelTop,
  hero: Sparkles,
  sections: LayoutGrid,
  footer: PanelBottom,
  services: Stethoscope,
  contact: Phone,
  trust: ShieldCheck,
};

/* نقشهٔ کلید → تعریف برای placeholder مقدار پیش‌فرض و دکمهٔ بازگشت به پیش‌فرض */
const DEF_BY_KEY = new Map(SITE_CONTENT_DEFAULTS.map((def) => [def.key, def]));

/** اسکرول‌بار باریک برای بدنهٔ کارت‌های بلند */
const SCROLLBAR_CLASS =
  "max-h-[520px] overflow-y-auto [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/25";

export function ContentPanel() {
  const [items, setItems] = useState<ContentRow[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingKeys, setSavingKeys] = useState<string[]>([]);
  const [savedFlash, setSavedFlash] = useState<string[]>([]);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    header: true,
  });

  /* تایمرهای نشان «ذخیره شد» — برای پاک‌سازی هنگام unmount نگه‌داری می‌شوند */
  const flashTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  /** نمایش نشان سبز «ذخیره شد» برای یک کلید — بعد از ۲ ثانیه خودش محو می‌شود */
  const flashSaved = useCallback((key: string) => {
    setSavedFlash((prev) => (prev.includes(key) ? prev : [...prev, key]));
    const timers = flashTimersRef.current;
    const old = timers.get(key);
    if (old) clearTimeout(old);
    timers.set(
      key,
      setTimeout(() => {
        setSavedFlash((prev) => prev.filter((k) => k !== key));
        timers.delete(key);
      }, 2000)
    );
  }, []);

  /* پاک‌سازی تایمرهای باقی‌مانده هنگام خروج از پنل */
  useEffect(() => {
    const timers = flashTimersRef.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, []);

  /** به‌روزرسانی یک ردیف با مقدار تازهٔ سرور — بدون از بین بردن ویرایش‌های ردیف‌های دیگر */
  const applyServerRow = useCallback((row: ContentRow) => {
    setItems((prev) => prev.map((r) => (r.key === row.key ? row : r)));
    setDraft((prev) => ({ ...prev, [row.key]: row.value }));
    setRowErrors((prev) => {
      if (!(row.key in prev)) return prev;
      const next = { ...prev };
      delete next[row.key];
      return next;
    });
  }, []);

  /** دریافت فهرست کامل از سرور — با ریست کامل پیش‌نویس (فقط بارگذاری صریح) */
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await publicFetch<{ items: ContentRow[] }>("/api/admin/content");
      const list = Array.isArray(data.items) ? data.items : [];
      setItems(list);
      const next: Record<string, string> = {};
      for (const row of list) next[row.key] = row.value;
      setDraft(next);
      setRowErrors({});
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "خطا در دریافت فهرست محتوا"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** ذخیرهٔ یک کلید روی سرور — موفق = همگام‌سازی ردیف + نشان سبز | ناموفق = پیام قرمز ردیف */
  const saveKey = useCallback(
    async (key: string, value: string): Promise<boolean> => {
      setSavingKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
      try {
        const data = await publicFetch<{ ok: boolean; items: ContentRow[] }>(
          "/api/admin/content",
          { method: "PUT", body: JSON.stringify({ key, value }) }
        );
        const savedRow = (data.items ?? []).find((r) => r.key === key);
        if (savedRow) {
          applyServerRow(savedRow);
        } else {
          /* پاسخ بدون ردیف — حداقل مقدار محلی را با مقدار ذخیره‌شده همگام کن */
          setDraft((prev) => ({ ...prev, [key]: value }));
        }
        flashSaved(key);
        return true;
      } catch (error) {
        setRowErrors((prev) => ({
          ...prev,
          [key]: error instanceof Error ? error.message : "خطا در ذخیرهٔ این مورد",
        }));
        return false;
      } finally {
        setSavingKeys((prev) => prev.filter((k) => k !== key));
      }
    },
    [applyServerRow, flashSaved]
  );

  /** تغییر مقدار پیش‌نویس یک کلید */
  const setDraftValue = useCallback((key: string, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }, []);

  /** باز و بسته شدن کارت بخش */
  const toggleSection = useCallback((sectionKey: string) => {
    setOpenSections((prev) => ({ ...prev, [sectionKey]: !prev[sectionKey] }));
  }, []);

  /* نقشهٔ سریع کلید → ردیف برای محاسبهٔ وضعیت ویرایش */
  const rowByKey = useMemo(
    () => new Map(items.map((row) => [row.key, row] as const)),
    [items]
  );

  /** آیا این ردیف نسبت به مقدار سرور تغییر کرده است؟ */
  const isDirty = useCallback(
    (key: string) => {
      const row = rowByKey.get(key);
      if (!row) return false;
      return (draft[key] ?? row.value) !== row.value;
    },
    [draft, rowByKey]
  );

  /** ذخیرهٔ همهٔ ردیف‌های ویرایش‌شدهٔ یک بخش — پشت‌سرهم و امن (هر ردیف جدا ذخیره می‌شود) */
  const saveSection = useCallback(
    async (sectionKey: string, rows: ContentRow[]) => {
      const dirtyRows = rows.filter((row) => isDirty(row.key));
      for (const row of dirtyRows) {
        const value = draft[row.key] ?? row.value;
        await saveKey(row.key, value);
      }
    },
    [draft, isDirty, saveKey]
  );

  /* ---------- داده‌های گروه‌بندی‌شده و آمار سربرگ پنل ---------- */
  const grouped = useMemo(() => {
    const bySection: Record<string, ContentRow[]> = {};
    for (const s of SITE_CONTENT_SECTIONS) bySection[s.key] = [];
    const extra: ContentRow[] = [];
    for (const row of items) {
      if (row.section in bySection) bySection[row.section].push(row);
      else extra.push(row);
    }
    return { bySection, extra };
  }, [items]);

  const overriddenCount = useMemo(
    () => items.filter((row) => row.isOverridden).length,
    [items]
  );
  const dirtyCount = useMemo(
    () => items.filter((row) => isDirty(row.key)).length,
    [items, isDirty]
  );
  const savingAny = savingKeys.length > 0;

  /* ---------- حالت بارگذاری ---------- */
  if (loading) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-3xl border bg-card p-6 text-muted-foreground">
        <Loader2 className="size-6 animate-spin text-teal-600 dark:text-teal-300" />
        <p className="text-sm font-bold">در حال دریافت فهرست محتوای سایت…</p>
      </div>
    );
  }

  /* ---------- حالت خطای بارگذاری ---------- */
  if (loadError) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-4 rounded-3xl border bg-card p-6">
        <div className="flex items-start gap-3 rounded-2xl border border-red-300/60 bg-red-50 p-4 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p className="leading-6">{loadError}</p>
        </div>
        <Button onClick={() => void load()} disabled={loading} variant="outline" size="sm">
          <RefreshCw className={cn(loading && "animate-spin")} />
          تلاش دوباره
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ---------- سربرگ پنل: عنوان + آمار + بارگذاری دوباره ---------- */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-5 sm:p-6">
        <div>
          <h2 className="font-black">مدیریت محتوای سایت</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            مجموع {toFaDigits(items.length)} کلید محتوا —{" "}
            {toFaDigits(overriddenCount)} مورد تغییر‌یافته نسبت به پیش‌فرض —{" "}
            {toFaDigits(dirtyCount)} ویرایش ذخیره‌نشده
          </p>
        </div>
        <Button
          onClick={() => void load()}
          variant="outline"
          size="sm"
          disabled={savingAny}
          title="دریافت دوباره از سرور — ویرایش‌های ذخیره‌نشده از بین می‌روند"
        >
          <RefreshCw />
          بارگذاری دوباره
        </Button>
      </div>

      {/* ---------- جعبهٔ راهنما (کهربایی) ---------- */}
      <div className="rounded-3xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-900 sm:p-5 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1.5 leading-6">
            <p>
              تغییرات بلافاصله روی سایت اعمال می‌شود؛ کاربران با رفرش صفحه
              (Ctrl+F5) نسخهٔ جدید را می‌بینند.
            </p>
            <p>
              کلیدهای «خاموش»، بخش مربوطه را از نمایش پنهان می‌کنند — مثلاً
              خاموش‌کردن «نمایش پرسش‌های متداول» همان بخش را از صفحهٔ اصلی حذف
              می‌کند.
            </p>
          </div>
        </div>
      </div>

      {/* ---------- کارت‌های بخش‌ها (به ترتیب رجیستری) ---------- */}
      {SITE_CONTENT_SECTIONS.map((section) => {
        const rows = grouped.bySection[section.key] ?? [];
        const Icon = SECTION_ICONS[section.key] ?? LayoutGrid;
        const isOpen = Boolean(openSections[section.key]);
        const sectionDirty = rows.filter((row) => isDirty(row.key)).length;
        const sectionSaving = rows.some((row) => savingKeys.includes(row.key));

        return (
          <section
            key={section.key}
            className="overflow-hidden rounded-3xl border bg-card"
          >
            {/* سربرگ تاشوی کارت */}
            <button
              type="button"
              onClick={() => toggleSection(section.key)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 p-4 text-right transition-colors hover:bg-accent/40 sm:p-5"
            >
              <span className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500/15 to-violet-500/15 text-teal-700 dark:text-teal-300">
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-black">{section.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {toFaDigits(rows.length)} مورد
                    {sectionDirty > 0
                      ? ` — ${toFaDigits(sectionDirty)} ذخیره‌نشده`
                      : ""}
                  </span>
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform duration-300",
                  isOpen && "rotate-180"
                )}
              />
            </button>

            {isOpen && (
              <div className={cn("space-y-3 border-t px-3 py-4 sm:px-4", SCROLLBAR_CLASS)}>
                {/* دکمهٔ ذخیرهٔ همهٔ تغییرات این بخش */}
                {sectionDirty > 0 && (
                  <div className="flex justify-start">
                    <Button
                      size="sm"
                      onClick={() => void saveSection(section.key, rows)}
                      disabled={sectionSaving}
                    >
                      {sectionSaving ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Save />
                      )}
                      ذخیرهٔ همه ({toFaDigits(sectionDirty)})
                    </Button>
                  </div>
                )}

                {rows.map((row) => (
                  <ContentRowEditor
                    key={row.key}
                    row={row}
                    current={draft[row.key] ?? row.value}
                    dirty={isDirty(row.key)}
                    saving={savingKeys.includes(row.key)}
                    saved={savedFlash.includes(row.key)}
                    error={rowErrors[row.key] ?? ""}
                    onValueChange={setDraftValue}
                    onSave={saveKey}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}

      {/* ---------- کلیدهای خارج از بخش‌های شناخته‌شده (نباید رخ دهد — محافظ) ---------- */}
      {grouped.extra.length > 0 && (
        <section className="overflow-hidden rounded-3xl border bg-card">
          <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
            <h3 className="font-black">سایر</h3>
            <span className="text-xs text-muted-foreground">
              {toFaDigits(grouped.extra.length)} مورد
            </span>
          </div>
          <div className="space-y-3 border-t px-3 py-4 sm:px-4">
            {grouped.extra.map((row) => (
              <ContentRowEditor
                key={row.key}
                row={row}
                current={draft[row.key] ?? row.value}
                dirty={isDirty(row.key)}
                saving={savingKeys.includes(row.key)}
                saved={savedFlash.includes(row.key)}
                error={rowErrors[row.key] ?? ""}
                onValueChange={setDraftValue}
                onSave={saveKey}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ============================================================
   ادیتور یک ردیف — برچسب + کلید خام + ادیتور متناسب با kind
   ============================================================ */

interface ContentRowEditorProps {
  row: ContentRow;
  current: string;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  error: string;
  onValueChange: (key: string, value: string) => void;
  onSave: (key: string, value: string) => Promise<boolean>;
}

function ContentRowEditor({
  row,
  current,
  dirty,
  saving,
  saved,
  error,
  onValueChange,
  onSave,
}: ContentRowEditorProps) {
  const def = DEF_BY_KEY.get(row.key);
  const defaultValue = def?.value ?? "";

  /** ادیتورهای تک‌خطی هرگز نباید خط جدید بپذیرند — چسباندن متن چندخطی نرمال می‌شود */
  const handleChange = (raw: string) => {
    onValueChange(row.key, row.kind === "textarea" ? raw : raw.replace(/\s*\n\s*/g, " ").trim());
  };

  return (
    <div
      className={cn(
        "rounded-2xl border p-3 transition-colors sm:p-4",
        dirty
          ? "border-amber-400/70 bg-amber-50/50 dark:border-amber-500/40 dark:bg-amber-500/5"
          : "border-border/60 bg-background/40"
      )}
    >
      {/* خط اول: برچسب + کلید خام + وضعیت‌ها و دکمه‌ها */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold">{row.label}</p>
            {row.kind === "link" && (
              <span className="rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] font-bold text-violet-700 dark:text-violet-300">
                برچسب دکمه/لینک
              </span>
            )}
            {row.isOverridden && !dirty && (
              <span className="rounded-full bg-teal-500/10 px-2 py-0.5 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                تغییر‌یافته
              </span>
            )}
          </div>
          <p dir="ltr" className="mt-0.5 truncate text-left font-mono text-[11px] text-muted-foreground">
            {row.key}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* نشان سبز موفقیت — بعد از ۲ ثانیه محو می‌شود */}
          {saved && (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              ذخیره شد
            </span>
          )}
          {/* ذخیرهٔ در جریان */}
          {saving && <Loader2 className="size-4 animate-spin text-teal-600 dark:text-teal-300" />}
          {/* بازگشت مقدار سرور به پیش‌فرض رجیستری — فقط برای ردیف‌های تغییر‌یافته */}
          {row.isOverridden && (
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => void onSave(row.key, defaultValue)}
              title={`بازگشت به مقدار پیش‌فرض: ${defaultValue || "(خالی)"}`}
            >
              <RotateCcw />
              بازگشت به پیش‌فرض
            </Button>
          )}
          {/* ذخیرهٔ فقط همین ردیف — فقط وقتی ویرایش‌نشده نیست */}
          {dirty && (
            <Button size="sm" disabled={saving} onClick={() => void onSave(row.key, current)}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              ذخیرهٔ این مورد
            </Button>
          )}
        </div>
      </div>

      {/* ادیتور متناسب با kind */}
      <div className="mt-3">
        {row.kind === "toggle" ? (
          <div className="flex items-center gap-3">
            <Switch
              checked={current === "on"}
              onCheckedChange={(checked) => onValueChange(row.key, checked ? "on" : "off")}
              disabled={saving}
              aria-label={row.label}
            />
            <span
              className={cn(
                "text-xs font-black",
                current === "on"
                  ? "text-teal-700 dark:text-teal-300"
                  : "text-muted-foreground"
              )}
            >
              {current === "on" ? "روشن" : "خاموش"}
            </span>
          </div>
        ) : row.kind === "icon" ? (
          /* انتخابگر آیکون — آیکون فعلی کنار انتخابگر نمایش داده می‌شود */
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {(() => {
                const Cur = CONTENT_ICONS[current.trim().toLowerCase()];
                return Cur ? <Cur className="size-5" /> : null;
              })()}
            </span>
            <select
              value={current}
              disabled={saving}
              onChange={(e) => onValueChange(row.key, e.target.value)}
              aria-label={row.label}
              className="h-9 w-full max-w-xs rounded-lg border border-input bg-transparent px-3 text-sm shadow-sm outline-none focus:ring-2 focus:ring-teal-500/40 dark:bg-card"
            >
              {CONTENT_ICON_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ) : row.kind === "textarea" ? (
          <Textarea
            value={current}
            rows={2}
            maxLength={4000}
            placeholder={defaultValue}
            disabled={saving}
            onChange={(e) => onValueChange(row.key, e.target.value)}
            aria-label={row.label}
          />
        ) : (
          <Input
            value={current}
            maxLength={4000}
            placeholder={defaultValue}
            disabled={saving}
            onChange={(e) => handleChange(e.target.value)}
            aria-label={row.label}
          />
        )}
      </div>

      {/* خطای ذخیرهٔ همین ردیف */}
      {error && <p className="mt-2 text-xs font-bold text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
