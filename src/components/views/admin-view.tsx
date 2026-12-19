"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  Brain,
  BrainCircuit,
  Building2,
  CalendarPlus,
  Check,
  ChevronLeft,
  ClipboardCopy,
  Clock3,
  Calculator,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FlaskConical,
  FileBadge2,
  FileDown,
  FileText,
  FileUp,
  Handshake,
  HeartPulse,
  History,
  Hospital,
  House,
  HousePlus,
  ImagePlus,
  KeyRound,
  Loader2,
  LockKeyhole,
  LogOut,
  Mail,
  Megaphone,
  MonitorPlay,
  Package,
  PackageCheck,
  Pencil,
  Percent,
  Phone,
  Pill,
  Plus,
  ReceiptText,
  RefreshCw,
  Save,
  Send,
  Search,
  ShieldCheck,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
  Star,
  Stethoscope,
  Trash2,
  UserCog,
  Users,
  Video,
  Wallet,
  Wind,
  Wrench,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DoctorPhotoAvatar, DoctorPhotoCard } from "@/components/shared";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Logo } from "@/components/site-header";
import { PanelThemeController, PanelThemeToggle } from "@/components/panel-theme";
import { publicFetch, postJSON, patchJSON, postForm, authHeaders } from "@/lib/api-client";
import { Switch } from "@/components/ui/switch";
import { SERVICE_CATALOG } from "@/lib/service-catalog";
import { ORDER_STATUS_CLASSES, ORDER_STATUS_LABELS, paymentMethodLabel } from "@/lib/pharmacy";
import { faToman } from "@/lib/invoice";
import { toast } from "sonner";
import { JalaliDateTimePicker } from "@/components/jalali-datetime-picker";
import { cn, copyText as copyTextSafe } from "@/lib/utils";
import { AnalyticsPanel } from "@/components/admin/analytics-panel";
import { ContentPanel } from "@/components/admin/content-panel";
import { unlockAudio, playNotify } from "@/lib/sounds";
import { timeAgoFa, toFaDigits, toLatinDigits } from "@/lib/types";
import {
  JALALI_MONTHS,
  tehranDateKey,
  dateKeyToJalali,
  jalaliLabel,
  jalaliMonthLength,
  jalaliToDateKey,
} from "@/lib/jalali";

/* ---------------- types ---------------- */

interface Clinic {
  id: string;
  code: string;
  name: string;
  kind: string;
  address: string | null;
  phone: string | null;
  _count: { doctors: number; shifts: number };
}

interface AdminDoctor {
  id: string;
  name: string;
  specialty: string;
  username: string;
  bio: string | null;
  experienceYears: number;
  rating: number;
  /* مورد ۳: نرخ ویزیت پزشک (تومان) */
  visitRate: number;
  isOnShift: boolean;
  isOnline: boolean;
  isInPerson: boolean;
  clinicId: string | null;
  clinicName: string;
  clinicCode: string;
  /* مورد ۴: فلگ وجود عکس پروفایل */
  hasPhoto?: boolean;
  /* اعلان شخصی بله/تلگرام پزشک — مورد ۱ کاربر */
  notifyBotsEnabled?: boolean;
  notifyBaleToken?: string;
  notifyBaleChat?: string;
  notifyTelegramToken?: string;
  notifyTelegramChat?: string;
  /* اعلان ایمیلی پزشک — مورد ۲ کاربر */
  notifyEmail?: string;
  shiftCount: number;
}

/**
 * مورد ۴ — تبدیل فایل انتخاب‌شده به data URL مربعی کوچک (۵۱۲px، JPEG)
 * برش مرکزی مربع + فشرده‌سازی سمت مرورگر تا حجم دیتابیس و ارسال سبک بماند
 */
export async function fileToPhotoDataUrl(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw new Error("فقط عکس با فرمت JPG یا PNG یا WebP پشتیبانی می‌شود");
  }
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("عکس خوانده نشد")); };
    im.src = url;
  });
  const side = Math.min(img.width, img.height);
  const size = Math.min(512, side);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("خطا در پردازش عکس");
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.82);
}

/** انتخابگر عکس پروفایل پزشک — پیش‌نمایش دایره‌ای + انتخاب + حذف */
function DoctorPhotoPicker({
  value,
  currentHasPhoto,
  doctorId,
  onChange,
  onRemove,
}: {
  value: string;
  currentHasPhoto?: boolean;
  doctorId?: string;
  onChange: (dataUrl: string) => void;
  onRemove?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const preview = value || (doctorId && currentHasPhoto ? `/api/doctors/${doctorId}/photo` : null);
  const choose = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      onChange(await fileToPhotoDataUrl(f));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در پردازش عکس");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-dashed border-primary/50 bg-primary/5 transition-all hover:border-primary hover:bg-primary/10"
        title="انتخاب عکس پزشک"
      >
        {preview ? (
          <>
            <img src={preview} alt="پیش‌نمایش عکس پزشک" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[9px] font-black text-white opacity-0 transition-opacity group-hover:opacity-100">تغییر</span>
          </>
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-primary">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            <span className="text-[9px] font-black">انتخاب عکس</span>
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-black">عکس پروفایل پزشک</p>
        <p className="mt-0.5 text-[10px] leading-5 text-muted-foreground">
          JPG یا PNG یا WebP — مربع و واضح باشد؛ پس از ثبت، عکس در سایت برای بیماران و در پنل پزشک نمایش داده می‌شود.
        </p>
        {preview && (
          <button
            type="button"
            onClick={() => { onChange(""); onRemove?.(); }}
            className="mt-1 inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-1 text-[10px] font-black text-rose-600 transition-colors hover:bg-rose-500 hover:text-white dark:text-rose-300"
          >
            <Trash2 className="h-3 w-3" />
            حذف عکس
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void choose(e.target.files?.[0])}
      />
    </div>
  );
}

interface AdminShift {
  id: string;
  date: string;
  startMin: number;
  endMin: number;
  active: boolean;
  doctorName: string;
  specialty: string;
  clinicName: string;
  /* مورد ۳: نرخ ویزیت شیفت یا پزشک */
  visitRate: number;
}

interface Stats {
  clinicCount: number;
  doctorCount: number;
  shiftCount: number;
  todayShifts: number;
}

interface AdminMe {
  admin: boolean;
  stats?: Stats;
  credentialsMissing?: boolean;
}

const SPECIALTY_PRESETS = [
  "پزشک عمومی", "پزشک داخلی", "متخصص قلب و عروق", "متخصص مغز و اعصاب",
  "متخصص گوارش", "متخصص ریه", "متخصص ارتوپدی", "متخصص پوست و مو",
  "متخصص زنان و زایمان", "متخصص اطفال", "متخصص اورولوژی", "متخصص چشم",
  "متخصص گوش و حلق و بینی", "متخصص روانپزشکی", "دندانپزشک",
];

function fmtMin(m: number): string {
  const h = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return toFaDigits(`${h}:${mm}`);
}

const TIME_OPTIONS = Array.from({ length: 37 }, (_, i) => 6 * 60 + i * 30); // 06:00 → 23:30

/* ---------- مورد ۱: ورودی مبلغ تومان — جداکننده سه‌رقمی، بدون شمارنده ---------- */

/** «۱۵۰۰۰۰» → «150,000» — فقط رقم نگه داشته می‌شود و سه‌رقمی جدا می‌شود */
function formatToman(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "").slice(0, 12);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** «150,000» → 150000 */
function parseToman(formatted: string): number {
  return Number(formatted.replace(/[^\d]/g, "")) || 0;
}

/** ورودی مبلغ با جداکننده سه‌رقمی — بدون فلش شمارنده؛ فقط تایپ با کیبورد */
function TomanInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      onChange={(e) => onChange(formatToman(e.target.value))}
      placeholder={placeholder ?? "مثلاً 150,000"}
      className={cn("text-left", className)}
      style={{ direction: "ltr" }}
      aria-label={ariaLabel}
    />
  );
}

/* ============================================================ */

export function AdminView() {
  /* مورد ۴: هیچ‌وقت ورود خودکار وجود ندارد — همیشه با فرم «یوزر + رمز» شروع می‌شود.
     نشست روی سرور هم کوتاه/نشستی است؛ با خروج یا بستن مرورگر دوباره لاگین لازم است. */
  const [admin, setAdmin] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [credentialsMissing, setCredentialsMissing] = useState(false);

  const applyMe = (r: AdminMe) => {
    setAdmin(r.admin);
    setStats(r.stats ?? null);
    if (typeof r.credentialsMissing === "boolean") setCredentialsMissing(r.credentialsMissing);
  };

  const refreshStats = () =>
    publicFetch<AdminMe>("/api/admin/me")
      .then(applyMe)
      .catch(() => {});

  /* مورد ۱۰: پس از ورود، آمار و وضعیت رمز پیش‌فرض بلافاصله بارگذاری می‌شود */
  const handleLogin = () => {
    setAdmin(true);
    void refreshStats();
  };

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-gradient-to-br from-teal-950/5 via-background to-slate-900/5">
      {admin ? (
        <AdminDashboard
          stats={stats}
          onStatsChange={refreshStats}
          onLogout={() => setAdmin(false)}
          credentialsMissing={credentialsMissing}
        />
      ) : (
        <AdminLogin onLogin={handleLogin} />
      )}
    </div>
  );
}

/* ============================================================
   Admin login
============================================================ */

function AdminLogin({ onLogin }: { onLogin: () => void }) {
  /* مورد ۴: ورود با یوزر + رمز؛ یوزر ثابت مدیر dr247 است */
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const login = async () => {
    if (!username || !password || busy) return;
    setBusy(true);
    try {
      await postJSON("/api/admin/login", { username, password });
      toast.success("خوش آمدید مدیر سیستم 👑");
      onLogin();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ورود");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-1 items-center justify-center px-4 py-10">
      {/* مورد ۲۰: هاله‌های نور متحرک پس‌زمینه ورود مدیر */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="blob h-72 w-72 bg-violet-400/20 top-[10%] right-[8%]" />
        <div className="blob h-80 w-80 bg-fuchsia-400/15 bottom-[12%] left-[10%] [animation-delay:2s]" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md"
      >
        {/* مورد ۲۰: قاب گرادیانی متحرک دور کارت ورود */}
        <motion.div
          className="rounded-[2rem] bg-gradient-to-l from-violet-600 via-fuchsia-500 to-teal-500 p-[2px] shadow-2xl shadow-violet-500/20"
          animate={{ backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
          transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
          style={{ backgroundSize: "200% 200%" }}
        >
          <div className="rounded-[calc(2rem-2px)] bg-card p-8">
            <div className="mb-7 flex flex-col items-center gap-3 text-center">
              <motion.span
                className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-xl shadow-violet-500/30"
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              >
                <LockKeyhole className="h-8 w-8" />
              </motion.span>
              <h1 className="text-xl font-black">پنل مدیریت سیستم</h1>
              <p className="text-xs leading-6 text-muted-foreground">
                این بخش فقط برای مدیر سیستم است. درمانگاه‌ها، پزشکان و شیفت‌ها را همین‌جا تعریف کنید.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-user">نام کاربری مدیر</Label>
                <Input
                  id="admin-user"
                  type="password"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void login()}
                  /* مورد ۲ امنیتی: نام کاربری مدیر هرگز به‌صورت متن آشکار نمایش داده نمی‌شود
                     — هم placeholder و هم تایپِ کاربر به‌شکل ستاره (•) پوشانده می‌شود */
                  placeholder="••••••••"
                  className="h-11 rounded-xl tracking-[0.4em]"
                  style={{ direction: "ltr" }}
                  autoComplete="username"
                  title="نام کاربری مدیر — به‌صورت ستاره نمایش داده می‌شود"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-pass">رمز عبور مدیر</Label>
                <Input
                  id="admin-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void login()}
                  placeholder="••••••••"
                  className="h-11 rounded-xl"
                  style={{ direction: "ltr" }}
                  autoComplete="current-password"
                />
              </div>
              <Button onClick={login} disabled={busy || !username || !password} className="h-12 w-full rounded-xl bg-gradient-to-l from-violet-600 via-fuchsia-500 to-teal-500 text-base text-white hover:opacity-95">
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
                ورود به پنل مدیریت
              </Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/* ============================================================
   Admin dashboard
============================================================ */

function AdminDashboard({
  stats,
  onStatsChange,
  onLogout,
  credentialsMissing,
}: {
  stats: Stats | null;
  onStatsChange: () => void;
  onLogout: () => void;
  credentialsMissing: boolean;
}) {
  const logout = async () => {
    try {
      await publicFetch("/api/admin/login", { method: "DELETE" });
      toast.success("خارج شدید");
      onLogout();
    } catch {
      toast.error("خطا در خروج");
    }
  };

  /* مورد ۱۰: تب فعال کنترل‌شده است — با هر جابه‌جایی، اسکرول به ابتدای پنل
     برمی‌گردد تا کاربر مجبور به اسکرول دستی به بالا نباشد */
  const [activeTab, setActiveTab] = useState("clinics");
  const changeTab = (v: string) => {
    setActiveTab(v);
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6 sm:py-8">
      {/* مورد ۱۲: تم مستقل پنل ادمین — هنگام خروج از پنل، تم سایت برمی‌گردد */}
      <PanelThemeController panel="admin" />
      {/* header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* مورد ۶: در پنل مدیریت لوگو نباید به سایت اصلی لینک کند — فقط نمایش */}
          <Logo noLink />
          <span className="hidden h-8 w-px bg-border sm:block" />
          <div className="sm:block">
            <p className="text-sm font-black sm:text-base">پنل مدیریت سیستم</p>
            <p className="text-[10px] text-muted-foreground sm:hidden">درمانگاه • پزشک • شیفت • تخفیف</p>
            <p className="hidden text-[10px] text-muted-foreground sm:block">درمانگاه‌ها، پزشکان و شیفت‌ها</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* مورد ۱۲: تغییر تم مخصوص پنل مدیریت — مستقل از سایت و سایر پنل‌ها */}
          <PanelThemeToggle panel="admin" />
          <Button variant="outline" onClick={logout} className="rounded-full border-rose-300 text-rose-600 hover:bg-rose-500/10">
            <LogOut className="h-4 w-4" />
            خروج
          </Button>
        </div>
      </div>

      {/* تغییر ۸: اعلان فوری سفارش/ویزیت جدید — زنگوله + صدا + اعلان مرورگر */}
      <AdminActivityWatcher />

      {/* stats — مورد ۱۰: فشرده‌سازی برای موبایل — مورد ۲۰: هاور و درخشش */}
      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {[
            { label: "درمانگاه / بیمارستان", value: stats.clinicCount, icon: Hospital, tint: "bg-teal-500/15 text-teal-600 dark:text-teal-400" },
            { label: "پزشک ثبت‌شده", value: stats.doctorCount, icon: Stethoscope, tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
            { label: "کل شیفت‌ها", value: stats.shiftCount, icon: Clock3, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
            { label: "شیفت امروز", value: stats.todayShifts, icon: CalendarPlus, tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              whileHover={{ y: -3 }}
              className="flex items-center gap-2.5 rounded-2xl border bg-card p-3 transition-colors hover:border-primary/40 hover:shadow-lg hover:shadow-teal-500/10 sm:p-4"
            >
              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11", s.tint)}>
                <s.icon className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-black sm:text-xl">{toFaDigits(s.value)}</p>
                <p className="truncate text-[9.5px] font-semibold text-muted-foreground sm:text-[10px]">{s.label}</p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={changeTab} dir="rtl">
        {/* منوی دو ردیفه — ردیف اول: بخش‌های اصلی و روزمره؛ ردیف دوم: بخش‌های تکمیلی.
            تفکیک دو ردیف هم خوانایی فایل و منو را بالا می‌برد و هم برای اضافه‌کردن
            آیتم‌های جدید در آینده جا می‌گذارد (هر ردیف grid مستقل + flex-wrap در موبایل) */}
        <TabsList className="mb-2 flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl p-1 sm:grid sm:grid-cols-6 sm:gap-px">
          <TabsTrigger value="clinics" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2.5">
            <Hospital className="h-4 w-4" />
            <span className="whitespace-nowrap">درمانگاه‌ها</span>
          </TabsTrigger>
          <TabsTrigger value="doctors" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2.5">
            <Stethoscope className="h-4 w-4" />
            <span className="whitespace-nowrap">پزشکان</span>
          </TabsTrigger>
          {/* روانشناسان — تعریف مشاور/روانشناس مثل پزشک؛ پنل مستقل با لینک مخفی */}
          <TabsTrigger value="psychologists" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2.5">
            <BrainCircuit className="h-4 w-4" />
            <span className="whitespace-nowrap">روانشناسان</span>
          </TabsTrigger>
          <TabsTrigger value="online-doctors" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2.5">
            <Video className="h-4 w-4" />
            <span className="whitespace-nowrap">ویزیت آنلاین</span>
          </TabsTrigger>
          <TabsTrigger value="shifts" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2.5">
            <Clock3 className="h-4 w-4" />
            <span className="whitespace-nowrap">شیفت‌ها</span>
          </TabsTrigger>
          {/* overflow-visible!: نشان قرمز شمارنده بالای تب قاب گرفته نشود (رفع باگ جابه‌جایی آیکون/نشان) */}
          <TabsTrigger value="orders" className="relative h-9 flex-none justify-center gap-1.5 rounded-xl overflow-visible! px-2.5">
            <Package className="h-4 w-4" />
            <span className="whitespace-nowrap">سفارش دارو</span>
            <OrdersBadge />
          </TabsTrigger>
          <TabsTrigger value="payments" className="relative h-9 flex-none justify-center gap-1.5 rounded-xl overflow-visible! px-2.5">
            <Wallet className="h-4 w-4" />
            <span className="whitespace-nowrap">تایید پرداخت‌ها</span>
            <PaymentsBadge />
          </TabsTrigger>
        </TabsList>
        <TabsList className="mb-5 flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl border-dashed p-1 text-muted-foreground sm:grid sm:grid-cols-7 sm:gap-px">
          <TabsTrigger value="discounts" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <Percent className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">تخفیف‌ها</span>
          </TabsTrigger>
          <TabsTrigger value="nursing" className="relative h-8 flex-none justify-center gap-1.5 rounded-xl overflow-visible! px-2 text-[11px]">
            <HousePlus className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">پرستاری منزل</span>
            <NursingBadge />
          </TabsTrigger>
          <TabsTrigger value="partners" className="relative h-8 flex-none justify-center gap-1.5 rounded-xl overflow-visible! px-2 text-[11px]">
            <Handshake className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">همکاری‌ها</span>
            <PartnersBadge />
          </TabsTrigger>
          {/* مورد ۷: خدمات روانکاوی و مشاوره — درخواست‌های فرم سایت */}
          <TabsTrigger value="counseling" className="relative h-8 flex-none justify-center gap-1.5 rounded-xl overflow-visible! px-2 text-[11px]">
            <Brain className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">روانکاوی و مشاوره</span>
            <CounselingBadge />
          </TabsTrigger>
          {/* مورد ۶: کاربران سایت — همهٔ ثبت‌نامی‌ها و ورودی‌ها با اطلاعات کامل */}
          <TabsTrigger value="users" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <Users className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">کاربران سایت</span>
          </TabsTrigger>
          <TabsTrigger value="invoices" className="relative h-8 flex-none justify-center gap-1.5 rounded-xl overflow-visible! px-2 text-[11px]">
            <ReceiptText className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">فاکتورساز</span>
          </TabsTrigger>
          <TabsTrigger value="feedback" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <Star className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">نظرسنجی</span>
          </TabsTrigger>
          {/* مورد ۲ کاربر — تب تبلیغات سایت */}
          <TabsTrigger value="ads" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <Megaphone className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">تبلیغات</span>
          </TabsTrigger>
          {/* خواست صاحب سایت — تب «خدمات سایت»: کلید فعال/غیرفعال هر خدمت منو */}
          <TabsTrigger value="services" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <Wrench className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">خدمات سایت</span>
          </TabsTrigger>
          {/* مورد ۱۰ کاربر — تب آمار بازدید سایت: تعداد بازدید روزانه، دستگاه‌ها، هر صفحه */}
          <TabsTrigger value="analytics" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">آمار بازدید</span>
          </TabsTrigger>
          {/* مورد ۱۱ کاربر — تب محتوای سایت: ویرایش متن‌ها/عنوان‌ها و روشن/خاموش بخش‌ها */}
          <TabsTrigger value="content" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">محتوای سایت</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <UserCog className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">تنظیمات</span>
          </TabsTrigger>
          <TabsTrigger value="logs" className="h-8 flex-none justify-center gap-1.5 rounded-xl px-2 text-[11px]">
            <LockKeyhole className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">لاگ ورود</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="clinics">
          <ClinicsTab onChange={onStatsChange} />
        </TabsContent>
        <TabsContent value="doctors">
          <DoctorsTab onChange={onStatsChange} />
        </TabsContent>
        <TabsContent value="psychologists">
          <PsychologistsTab />
        </TabsContent>
        <TabsContent value="online-doctors">
          <OnlineDoctorsTab onChange={onStatsChange} />
        </TabsContent>
        <TabsContent value="shifts">
          <ShiftsTab onChange={onStatsChange} />
        </TabsContent>
        <TabsContent value="discounts">
          <DiscountsTab />
        </TabsContent>
        <TabsContent value="orders">
          <PharmacyOrdersTab />
        </TabsContent>
        <TabsContent value="payments">
          <PaymentsTab />
        </TabsContent>
        <TabsContent value="invoices">
          <InvoicesTab />
        </TabsContent>
        <TabsContent value="nursing">
          <NursingTab />
        </TabsContent>
        <TabsContent value="partners">
          <PartnersTab />
        </TabsContent>
        <TabsContent value="counseling">
          <CounselingTab />
        </TabsContent>
        <TabsContent value="users">
          <UsersTab />
        </TabsContent>
        <TabsContent value="feedback">
          <FeedbackTab />
        </TabsContent>
        {/* مورد ۲ کاربر — مدیریت تبلیغات سایت */}
        <TabsContent value="ads">
          <AdsTab />
        </TabsContent>
        {/* خواست صاحب سایت — کلید فعال/غیرفعال خدمات منو */}
        <TabsContent value="services">
          <ServicesTab />
        </TabsContent>
        {/* مورد ۱۰ کاربر — آمار بازدید سایت: بازدید روزانه، دستگاه‌ها، هر صفحه */}
        <TabsContent value="analytics">
          <AnalyticsPanel />
        </TabsContent>
        {/* مورد ۱۱ کاربر — محتوای سایت: ویرایش متن‌ها و روشن/خاموش بخش‌ها */}
        <TabsContent value="content">
          <ContentPanel />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab onLogout={logout} credentialsMissing={credentialsMissing} />
        </TabsContent>
        <TabsContent value="logs">
          <LogsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ============================================================
   Clinics tab
============================================================ */

function ClinicsTab({ onChange }: { onChange: () => void }) {
  const [clinics, setClinics] = useState<Clinic[] | null>(null);
  const [form, setForm] = useState({ name: "", kind: "clinic", address: "", phone: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    publicFetch<{ clinics: Clinic[] }>("/api/admin/clinics")
      .then((r) => setClinics(r.clinics))
      .catch(() => setClinics([]));
  }, []);

  useEffect(load, [load]);

  const add = async () => {
    if (form.name.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      await postJSON("/api/admin/clinics", form);
      toast.success("درمانگاه ثبت شد");
      setForm({ name: "", kind: "clinic", address: "", phone: "" });
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string, name: string) => {
    if (!confirm(`حذف «${name}»؟`)) return;
    try {
      await publicFetch(`/api/admin/clinics/${id}`, { method: "DELETE" });
      toast.success("حذف شد");
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
      {/* add form */}
      <div className="h-fit rounded-3xl border bg-card p-6">
        <h3 className="mb-4 flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <Plus className="h-5 w-5" />
          </span>
          درمانگاه / بیمارستان جدید
        </h3>
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label>نام *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثلاً درمانگاه نوین سلامت" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label>نوع</Label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { k: "clinic", label: "درمانگاه", icon: Building2 },
                { k: "hospital", label: "بیمارستان", icon: Hospital },
              ].map((o) => (
                <button
                  key={o.k}
                  type="button"
                  onClick={() => setForm({ ...form, kind: o.k })}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border-2 p-2.5 text-sm font-bold transition-all",
                    form.kind === o.k ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/40"
                  )}
                >
                  <o.icon className="h-4 w-4" />
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>آدرس (اختیاری)</Label>
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="خیابان …" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label>تلفن (اختیاری)</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="۰۲۱-…" className="h-11 rounded-xl" />
          </div>
          <Button onClick={add} disabled={busy || form.name.trim().length < 3} className="btn-med h-11 w-full rounded-xl">
            {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Plus className="h-4.5 w-4.5" />}
            ثبت درمانگاه
          </Button>
        </div>
      </div>

      {/* list */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-4 font-black">فهرست درمانگاه‌ها</h3>
        {clinics === null ? (
          <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        ) : clinics.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">هنوز درمانگاهی ثبت نشده است.</p>
        ) : (
          <div className="max-h-[28rem] space-y-2.5 overflow-y-auto pl-1">
            {clinics.map((c) => (
              <motion.div key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-2xl border p-4">
                <span className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                  c.kind === "hospital" ? "bg-rose-500/15 text-rose-500" : "bg-teal-500/15 text-teal-600 dark:text-teal-400"
                )}>
                  {c.kind === "hospital" ? <Hospital className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{c.name} <span className="text-[10px] font-semibold text-muted-foreground">{c.kind === "hospital" ? "• بیمارستان" : "• درمانگاه"}</span></p>
                  <p className="text-[11px] text-muted-foreground">
                    <span style={{ direction: "ltr" }}>{c.code}</span>
                    {" • "}
                    {toFaDigits(c._count.doctors)} پزشک
                    {" • "}
                    {toFaDigits(c._count.shifts)} شیفت
                    {c.address && <> • {c.address}</>}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => remove(c.id, c.name)} className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-600" aria-label={`حذف ${c.name}`}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   Doctors tab
============================================================ */

function DoctorsTab({ onChange }: { onChange: () => void }) {
  const [doctors, setDoctors] = useState<AdminDoctor[] | null>(null);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [form, setForm] = useState({
    name: "", specialty: "", username: "", password: "",
    experienceYears: "5", bio: "", clinicId: "",
    /* مورد ۳: نرخ ویزیت پزشک (تومان) — با جداکننده سه‌رقمی */
    visitRate: "150,000",
    /* مورد ۴: عکس پروفایل پزشک (data URL) */
    photo: "",
  });
  const [busy, setBusy] = useState(false);
  const [pwEdit, setPwEdit] = useState<{ id: string; value: string } | null>(null);
  /* اعلان شخصی بله/تلگرام هر پزشک — مورد ۱ کاربر */
  const [botsEdit, setBotsEdit] = useState<AdminDoctor | null>(null);
  /* مورد ۳: ویرایش کامل پزشک با آیکون مداد — بدون نیاز به حذف و ثبت مجدد */
  const [edit, setEdit] = useState<{
    id: string;
    name: string;
    specialty: string;
    username: string;
    experienceYears: string;
    bio: string;
    clinicId: string;
    visitRate: string;
    /* مورد ۴: عکس — فقط اگر کاربر دست بزند اعمال می‌شود */
    photo: string;
    photoTouched: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const startEdit = (d: AdminDoctor) => {
    setPwEdit(null);
    setEdit({
      id: d.id,
      name: d.name,
      specialty: d.specialty,
      username: d.username,
      experienceYears: String(d.experienceYears),
      bio: d.bio ?? "",
      clinicId: d.clinicId ?? "",
      visitRate: formatToman(String(d.visitRate ?? 0)),
      photo: "",
      photoTouched: false,
    });
  };

  const saveEdit = async () => {
    if (!edit || saving) return;
    setSaving(true);
    try {
      await publicFetch(`/api/admin/doctors/${edit.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: edit.name,
          specialty: edit.specialty,
          username: edit.username.toLowerCase().trim(),
          experienceYears: Number(edit.experienceYears) || 0,
          bio: edit.bio,
          clinicId: edit.clinicId || null,
          visitRate: parseToman(edit.visitRate),
          /* مورد ۴: عکس — فقط وقتی دست زده شده باشد */
          ...(edit.photoTouched ? (edit.photo ? { photo: edit.photo } : { photoRemove: true }) : {}),
        }),
      });
      toast.success("اطلاعات پزشک با موفقیت ویرایش شد");
      setEdit(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ویرایش پزشک");
    } finally {
      setSaving(false);
    }
  };

  const load = useCallback(() => {
    publicFetch<{ doctors: AdminDoctor[] }>("/api/admin/doctors")
      .then((r) => setDoctors(r.doctors.filter((d) => d.isInPerson)))
      .catch(() => setDoctors([]));
    publicFetch<{ clinics: Clinic[] }>("/api/admin/clinics")
      .then((r) => setClinics(r.clinics))
      .catch(() => {});
  }, []);

  useEffect(load, [load]);

  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await postJSON("/api/admin/doctors", {
        ...form,
        experienceYears: Number(form.experienceYears) || 5,
        visitRate: parseToman(form.visitRate),
        /* خواست صاحب سایت: پزشک حضوری دیگر هرگز فلگ آنلاین نمی‌گیرد */
        isOnline: false,
        isInPerson: true,
        photo: form.photo || undefined,
      });
      toast.success("پزشک حضوری ثبت شد — نام کاربری و رمز را به او بدهید");
      setForm({ name: "", specialty: "", username: "", password: "", experienceYears: "5", bio: "", clinicId: "", visitRate: "150,000", photo: "" });
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  /* مورد ۲: فعال/غیرفعال کردن ویزیت آنلاین برای پزشک حضوری — بدون حذف و ثبت مجدد */
  const toggleOnline = async (d: AdminDoctor) => {
    try {
      await publicFetch(`/api/admin/doctors/${d.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isOnline: !d.isOnline }),
      });
      toast.success(d.isOnline ? "ویزیت آنلاین این پزشک خاموش شد" : "این پزشک به بخش ویزیت آنلاین هم اضافه شد");
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const changePw = async (id: string) => {
    if (!pwEdit || pwEdit.value.length < 6) {
      toast.error("رمز جدید باید حداقل ۶ کاراکتر باشد");
      return;
    }
    try {
      await publicFetch(`/api/admin/doctors/${id}`, { method: "PATCH", body: JSON.stringify({ password: pwEdit.value }) });
      toast.success("رمز پزشک تغییر کرد");
      setPwEdit(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const changeClinic = async (id: string, clinicId: string) => {
    try {
      await publicFetch(`/api/admin/doctors/${id}`, { method: "PATCH", body: JSON.stringify({ clinicId: clinicId || null }) });
      toast.success("درمانگاه پزشک به‌روزرسانی شد");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const remove = async (id: string, name: string) => {
    if (!confirm(`حذف «${name}»؟ پرونده‌های او بدون پزشک می‌شوند و شیفت‌هایش حذف می‌شود.`)) return;
    try {
      await publicFetch(`/api/admin/doctors/${id}`, { method: "DELETE" });
      toast.success("پزشک حذف شد");
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
      {/* add form */}
      <div className="h-fit rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <UserCog className="h-5 w-5" />
          </span>
          ثبت پزشک جدید
        </h3>
        <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
          پزشکان از قبل توسط شما ثبت می‌شوند و فقط با نام کاربری/رمز وارد می‌شوند.
        </p>
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label>نام و نام خانوادگی *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="دکتر فریده رستمی" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label>تخصص *</Label>
            <Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="مثلاً متخصص گوارش" className="h-11 rounded-xl" list="spec-presets" />
            <datalist id="spec-presets">
              {SPECIALTY_PRESETS.map((s) => <option key={s} value={s} />)}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>نام کاربری *</Label>
              <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} placeholder="farideh" className="h-11 rounded-xl" style={{ direction: "ltr" }} />
            </div>
            <div className="space-y-1.5">
              <Label>رمز عبور *</Label>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="حداقل ۶ کاراکتر" className="h-11 rounded-xl" style={{ direction: "ltr" }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>سابقه (سال)</Label>
              <Input type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label>درمانگاه</Label>
              <select
                value={form.clinicId}
                onChange={(e) => setForm({ ...form, clinicId: e.target.value })}
                className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
              >
                <option value="">— بدون درمانگاه —</option>
                {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          {/* مورد ۳: نرخ ویزیت پزشک — در سایت و فاکتور نمایش داده می‌شود */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Percent className="h-3.5 w-3.5 text-emerald-500" />
              نرخ ویزیت (تومان) *
            </Label>
            <TomanInput
              value={form.visitRate}
              onChange={(v) => setForm({ ...form, visitRate: v })}
              ariaLabel="نرخ ویزیت پزشک به تومان"
              className="h-11 rounded-xl"
            />
            <p className="text-[10px] text-muted-foreground">
              این مبلغ در سایت برای بیماران نمایش داده می‌شود و در صدور فاکتور همان مبلغ محاسبه می‌شود.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>معرفی کوتاه (اختیاری)</Label>
            <Input value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="یک جمله درباره رویکرد درمانی" className="h-11 rounded-xl" />
          </div>
          {/* مورد ۴: انتخاب عکس پروفایل پزشک */}
          <div className="rounded-xl border bg-background p-3">
            <DoctorPhotoPicker
              value={form.photo}
              onChange={(dataUrl) => setForm({ ...form, photo: dataUrl })}
            />
          </div>
          {/* خواست صاحب سایت: پزشکان حضوری دیگر به بخش ویزیت آنلاین وصل نمی‌شوند —
             دو بخش کاملاً جدایند؛ پزشک ویزیت آنلاین را از تب «ویزیت آنلاین» ثبت کنید. */}
          <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-3 text-[10.5px] leading-5 text-muted-foreground">
            پزشکان این بخش فقط برای شیفت حضوری‌اند؛ برای بخش ویزیت آنلاین، از تب «ویزیت آنلاین» پزشک جداگانه ثبت کنید تا دو فهرست هیچ‌وقت قاطی نشوند.
          </div>
          <Button
            onClick={add}
            disabled={busy || form.name.trim().length < 3 || !form.specialty || !form.username || form.password.length < 6}
            className="btn-med h-11 w-full rounded-xl"
          >
            {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Plus className="h-4.5 w-4.5" />}
            ثبت پزشک
          </Button>
        </div>
      </div>

      {/* list */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-4 font-black">فهرست پزشکان</h3>
        {doctors === null ? (
          <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        ) : doctors.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">هنوز پزشکی ثبت نشده است.</p>
        ) : (
          <div className="max-h-[30rem] space-y-2.5 overflow-y-auto pl-1">
            {doctors.map((d) => (
              <motion.div key={d.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border p-4">
                <div className="flex flex-wrap items-center gap-3">
                  {/* مورد ۴: عکس پزشک در فهرست ادمین */}
                  <DoctorPhotoAvatar doctorId={d.id} name={d.name} hasPhoto={d.hasPhoto} size={44} className="shrink-0" ring={false} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 font-bold">
                      {d.name} <span className="text-[10px] text-muted-foreground">• {d.specialty}</span>
                      {d.isOnline && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/10 px-2 py-0.5 text-[9px] font-black text-sky-600 dark:text-sky-300">
                          <MonitorPlay className="h-2.5 w-2.5" />
                          ویزیت آنلاین
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      <span style={{ direction: "ltr" }}>{d.username}</span>
                      {" • "}
                      {d.clinicName}
                      {" • "}
                      {toFaDigits(d.shiftCount)} شیفت
                      {" • "}
                      <span className="font-black text-emerald-600 dark:text-emerald-400">
                        نرخ ویزیت: {toFaDigits((d.visitRate || 0).toLocaleString("en-US"))} تومان
                      </span>
                    </p>
                  </div>
                  {/* مورد ۲: روشن/خاموش کردن ویزیت آنلاین همین پزشک با یک کلیک */}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => toggleOnline(d)}
                    className={cn(
                      d.isOnline
                        ? "text-sky-500 hover:bg-sky-500/10 hover:text-sky-600"
                        : "text-muted-foreground hover:bg-sky-500/10 hover:text-sky-500"
                    )}
                    aria-label={d.isOnline ? "خاموش کردن ویزیت آنلاین" : "فعال کردن ویزیت آنلاین"}
                    title={d.isOnline ? "ویزیت آنلاین فعال است — کلیک برای خاموش کردن" : "ویزیت آنلاین خاموش است — کلیک برای فعال کردن"}
                  >
                    <MonitorPlay className="h-4 w-4" />
                  </Button>
                  {/* اعلان شخصی بله/تلگرام پزشک — مورد ۱ کاربر */}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setBotsEdit(d)}
                    className={cn(
                      d.notifyBotsEnabled
                        ? "text-sky-500 hover:bg-sky-500/10 hover:text-sky-600"
                        : "text-muted-foreground hover:bg-sky-500/10 hover:text-sky-500"
                    )}
                    aria-label={`اعلان پیام‌رسان ${d.name}`}
                    title={d.notifyBotsEnabled ? "اعلان بله/تلگرام این پزشک فعال است — کلیک برای ویرایش" : "تنظیم اعلان بله/تلگرام برای این پزشک"}
                  >
                    <BellRing className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => startEdit(d)} className="text-muted-foreground hover:text-primary" aria-label={`ویرایش ${d.name}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPwEdit(pwEdit?.id === d.id ? null : { id: d.id, value: "" })} className="text-muted-foreground hover:text-primary" aria-label="تغییر رمز">
                    <KeyRound className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(d.id, d.name)} className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-600" aria-label={`حذف ${d.name}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <AnimatePresence>
                  {/* فرم ویرایش کامل — مورد ۳ */}
                  {edit?.id === d.id && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <div className="mt-3 space-y-3 rounded-xl border border-primary/30 bg-primary/[0.04] p-3.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-black text-primary">
                          <Pencil className="h-3.5 w-3.5" />
                          ویرایش اطلاعات پزشک
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-[11px]">نام و نام خانوادگی</Label>
                            <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className="h-10 rounded-lg" />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">تخصص</Label>
                            <Input value={edit.specialty} onChange={(e) => setEdit({ ...edit, specialty: e.target.value })} className="h-10 rounded-lg" list="spec-presets" />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">نام کاربری</Label>
                            <Input value={edit.username} onChange={(e) => setEdit({ ...edit, username: e.target.value })} className="h-10 rounded-lg" style={{ direction: "ltr" }} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">سابقه (سال)</Label>
                            <Input type="number" min={0} max={60} value={edit.experienceYears} onChange={(e) => setEdit({ ...edit, experienceYears: e.target.value })} className="h-10 rounded-lg" />
                          </div>
                          <div className="space-y-1">
                            <Label className="flex items-center gap-1 text-[11px]">
                              <Percent className="h-3 w-3 text-emerald-500" />
                              نرخ ویزیت (تومان)
                            </Label>
                            <TomanInput
                              value={edit.visitRate}
                              onChange={(v) => setEdit({ ...edit, visitRate: v })}
                              ariaLabel="نرخ ویزیت به تومان"
                              className="h-10 rounded-lg"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">درمانگاه</Label>
                            <select
                              value={edit.clinicId}
                              onChange={(e) => setEdit({ ...edit, clinicId: e.target.value })}
                              className="h-10 w-full rounded-lg border bg-background px-2 text-xs"
                            >
                              <option value="">— بدون درمانگاه —</option>
                              {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                          </div>
                          <div className="space-y-1 sm:col-span-2">
                            <Label className="text-[11px]">معرفی کوتاه</Label>
                            <Input value={edit.bio} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} className="h-10 rounded-lg" />
                          </div>
                          {/* مورد ۴: عکس پروفایل در ویرایش پزشک */}
                          <div className="rounded-xl border bg-background p-3 sm:col-span-2">
                            <DoctorPhotoPicker
                              value={edit.photo}
                              currentHasPhoto={d.hasPhoto}
                              doctorId={d.id}
                              onChange={(dataUrl) => setEdit({ ...edit, photo: dataUrl, photoTouched: true })}
                              onRemove={() => setEdit({ ...edit, photo: "", photoTouched: true })}
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={saveEdit} disabled={saving || edit.name.trim().length < 3 || !edit.specialty.trim()} className="rounded-lg">
                            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            ذخیره تغییرات
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEdit(null)} className="rounded-lg">انصراف</Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                  {pwEdit?.id === d.id && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <div className="mt-3 flex gap-2 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-3">
                        <Input
                          type="password"
                          value={pwEdit.value}
                          onChange={(e) => setPwEdit({ id: d.id, value: e.target.value })}
                          placeholder="رمز عبور جدید (حداقل ۶ کاراکتر)"
                          className="h-10 rounded-lg"
                          style={{ direction: "ltr" }}
                        />
                        <Button size="sm" onClick={() => changePw(d.id)} className="shrink-0 rounded-lg">ثبت</Button>
                      </div>
                      <div className="mt-2 flex items-center gap-2 px-1">
                        <Label className="text-[11px]">درمانگاه:</Label>
                        <select
                          value={d.clinicId ?? ""}
                          onChange={(e) => changeClinic(d.id, e.target.value)}
                          className="h-9 rounded-lg border bg-background px-2 text-xs"
                        >
                          <option value="">— بدون درمانگاه —</option>
                          {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        )}
      </div>
      {/* دیالوگ تنظیم اعلان بله/تلگرام پزشک — مورد ۱ کاربر */}
      {botsEdit && <DoctorBotsDialog doctor={botsEdit} onClose={() => setBotsEdit(null)} />}
    </div>
  );
}

/* ============================================================
   Shifts tab — Jalali date + time range
============================================================ */

function ShiftsTab({ onChange }: { onChange: () => void }) {
  const [shifts, setShifts] = useState<AdminShift[] | null>(null);
  const [doctors, setDoctors] = useState<AdminDoctor[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [busy, setBusy] = useState(false);

  const today = tehranDateKey();
  const [jy, jm, jd] = dateKeyToJalali(today);
  const [doctorId, setDoctorId] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [date, setDate] = useState({ jy: String(jy), jm: String(jm), jd: String(jd) });
  const [startMin, setStartMin] = useState("480");
  const [endMin, setEndMin] = useState("840");
  /* مورد ۲: فیلد «نرخ ویزیت این شیفت» حذف شد — نرخ از خود پزشک خوانده می‌شود */

  const load = useCallback(() => {
    publicFetch<{ shifts: AdminShift[] }>("/api/admin/shifts")
      .then((r) => setShifts(r.shifts))
      .catch(() => setShifts([]));
    publicFetch<{ doctors: AdminDoctor[] }>("/api/admin/doctors")
      .then((r) => setDoctors(r.doctors))
      .catch(() => {});
    publicFetch<{ clinics: Clinic[] }>("/api/admin/clinics")
      .then((r) => setClinics(r.clinics))
      .catch(() => {});
  }, []);

  useEffect(load, [load]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const daysInMonth = useMemo(
    () => (date.jy && date.jm ? jalaliMonthLength(Number(date.jy), Number(date.jm)) : 31),
    [date.jy, date.jm]
  );
  const gregorianPreview = useMemo(() => {
    const jy = Number(date.jy), jm = Number(date.jm), jd = Number(date.jd);
    if (!jy || !jm || !jd) return null;
    try {
      const key = jalaliToDateKey(jy, jm, jd);
      return jalaliLabel(key);
    } catch {
      return null;
    }
  }, [date]);

  const add = async () => {
    if (!doctorId || busy) return;
    setBusy(true);
    try {
      const dateKeyStr = jalaliToDateKey(Number(date.jy), Number(date.jm), Number(date.jd));
      await postJSON("/api/admin/shifts", {
        doctorId,
        clinicId: clinicId || selectedDoctor?.clinicId || "",
        date: dateKeyStr,
        startMin: Number(startMin),
        endMin: Number(endMin),
      });
      toast.success("شیفت ثبت شد و در زمان خودش فعال می‌شود");
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("این شیفت حذف شود؟")) return;
    try {
      await publicFetch(`/api/admin/shifts/${id}`, { method: "DELETE" });
      toast.success("شیفت حذف شد");
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const jdNum = Number(date.jd);

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
      {/* add form */}
      <div className="h-fit rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <CalendarPlus className="h-5 w-5" />
          </span>
          تعریف شیفت پزشک
        </h3>
        <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
          در دفعات بعد فقط تاریخ و ساعت بده؛ در همان بازه شیفت به‌صورت خودکار در سایت فعال می‌شود.
        </p>
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label>پزشک *</Label>
            <select
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                const d = doctors.find((x) => x.id === e.target.value);
                if (d?.clinicId) setClinicId(d.clinicId);
              }}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
            >
              <option value="">— انتخاب پزشک —</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.specialty})</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>درمانگاه شیفت</Label>
            <select value={clinicId} onChange={(e) => setClinicId(e.target.value)} className="h-11 w-full rounded-xl border bg-background px-3 text-sm">
              <option value="">— پیش‌فرض درمانگاه پزشک —</option>
              {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>تاریخ شیفت (شمسی) *</Label>
            <div className="grid grid-cols-3 gap-2">
              <select value={date.jd} onChange={(e) => setDate({ ...date, jd: e.target.value })} className="h-11 w-full rounded-xl border bg-background px-2 text-sm">
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={String(d)}>{toFaDigits(d)}</option>
                ))}
              </select>
              <select value={date.jm} onChange={(e) => setDate({ ...date, jm: e.target.value })} className="h-11 w-full rounded-xl border bg-background px-2 text-sm">
                {JALALI_MONTHS.map((m, i) => (
                  <option key={m} value={String(i + 1)}>{m}</option>
                ))}
              </select>
              <select value={date.jy} onChange={(e) => setDate({ ...date, jy: e.target.value })} className="h-11 w-full rounded-xl border bg-background px-2 text-sm">
                {Array.from({ length: 6 }, (_, i) => jy - 1 + i).map((y) => (
                  <option key={y} value={String(y)}>{toFaDigits(y)}</option>
                ))}
              </select>
            </div>
            {gregorianPreview && (
              <p className="text-[11px] font-semibold text-primary">📅 {gregorianPreview}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>از ساعت</Label>
              <select value={startMin} onChange={(e) => setStartMin(e.target.value)} className="h-11 w-full rounded-xl border bg-background px-2 text-sm">
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={String(t)}>{fmtMin(t)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>تا ساعت</Label>
              <select value={endMin} onChange={(e) => setEndMin(e.target.value)} className="h-11 w-full rounded-xl border bg-background px-2 text-sm">
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={String(t)}>{fmtMin(t)}</option>
                ))}
              </select>
            </div>
          </div>

          <Button onClick={add} disabled={busy || !doctorId || Number(endMin) <= Number(startMin)} className="btn-med h-11 w-full rounded-xl">
            {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Plus className="h-4.5 w-4.5" />}
            ثبت شیفت
          </Button>
        </div>
      </div>

      {/* list */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-4 font-black">شیفت‌های پیش‌رو</h3>
        {shifts === null ? (
          <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        ) : shifts.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">هنوز شیفتِ‌ای ثبت نشده است.</p>
        ) : (
          <div className="max-h-[28rem] space-y-2.5 overflow-y-auto pl-1">
            {shifts.map((s) => (
              <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-2xl border p-4">
                <span className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                  s.active ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30" : "bg-primary/10 text-primary"
                )}>
                  <Clock3 className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{s.doctorName} <span className="text-[10px] text-muted-foreground">• {s.specialty}</span></p>
                  <p className="text-[11px] text-muted-foreground">
                    📅 {jalaliLabel(s.date)}
                    {" • "}
                    ⏰ {fmtMin(s.startMin)} تا {fmtMin(s.endMin)}
                    {" • "}
                    🏥 {s.clinicName}
                    {" • "}
                    <span className="font-black text-emerald-600 dark:text-emerald-400">
                      نرخ: {toFaDigits((s.visitRate || 0).toLocaleString("en-US"))} تومان
                    </span>
                  </p>
                </div>
                {s.active && (
                  <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-black text-white">در حال شیفت</span>
                )}
                <Button size="sm" variant="ghost" onClick={() => remove(s.id)} className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-600" aria-label="حذف شیفت">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   Settings tab
============================================================ */

/* ============================================================
   حالت تعمیر سایت — کلید استقرار نگهداری
   فعال: کل سایت برای بازدیدکننده بسته می‌شود و صفحهٔ گرافیکی
   «سایت در حال تعمیر است» نمایش داده می‌شود؛ هیچ‌کس وارد سایت نمی‌شود.
   تنها پنل مدیریت (لینک مخفی) باز می‌ماند تا بتوان تعمیر را خاموش کرد.
   غیرفعال: تمام سایت و خدمات عادی بلافاصله برمی‌گردند.
============================================================ */

function MaintenanceCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    publicFetch<{ enabled: boolean }>("/api/admin/maintenance")
      .then((r) => setEnabled(r.enabled))
      .catch(() => setEnabled(false));
  }, []);

  useEffect(load, [load]);

  const toggle = async (val: boolean) => {
    if (busy) return;
    if (val && !confirm("سایت برای همه بازدیدکنندگان بسته شود؟ (پنل مدیریت باز می‌ماند)")) return;
    setBusy(true);
    try {
      const r = await postJSON<{ message: string }>("/api/admin/maintenance", { enabled: val });
      toast.success(r.message);
      setEnabled(val);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در تغییر حالت تعمیر");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${enabled ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-primary/10 text-primary"}`}>
            <Wrench className="h-5.5 w-5.5" />
          </span>
          <div>
            <h3 className="font-black">حالت تعمیر سایت</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {enabled === null
                ? "در حال خواندن وضعیت…"
                : enabled
                  ? "سایت در حالت تعمیر است — بازدیدکنندگان صفحهٔ تعمیر می‌بینند و وارد نمی‌شوند"
                  : "سایت عادی فعال است — همهٔ خدمات در دسترس‌اند"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {enabled && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-500/10 px-3 py-1 text-[10px] font-black text-amber-700 dark:border-amber-500/40 dark:text-amber-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
              </span>
              تعمیر فعال
            </span>
          )}
          <Switch
            checked={enabled === true}
            disabled={busy || enabled === null}
            onCheckedChange={toggle}
            aria-label="کلید حالت تعمیر"
          />
        </div>
      </div>
      <p className="mt-4 rounded-xl border border-dashed border-border bg-secondary/40 px-3.5 py-2.5 text-[11px] leading-6 text-muted-foreground">
        با فعال‌کردن این کلید، هر کسی سایت را باز کند فقط صفحهٔ گرافیکی «سایت در حال تعمیر است — لطفاً در زمانی دیگر امتحان کنید» را می‌بیند
        و به هیچ بخشی از سایت راه ندارد؛ پزشکان و حسابدار هم وارد نمی‌شوند.
        فقط همین پنل مدیریت از لینک مخفی باز می‌ماند تا بتوانید پس از پایان کار، تعمیر را خاموش کنید و سایت دوباره کامل لود شود.
        وضعیت تعمیر در دیتابیس ذخیره می‌شود و با ری‌استارت سرور هم حفظ می‌شود.
      </p>
    </div>
  );
}

/* ============================================================
   تب تبلیغات — مورد ۲ کاربر
   ادمین پوستر + متن تبلیغ را آپلود می‌کند؛ در صفحهٔ اصلی سایت یک
   کادر زیبا با ضربدر بستن نمایش داده می‌شود. «سقف نمایش» یعنی
   هر تبلیغ چند بار برای هر کاربر/دستگاه نشان داده شود (۰ = همیشه)؛
   بعد از رسیدن به سقف، دیگر به همان کاربر نمایش داده نمی‌شود.
============================================================ */

interface AdRow {
  id: string;
  title: string;
  text: string;
  fileName: string;
  mimeType: string;
  size: number;
  maxImpressions: number;
  active: boolean;
  createdAt: string;
}

function AdsTab() {
  const [ads, setAds] = useState<AdRow[] | null>(null);
  const [form, setForm] = useState({ title: "", text: "", maxImpressions: "3" });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [cacheBust, setCacheBust] = useState(Date.now());

  const load = useCallback(() => {
    publicFetch<{ ads: AdRow[] }>("/api/admin/ads")
      .then((r) => setAds(r.ads))
      .catch(() => setAds([]));
  }, []);

  useEffect(load, [load]);

  const pickFile = (f: File | null) => {
    setFile(f);
    if (!f) {
      setPreview("");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(f);
  };

  const upload = async () => {
    if (busy) return;
    if (form.title.trim().length < 2) {
      toast.error("عنوان تبلیغ را وارد کنید");
      return;
    }
    if (!file) {
      toast.error("پوستر تبلیغ را انتخاب کنید");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("title", form.title.trim());
      fd.set("text", form.text.trim());
      fd.set("maxImpressions", String(Math.max(0, Math.min(99, Number.parseInt(form.maxImpressions, 10) || 0))));
      if (file) fd.set("file", file);
      await postForm("/api/admin/ads", fd);
      toast.success("تبلیغ ثبت شد و در صفحهٔ اصلی نمایش داده می‌شود");
      setForm({ title: "", text: "", maxImpressions: "3" });
      setFile(null);
      setPreview("");
      setCacheBust(Date.now());
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ثبت تبلیغ");
    } finally {
      setBusy(false);
    }
  };

  const patchAd = async (id: string, patch: Partial<Pick<AdRow, "active" | "maxImpressions" | "title" | "text">>) => {
    try {
      await patchJSON("/api/admin/ads", { id, ...patch });
      toast.success("تبلیغ به‌روزرسانی شد");
      setCacheBust(Date.now());
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ویرایش تبلیغ");
    }
  };

  const removeAd = async (ad: AdRow) => {
    if (!confirm(`تبلیغ «${ad.title}» حذف شود؟`)) return;
    try {
      await publicFetch("/api/admin/ads", { method: "DELETE", body: JSON.stringify({ id: ad.id }) });
      toast.success("تبلیغ حذف شد");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در حذف تبلیغ");
    }
  };

  return (
    <div className="space-y-5">
      {/* فرم آپلود تبلیغ جدید */}
      <div className="rounded-3xl border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-300">
            <Megaphone className="h-5.5 w-5.5" />
          </span>
          <div>
            <h3 className="font-black">تبلیغ جدید</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              پوستر + متن را ثبت کنید؛ در صفحهٔ اصلی سایت با کادر زیبا و ضربدر بستن نمایش داده می‌شود
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-[11px]">عنوان تبلیغ</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثلاً افتتاح بخش سرم تراپی" className="h-10 rounded-lg" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">سقف نمایش برای هر کاربر (۰ = همیشه)</Label>
            <Input
              type="number"
              min={0}
              max={99}
              value={form.maxImpressions}
              onChange={(e) => setForm({ ...form, maxImpressions: e.target.value })}
              className="h-10 rounded-lg"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-[11px]">متن تبلیغ (کنار پوستر نمایش داده می‌شود)</Label>
            <Textarea value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="متن کوتاه و جذاب تبلیغ…" className="min-h-[70px] rounded-lg" />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-[11px]">پوستر تبلیغ (JPG/PNG/WebP — حداکثر ۶MB)</Label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              className="w-full rounded-lg border bg-background px-3 py-2 text-xs file:me-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-black file:text-white"
            />
            {preview && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={preview} alt="پیش‌نمایش پوستر" className="mt-2 max-h-40 rounded-xl border object-contain" />
            )}
          </div>
        </div>

        <Button onClick={upload} disabled={busy} className="btn-med mt-4 h-11 w-full rounded-xl text-sm font-black sm:w-auto sm:px-8">
          {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <ImagePlus className="h-4.5 w-4.5" />}
          ثبت و نمایش تبلیغ
        </Button>
      </div>

      {/* فهرست تبلیغ‌ها */}
      <div className="rounded-3xl border bg-card p-5 sm:p-6">
        <h3 className="mb-4 font-black">تبلیغ‌های ثبت‌شده</h3>
        {ads === null ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : ads.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">هنوز تبلیغی ثبت نشده است.</p>
        ) : (
          <div className="space-y-3">
            {ads.map((ad) => (
              <motion.div key={ad.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("rounded-2xl border p-4", ad.active ? "border-amber-400/40" : "opacity-70")}>
                <div className="flex flex-wrap items-center gap-3">
                  <img src={`/api/ads/image?v=${cacheBust}`} alt={ad.title} className="h-16 w-24 shrink-0 rounded-xl border object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      {ad.title}
                      {ad.active ? (
                        <span className="rounded-full border border-emerald-300/60 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-black text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300">فعال</span>
                      ) : (
                        <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[9px] font-black text-muted-foreground">خاموش</span>
                      )}
                    </p>
                    <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">{ad.text || "بدون متن"}</p>
                    <p className="mt-1 text-[10.5px] text-muted-foreground">
                      سقف نمایش هر کاربر: {ad.maxImpressions === 0 ? "همیشه" : `${toFaDigits(ad.maxImpressions)} بار`} • حجم: {toFaDigits(Math.round(ad.size / 1024))} کیلوبایت
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={ad.active}
                      onCheckedChange={(v) => patchAd(ad.id, { active: v })}
                      aria-label={`فعال/خاموش تبلیغ ${ad.title}`}
                    />
                    <Button size="sm" variant="ghost" onClick={() => removeAd(ad)} className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-600" aria-label={`حذف ${ad.title}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {/* ویرایش سریع سقف نمایش */}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                  <Label className="text-[10.5px] text-muted-foreground">سقف نمایش برای هر کاربر:</Label>
                  <Input
                    type="number"
                    min={0}
                    max={99}
                    defaultValue={ad.maxImpressions}
                    onBlur={(e) => {
                      const v = Math.max(0, Math.min(99, Number.parseInt(e.target.value, 10) || 0));
                      if (v !== ad.maxImpressions) patchAd(ad.id, { maxImpressions: v });
                    }}
                    className="h-8 w-24 rounded-lg text-xs"
                  />
                  <span className="text-[10px] text-muted-foreground">(۰ = همیشه نمایش داده شود)</span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   اعلان شخصی پیام‌رسان هر پزشک — مورد ۱ کاربر
   ادمین برای هر پزشک (حضوری یا آنلاین) ربات بله/تلگرامِ خودش را
   تنظیم و فعال می‌کند؛ از این لحظه «هر ویزیتی که برای همان پزشک
   ثبت شود» پیام جداگانه در ربات خودش می‌رسد. خودِ پزشک هم می‌تواند
   از پنل خودش این تنظیمات را انجام دهد.
============================================================ */

function DoctorBotsDialog({
  doctor,
  onClose,
}: {
  doctor: AdminDoctor;
  onClose: () => void;
}) {
  const [enabled, setEnabled] = useState(Boolean(doctor.notifyBotsEnabled));
  const [baleToken, setBaleToken] = useState(doctor.notifyBaleToken ?? "");
  const [baleChat, setBaleChat] = useState(doctor.notifyBaleChat ?? "");
  const [tgToken, setTgToken] = useState(doctor.notifyTelegramToken ?? "");
  const [tgChat, setTgChat] = useState(doctor.notifyTelegramChat ?? "");
  const [email, setEmail] = useState(doctor.notifyEmail ?? "");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRes, setTestRes] = useState<BotsTestResult | null>(null);

  const buildPatch = () => ({
    notifyBotsEnabled: enabled,
    notifyBaleToken: baleToken,
    notifyBaleChat: baleChat,
    notifyTelegramToken: tgToken,
    notifyTelegramChat: tgChat,
    notifyEmail: email.trim(),
  });

  const save = async (alsoTest: boolean) => {
    if (alsoTest) {
      setTesting(true);
    } else {
      setBusy(true);
    }
    setTestRes(null);
    try {
      if (!alsoTest) {
        await patchJSON(`/api/admin/doctors/${doctor.id}`, buildPatch());
        toast.success(`اعلان‌های ${doctor.name} ذخیره شد`);
        onClose();
      } else {
        /* تست با مقادیر فعلی فرم — ابتدا ذخیرهٔ بی‌صدا، بعد پیام آزمایشی */
        await patchJSON(`/api/admin/doctors/${doctor.id}`, buildPatch());
        const r = await postJSON<{ test: BotsTestResult }>("/api/admin/bots-notify", {
          testDoctorId: doctor.id,
        });
        setTestRes(r.test);
        toast.info("پیام آزمایشی ارسال شد — نتیجهٔ هر کانال زیر نشان داده شده است");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در تنظیم اعلان پزشک");
    } finally {
      setBusy(false);
      setTesting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg rounded-3xl p-0" dir="rtl">
        <div className="max-h-[85vh] space-y-4 overflow-y-auto p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-300">
                <BellRing className="h-5.5 w-5.5" />
              </span>
              <div>
                <DialogTitle className="text-sm font-black">اعلان بله، تلگرام و ایمیل — {doctor.name}</DialogTitle>
                <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                  هر ویزیتِ ثبت‌شده برای این پزشک، پیام در ربات خودش + ایمیل به آدرسش می‌رود
                </p>
              </div>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="فعال بودن اعلان این پزشک" />
          </div>

          {/* بله */}
          <div className="rounded-2xl border p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <Send className="h-4 w-4" />
              </span>
              <p className="text-xs font-black">بله (Bale)</p>
            </div>
            <div className="space-y-2.5">
              <div className="space-y-1">
                <Label className="text-[11px]">توکن ربات بله پزشک</Label>
                <Input value={baleToken} onChange={(e) => setBaleToken(e.target.value)} placeholder="123456:AA..." className="h-10 rounded-lg" style={{ direction: "ltr" }} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">شناسهٔ چت (Chat ID)</Label>
                <Input value={baleChat} onChange={(e) => setBaleChat(e.target.value)} placeholder="مثلاً 123456789 یا @channel" className="h-10 rounded-lg" style={{ direction: "ltr" }} />
              </div>
            </div>
          </div>

          {/* تلگرام */}
          <div className="rounded-2xl border p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                <Send className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-black">تلگرام (Telegram)</p>
                <p className="text-[10px] text-muted-foreground">از سرور ایران فیلتر است؛ توصیه: کانال اصلی بله باشد</p>
              </div>
            </div>
            <div className="space-y-2.5">
              <div className="space-y-1">
                <Label className="text-[11px]">توکن ربات تلگرام پزشک</Label>
                <Input value={tgToken} onChange={(e) => setTgToken(e.target.value)} placeholder="123456:AA..." className="h-10 rounded-lg" style={{ direction: "ltr" }} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">شناسهٔ چت (Chat ID)</Label>
                <Input value={tgChat} onChange={(e) => setTgChat(e.target.value)} placeholder="مثلاً 123456789 یا @channel" className="h-10 rounded-lg" style={{ direction: "ltr" }} />
              </div>
            </div>
          </div>

          {/* ایمیل — مورد ۲ کاربر */}
          <div className="rounded-2xl border p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
                <Mail className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-black">ایمیل پزشک</p>
                <p className="text-[10px] text-muted-foreground">هر درخواستِ ثبت‌شده با ایمیل فارسی هم اطلاع داده می‌شود</p>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">آدرس ایمیل پزشک</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="doctor@example.com" className="h-10 rounded-lg" style={{ direction: "ltr" }} />
              <p className="text-[10px] text-muted-foreground">ارسال ایمیل به تنظیم بودن SMTP در تب تنظیمات وابسته است؛ اگر هنوز SMTP را تنظیم نکرده‌اید اول آن را کامل کنید.</p>
            </div>
          </div>

          {testRes && (
            <div className="flex flex-wrap gap-2">
              <BotsChannelResultBadge label="بله" res={testRes.bale} />
              <BotsChannelResultBadge label="تلگرام" res={testRes.telegram} />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => save(false)} disabled={busy} className="btn-med h-10 flex-1 rounded-xl text-xs font-black">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              ذخیره
            </Button>
            <Button onClick={() => save(true)} disabled={testing} variant="outline" className="h-10 flex-1 rounded-xl text-xs font-black">
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              ذخیره و ارسال پیام آزمایشی
            </Button>
          </div>
          <p className="rounded-xl border border-dashed border-border bg-secondary/40 px-3.5 py-2.5 text-[10.5px] leading-6 text-muted-foreground">
            راه‌اندازی: در بله، ربات BotFather را باز کنید و با /newbot برای پزشک یک ربات بسازید و توکن را بگیرید؛
            بعد به ربات یک پیام بدهید و آدرس <span dir="ltr">tapi.bale.ai/bot&lt;TOKEN&gt;/getUpdates</span> را در مرورگر باز کنید تا Chat ID را ببینید.
            جزئیات کامل در راهنمای PDF «راه‌اندازی نوتیف بله و تلگرام» آمده است.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================
   پل اعلان بله و تلگرام — هر رویداد ثبت‌شدهٔ سایت (ویزیت، سفارش
   دارو، ثبت‌نام، روانکاوی، پرستاری، همکاری، پرداخت) یک پیام متنی
   برای مدیر می‌فرستد. توکن ربات و شناسهٔ چت همین‌جا تنظیم می‌شود.
   بله مستقیم از سرور ایران کار می‌کند؛ تلگرام به آدرس پایهٔ API
   قابل تغییر است (مثلاً یک Worker روی Cloudflare).
============================================================ */

interface BotsNotifyConfigView {
  enabled: boolean;
  baleTokenMasked: string;
  baleChat: string;
  baleApiBase: string;
  tgTokenMasked: string;
  tgChat: string;
  tgApiBase: string;
  events: Record<string, boolean>;
  defaults: { baleApiBase: string; tgApiBase: string };
  labels: Record<string, string>;
}

interface BotsChannelResult {
  attempted: boolean;
  ok: boolean;
  error?: string;
  hint?: string;
}

interface BotsTestResult {
  bale: BotsChannelResult;
  telegram: BotsChannelResult;
}

const BOT_EVENT_ORDER = ["visit", "medOrder", "register", "counseling", "nursing", "partner", "payment"] as const;

function BotsChannelResultBadge({ label, res }: { label: string; res: BotsChannelResult }) {
  if (!res.attempted) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
        {label}: تنظیم نشده
      </span>
    );
  }
  if (res.ok) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-black text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300">
        <Check className="h-3 w-3" /> {label}: رسید ✅
      </span>
    );
  }
  return (
    <span
      title={res.hint ?? undefined}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-red-300/60 bg-red-500/10 px-2.5 py-1 text-[10px] font-black text-red-700 dark:border-red-500/40 dark:text-red-300"
    >
      <XCircle className="h-3 w-3" /> {label}: {res.error ?? "ناموفق"}
      {res.hint ? <span className="hidden text-[9px] font-bold opacity-80 sm:inline">— {res.hint}</span> : null}
    </span>
  );
}

function BotsNotifyCard() {
  const [cfg, setCfg] = useState<BotsNotifyConfigView | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [baleToken, setBaleToken] = useState("");
  const [baleChat, setBaleChat] = useState("");
  const [baleApiBase, setBaleApiBase] = useState("");
  const [tgToken, setTgToken] = useState("");
  const [tgChat, setTgChat] = useState("");
  const [tgApiBase, setTgApiBase] = useState("");
  const [events, setEvents] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRes, setTestRes] = useState<BotsTestResult | null>(null);

  const load = useCallback(() => {
    publicFetch<BotsNotifyConfigView>("/api/admin/bots-notify")
      .then((r) => {
        setCfg(r);
        setEnabled(r.enabled);
        setBaleChat(r.baleChat);
        setBaleApiBase(r.baleApiBase);
        setTgChat(r.tgChat);
        setTgApiBase(r.tgApiBase);
        setEvents(r.events);
      })
      .catch(() => setCfg(null));
  }, []);

  useEffect(load, [load]);

  const buildPayload = (withTest: boolean) => ({
    enabled,
    baleToken: baleToken.trim() || undefined,
    baleChat,
    baleApiBase: baleApiBase.trim() || cfg?.defaults.baleApiBase,
    tgToken: tgToken.trim() || undefined,
    tgChat,
    tgApiBase: tgApiBase.trim() || cfg?.defaults.tgApiBase,
    events,
    test: withTest || undefined,
  });

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await postJSON<{ message: string }>("/api/admin/bots-notify", buildPayload(false));
      toast.success(r.message);
      setBaleToken("");
      setTgToken("");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ذخیرهٔ تنظیمات");
    } finally {
      setBusy(false);
    }
  };

  const saveAndTest = async () => {
    if (testing) return;
    setTesting(true);
    setTestRes(null);
    try {
      const r = await postJSON<{ message: string; test: BotsTestResult }>("/api/admin/bots-notify", buildPayload(true));
      setTestRes(r.test);
      setBaleToken("");
      setTgToken("");
      load();
      toast.info("پیام آزمایشی ارسال شد — نتیجهٔ هر کانال زیر نشان داده شده است");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ارسال پیام آزمایشی");
    } finally {
      setTesting(false);
    }
  };

  const tokenPlaceholder = (masked: string) => (masked ? `توکن فعلی: ${masked}` : "توکن ربات را وارد کنید");

  return (
    <div className="rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <BellRing className="h-5.5 w-5.5" />
          </span>
          <div>
            <h3 className="font-black">اعلان‌های بله و تلگرام</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              هر ویزیت، سفارش دارو، ثبت‌نام و درخواست، لحظه‌ای برای شما پیام می‌شود
            </p>
          </div>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={(v) => setEnabled(v)}
          aria-label="کلید فعال بودن پل اعلان"
        />
      </div>

      {/* دو کانال: بله و تلگرام */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {/* بله */}
        <div className="rounded-2xl border p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Send className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-black">بله (Bale)</p>
              <p className="text-[10px] text-muted-foreground">از سرور ایران مستقیم و بدون فیلتر کار می‌کند</p>
            </div>
          </div>
          <div className="space-y-2.5">
            <div>
              <Label className="text-[11px]">توکن ربات بله</Label>
              <Input
                value={baleToken}
                onChange={(e) => setBaleToken(e.target.value)}
                placeholder={cfg ? tokenPlaceholder(cfg.baleTokenMasked) : "در حال خواندن…"}
                className="mt-1 text-left text-[11px]"
                style={{ direction: "ltr" }}
                autoComplete="off"
              />
            </div>
            <div>
              <Label className="text-[11px]">شناسه چت (Chat ID)</Label>
              <Input
                value={baleChat}
                onChange={(e) => setBaleChat(e.target.value)}
                placeholder="مثلاً 123456789 یا -1001234567890 برای گروه"
                className="mt-1 text-left text-[11px]"
                style={{ direction: "ltr" }}
                autoComplete="off"
              />
            </div>
            <div>
              <Label className="text-[11px]">آدرس پایه API (پیش‌فرض بماند)</Label>
              <Input
                value={baleApiBase}
                onChange={(e) => setBaleApiBase(e.target.value)}
                placeholder={cfg?.defaults.baleApiBase ?? "https://tapi.bale.ai"}
                className="mt-1 text-left text-[11px]"
                style={{ direction: "ltr" }}
                autoComplete="off"
              />
            </div>
          </div>
        </div>

        {/* تلگرام */}
        <div className="rounded-2xl border p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Send className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-black">تلگرام (Telegram)</p>
              <p className="text-[10px] text-muted-foreground">
                API تلگرام از ایران فیلتر است؛ آدرس پایه را روی یک رلهٔ خارجی تنظیم کنید
              </p>
            </div>
          </div>
          <div className="space-y-2.5">
            <div>
              <Label className="text-[11px]">توکن ربات تلگرام</Label>
              <Input
                value={tgToken}
                onChange={(e) => setTgToken(e.target.value)}
                placeholder={cfg ? tokenPlaceholder(cfg.tgTokenMasked) : "در حال خواندن…"}
                className="mt-1 text-left text-[11px]"
                style={{ direction: "ltr" }}
                autoComplete="off"
              />
            </div>
            <div>
              <Label className="text-[11px]">شناسه چت (Chat ID)</Label>
              <Input
                value={tgChat}
                onChange={(e) => setTgChat(e.target.value)}
                placeholder="مثلاً 123456789 یا -1001234567890 برای گروه"
                className="mt-1 text-left text-[11px]"
                style={{ direction: "ltr" }}
                autoComplete="off"
              />
            </div>
            <div>
              <Label className="text-[11px]">آدرس پایه API (رلهٔ خارجی یا پیش‌فرض)</Label>
              <Input
                value={tgApiBase}
                onChange={(e) => setTgApiBase(e.target.value)}
                placeholder={cfg?.defaults.tgApiBase ?? "https://api.telegram.org"}
                className="mt-1 text-left text-[11px]"
                style={{ direction: "ltr" }}
                autoComplete="off"
              />
            </div>
          </div>
        </div>
      </div>

      {/* رویدادهایی که پیام می‌سازند */}
      <div className="mt-5 rounded-2xl border border-dashed border-border bg-secondary/30 p-4">
        <p className="mb-3 text-[11px] font-black text-muted-foreground">کدام رویدادها پیام بدهند؟</p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {BOT_EVENT_ORDER.map((k) => (
            <label key={k} className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2">
              <span className="text-[11px] font-bold">{cfg?.labels?.[k] ?? k}</span>
              <Switch
                checked={events[k] !== false}
                onCheckedChange={(v) => setEvents((prev) => ({ ...prev, [k]: v }))}
                aria-label={`کلید رویداد ${k}`}
              />
            </label>
          ))}
        </div>
      </div>

      {/* دکمه‌ها + نتیجهٔ آزمایش */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={busy || testing} className="rounded-xl">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          ذخیره تنظیمات
        </Button>
        <Button onClick={saveAndTest} disabled={busy || testing} variant="outline" className="rounded-xl">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
          ذخیره + پیام آزمایشی
        </Button>
        {testRes && (
          <div className="flex flex-wrap items-center gap-2">
            <BotsChannelResultBadge label="بله" res={testRes.bale} />
            <BotsChannelResultBadge label="تلگرام" res={testRes.telegram} />
          </div>
        )}
      </div>

      {/* راهنمای کوتاه */}
      <p className="mt-4 rounded-xl border border-dashed border-border bg-secondary/40 px-3.5 py-2.5 text-[11px] leading-6 text-muted-foreground">
        راه‌اندازی: در بله، رباتِ BotFather را باز کنید و با دستور /newbot یک ربات بسازید و توکن را کپی کنید؛ به ربات یک پیام بدهید و آدرس
        <span style={{ direction: "ltr" }} className="mx-1 font-bold">tapi.bale.ai/bot[TOKEN]/getUpdates</span>
        را در مرورگر باز کنید تا Chat ID خود را ببینید. برای تلگرام هم همین روند در BotFatherِ تلگرام است؛ فقط چون API تلگرام از سرور ایران فیلتر است،
        «آدرس پایه API» را روی یک رلهٔ سبک (مثلاً Worker رایگان Cloudflare) تنظیم کنید — آموزش کامل در PDF راهنما آمده است.
        پیام آزمایشی بزنید تا از رسیدن پیام مطمئن شوید.
      </p>
    </div>
  );
}

/* ============================================================
   کارت اعلان ایمیلی — مورد ۲ کاربر
   تنظیم SMTP + گیرنده‌های مدیر + انتخاب رویدادها + تست ارسال.
   با ثبت هر درخواست در سایت، علاوه بر بله/تلگرام، یک ایمیل فارسی
   زیبا برای مدیر و پزشک/مشاورِ مربوط فرستاده می‌شود.
============================================================ */

interface EmailNotifyConfigView {
  enabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassMasked: string;
  from: string;
  fromName: string;
  adminTo: string;
  events: Record<string, boolean>;
  smtpReady: boolean;
  source: string;
  labels: Record<string, string>;
}

interface EmailTestResult {
  attempted: boolean;
  ok: boolean;
  error?: string;
  hint?: string;
  messageId?: string;
}

function EmailResultBadge({ label, res }: { label: string; res: EmailTestResult }) {
  if (!res.attempted) {
    return (
      <span
        title={res.hint ?? undefined}
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[10px] font-bold text-muted-foreground"
      >
        {label}: {res.error ?? "انجام نشد"}
      </span>
    );
  }
  if (res.ok) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-black text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300">
        <Check className="h-3 w-3" /> {label}: رسید ✅
      </span>
    );
  }
  return (
    <span
      title={res.hint ?? undefined}
      className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-red-300/60 bg-red-500/10 px-2.5 py-1 text-[10px] font-black text-red-700 dark:border-red-500/40 dark:text-red-300"
    >
      <XCircle className="h-3 w-3" /> {label}: {res.error ?? "ناموفق"}
      {res.hint ? <span className="text-[9px] font-bold opacity-80">— {res.hint}</span> : null}
    </span>
  );
}

const EMAIL_PRESETS: { label: string; host: string; port: number; secure: boolean }[] = [
  { label: "Gmail", host: "smtp.gmail.com", port: 465, secure: true },
  { label: "Yahoo", host: "smtp.mail.yahoo.com", port: 465, secure: true },
  { label: "Outlook / Hotmail", host: "smtp-mail.outlook.com", port: 587, secure: false },
];

/* ============================================================
   کارت «هوش مصنوعی — تحلیل آزمایش‌ها»:
   تحلیل آزمایش همیشه کار می‌کند — موتور محلی رایگان روی خود سرور
   (بدون کلید). اگر سرویس ابری هم بخواهید، کلید رایگان
   OpenRouter/Gemini/Groq یا کلید z.ai را همین‌جا ثبت کنید؛
   سرویس‌های ثبت‌شده به‌ترتیب امتحان می‌شوند و هرکدام جواب داد،
   تحلیل هوشمند ابری انجام می‌شود.
============================================================ */
function AiDirectCard() {
  const [cfg, setCfg] = useState<{
    providers?: { id: string; configured: boolean; maskedKey: string; free: boolean; label: string }[];
    configured: boolean;
    maskedKey: string;
    apiBase: string;
    visionModel: string;
    chatModel: string;
    defaults: { apiBase: string; visionModel: string; chatModel: string };
  } | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [apiBase, setApiBase] = useState("");
  const [visionModel, setVisionModel] = useState("");
  const [chatModel, setChatModel] = useState("");
  const [openrouterKey, setOpenrouterKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRes, setTestRes] = useState<{ ok: boolean; provider?: string; message: string; hint?: string; details?: { provider: string; ok: boolean; message: string }[] } | null>(null);

  const load = useCallback(() => {
    publicFetch<NonNullable<typeof cfg>>("/api/admin/ai-config")
      .then((r) => {
        setCfg(r);
        setApiBase(r.apiBase);
        setVisionModel(r.visionModel);
        setChatModel(r.chatModel);
      })
      .catch(() => setCfg(null));
  }, []);

  useEffect(load, [load]);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await publicFetch("/api/admin/ai-config", {
        method: "PUT",
        body: JSON.stringify({
          /* هر کلید فقط اگر کاربر چیزی نوشته باشد عوض می‌شود؛ خالی یعنی بدون تغییر */
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          apiBase,
          visionModel,
          chatModel,
          ...(openrouterKey.trim() ? { openrouterKey: openrouterKey.trim() } : {}),
          ...(geminiKey.trim() ? { geminiKey: geminiKey.trim() } : {}),
          ...(groqKey.trim() ? { groqKey: groqKey.trim() } : {}),
        }),
      });
      toast.success("پیکربندی هوش مصنوعی ذخیره شد");
      setApiKey("");
      setOpenrouterKey("");
      setGeminiKey("");
      setGroqKey("");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ذخیره پیکربندی");
    } finally {
      setBusy(false);
    }
  };

  const runTest = async () => {
    if (testing) return;
    setTesting(true);
    setTestRes(null);
    try {
      const r = await publicFetch<{ ok: boolean; provider?: string; message: string; hint?: string; details?: { provider: string; ok: boolean; message: string }[] }>(
        "/api/admin/ai-config?test=1"
      );
      setTestRes(r);
      if (r.ok) toast.success(r.provider === "local" ? "موتور محلی رایگان آماده است" : "اتصال سرویس ابری برقرار است");
      else toast.error("سرویس ابری پاسخ نداد — تحلیل محلی همچنان کار می‌کند");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در تست اتصال");
    } finally {
      setTesting(false);
    }
  };

  const providerChip = (id: string, label: string) => {
    const p = cfg?.providers?.find((x) => x.id === id);
    return (
      <span
        key={id}
        className={cn(
          "rounded-full border px-3 py-1 text-[10px] font-black",
          p?.configured
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
            : "border-border bg-secondary/60 text-muted-foreground"
        )}
      >
        {label} {p?.configured ? "• فعال" : "• بدون کلید"}
        {p?.configured && p.maskedKey ? ` (${p.maskedKey})` : ""}
      </span>
    );
  };

  return (
    <div className="rounded-3xl border bg-card p-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-500/30">
            <Sparkles className="h-5 w-5" />
          </span>
          هوش مصنوعی — تحلیل آزمایش‌ها
        </h3>
        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-[10px] font-black text-emerald-600 dark:text-emerald-300">
          موتور محلی رایگان — همیشه فعال
        </span>
      </div>
      <p className="mb-3 text-[11px] leading-6 text-muted-foreground">
        تحلیل آزمایش بدون هیچ کلیدی هم کار می‌کند و برای «هر یک از ۸ نوع تفسیر یک موتور تخصصی جداگانه» روی خود سرور اجرا می‌شود:
        تفسیر کامل (۴۳ آزمایش + جمع‌بندی دامنه‌ای)، ادرار (الگوی عفونت + آنتی‌بیوگرام)، کم‌خونی (طبقه‌بندی MCV و شاخص منتزر)،
        اسپرم (مراجع WHO ۲۰۲۱)، غربالگری جنین (الگوهای MoM)، ماموگرافی (طبقه‌بندی BI-RADS)، تیروئید (درخت تصمیم بالینی) و
        سونوگرافی (خوانش ارگان‌محور). عکس برگه هم روی خود سرور خوانده می‌شود؛ هیچ داده‌ای به بیرون ارسال نمی‌شود.
        اگر تحلیل هوشمند ابری با مدل‌های جدیدتر هم بخواهید، یک کلید رایگان (OpenRouter، Gemini یا Groq) را ثبت کنید — سرویس ثبت‌شده به‌ترتیب امتحان می‌شود و اگر جواب نداد، خودکار به موتور تخصصی همان آزمایش برمی‌گردد.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        {providerChip("openrouter", "OpenRouter")}
        {providerChip("gemini", "Gemini")}
        {providerChip("groq", "Groq")}
        {providerChip("zai", "z.ai")}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <KeyField
          label="کلید رایگان OpenRouter (openrouter.ai)"
          value={openrouterKey}
          onChange={setOpenrouterKey}
          placeholder="sk-or-v1-…"
          hint="رایگان — در openrouter.ai حساب بسازید و کلید بسازید؛ مدل‌های :free را استفاده می‌کند"
        />
        <KeyField
          label="کلید رایگان Google Gemini (aistudio.google.com)"
          value={geminiKey}
          onChange={setGeminiKey}
          placeholder="AIza…"
          hint="رایگان — در Google AI Studio یک API key بسازید (ممکن است روی IP ایران نیاز به تغییر شبکه باشد)"
        />
        <KeyField
          label="کلید رایگان Groq (console.groq.com)"
          value={groqKey}
          onChange={setGroqKey}
          placeholder="gsk_…"
          hint="رایگان — در console.groq.com کلید بسازید؛ مدل بینایی Llama-4-Scout استفاده می‌شود"
        />
        <KeyField
          label={`کلید z.ai — پولی${cfg?.configured ? " (ثبت‌شده: " + cfg.maskedKey + ")" : ""}`}
          value={apiKey}
          onChange={setApiKey}
          setShowKey={setShowKey}
          showKey={showKey}
          placeholder="مثلاً: 1234abcd….api.z.ai"
          hint="اختیاری و پولی — اگر کلید z.ai دارید همین‌جا ثبت کنید؛ اولویت اول با آن است"
        />
      </div>

      <details className="mt-3 rounded-2xl border border-dashed border-border px-4 py-3">
        <summary className="cursor-pointer text-[11px] font-bold text-muted-foreground">تنظیمات پیشرفتهٔ z.ai (پیش‌فرض‌ها را دست نزنید)</summary>
        <div className="mt-3 grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>آدرس پایهٔ API</Label>
            <Input value={apiBase} onChange={(e) => setApiBase(e.target.value)} className="h-11 rounded-xl text-xs" style={{ direction: "ltr" }} placeholder={cfg?.defaults.apiBase} />
          </div>
          <div className="space-y-1.5">
            <Label>مدل بینایی</Label>
            <Input value={visionModel} onChange={(e) => setVisionModel(e.target.value)} className="h-11 rounded-xl text-xs" style={{ direction: "ltr" }} placeholder={cfg?.defaults.visionModel} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>مدل متنی</Label>
            <Input value={chatModel} onChange={(e) => setChatModel(e.target.value)} className="h-11 rounded-xl text-xs" style={{ direction: "ltr" }} placeholder={cfg?.defaults.chatModel} />
          </div>
        </div>
      </details>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={save} disabled={busy} className="rounded-xl">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          ذخیره پیکربندی
        </Button>
        <Button onClick={runTest} disabled={busy || testing} variant="outline" className="rounded-xl">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          تست اتصال واقعی
        </Button>
      </div>

      {testRes && (
        <div
          className={cn(
            "mt-3 rounded-2xl border px-4 py-3 text-[11px] leading-6",
            testRes.ok
              ? "border-emerald-500/40 bg-emerald-500/[0.07] text-emerald-700 dark:text-emerald-300"
              : "border-amber-500/40 bg-amber-500/[0.07] text-amber-700 dark:text-amber-300"
          )}
        >
          <b>{testRes.ok ? (testRes.provider === "local" ? "وضعیت زنجیره:" : "اتصال موفق:") : "سرویس ابری:"}</b> {testRes.message}
          {testRes.hint && <span className="mt-1 block font-bold">{testRes.hint}</span>}
          {testRes.details && testRes.details.length > 0 && (
            <span className="mt-1 block opacity-80">
              {testRes.details.map((d, i) => (
                <span key={i} className="block">
                  {d.ok ? "✔" : "✖"} {d.provider}: {d.message}
                </span>
              ))}
            </span>
          )}
        </div>
      )}

      <p className="mt-4 rounded-xl border border-dashed border-border bg-secondary/40 px-3.5 py-2.5 text-[11px] leading-6 text-muted-foreground">
        راهنمای کلید رایگان: در openrouter.ai یا console.groq.com حساب بسازید و یک کلید API بگیرید (کارت بانکی لازم نیست)؛ برای Gemini از aistudio.google.com کلید بگیرید.
        پس از ثبت کلید، «تست اتصال واقعی» را بزنید — پیام دقیقاً می‌گوید کدام سرویس فعال است. اگر هیچ کلیدی نگذارید، همه‌چیز با موتور محلی رایگان پیش می‌رود.
      </p>
    </div>
  );
}

/** فیلد کلید با دکمهٔ نمایش/پنهان */
function KeyField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  showKey,
  setShowKey,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
  showKey?: boolean;
  setShowKey?: (v: boolean) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="relative">
        <Input
          type={showKey === true ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-11 rounded-xl pe-11"
          style={{ direction: "ltr" }}
          autoComplete="off"
        />
        {setShowKey && (
          <button
            type="button"
            onClick={() => setShowKey(!showKey)}
            className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="نمایش کلید"
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {hint && <p className="text-[10px] leading-5 text-muted-foreground/80">{hint}</p>}
    </div>
  );
}

function EmailNotifyCard() {
  const [cfg, setCfg] = useState<EmailNotifyConfigView | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [fromName, setFromName] = useState("دکتر۲۴۷");
  const [from, setFrom] = useState("");
  const [adminTo, setAdminTo] = useState("");
  const [events, setEvents] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [testRes, setTestRes] = useState<EmailTestResult | null>(null);
  const [verifyRes, setVerifyRes] = useState<EmailTestResult | null>(null);

  const load = useCallback(() => {
    publicFetch<EmailNotifyConfigView>("/api/admin/email-notify")
      .then((r) => {
        setCfg(r);
        setEnabled(r.enabled);
        setSmtpHost(r.smtpHost);
        setSmtpPort(String(r.smtpPort));
        setSmtpSecure(r.smtpSecure);
        setSmtpUser(r.smtpUser);
        setFrom(r.from);
        setFromName(r.fromName || "دکتر۲۴۷");
        setAdminTo(r.adminTo);
        setEvents(r.events);
      })
      .catch(() => setCfg(null));
  }, []);

  useEffect(load, [load]);

  const buildPayload = (withTest: boolean) => ({
    enabled,
    smtpHost: smtpHost.trim(),
    smtpPort: smtpPort.trim() || "587",
    smtpSecure,
    smtpUser: smtpUser.trim(),
    smtpPass: smtpPass.trim() || undefined,
    from: from.trim(),
    fromName: fromName.trim(),
    adminTo: adminTo.trim(),
    events,
    test: withTest || undefined,
  });

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await postJSON<{ message: string }>("/api/admin/email-notify", buildPayload(false));
      toast.success(r.message);
      setSmtpPass("");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ذخیرهٔ تنظیمات ایمیل");
    } finally {
      setBusy(false);
    }
  };

  const saveAndTest = async () => {
    if (testing) return;
    setTesting(true);
    setTestRes(null);
    try {
      const r = await postJSON<{ message: string; test: EmailTestResult }>("/api/admin/email-notify", buildPayload(true));
      setTestRes(r.test);
      setSmtpPass("");
      load();
      toast.info(r.test?.ok ? "ایمیل آزمایشی ارسال شد — صندوق ایمیل مدیر را چک کنید" : "ارسال آزمایشی ناموفق بود — پیام خطا زیر نشان داده شده است");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ارسال ایمیل آزمایشی");
    } finally {
      setTesting(false);
    }
  };

  const verify = async () => {
    if (verifying) return;
    setVerifying(true);
    setVerifyRes(null);
    try {
      await postJSON("/api/admin/email-notify", buildPayload(false));
      const r = await postJSON<{ verify: EmailTestResult }>("/api/admin/email-notify", { verify: true });
      setVerifyRes(r.verify);
      toast.info(r.verify?.ok ? "اتصال SMTP سالم است ✅" : "اتصال برقرار نشد — پیام خطا زیر آمده است");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در تست اتصال");
    } finally {
      setVerifying(false);
    }
  };

  const applyPreset = (p: (typeof EMAIL_PRESETS)[number]) => {
    setSmtpHost(p.host);
    setSmtpPort(String(p.port));
    setSmtpSecure(p.secure);
  };

  return (
    <div className="rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
            <Mail className="h-5.5 w-5.5" />
          </span>
          <div>
            <h3 className="font-black">اعلان‌های ایمیلی</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              هر درخواستِ ثبت‌شده با یک ایمیل فارسی برای شما و پزشکِ مربوط ارسال می‌شود
            </p>
          </div>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={(v) => setEnabled(v)}
          aria-label="کلید فعال بودن اعلان ایمیلی"
        />
      </div>

      {cfg && cfg.source !== "none" && (
        <p className="mt-3 rounded-xl border border-emerald-300/50 bg-emerald-500/[0.06] px-3.5 py-2 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
          تنظیمات فعلی از {cfg.source === "database" ? "دیتابیس (پنل)" : cfg.source === "env" ? "فایل .env سرور" : "دیتابیس و .env"} خوانده می‌شود
          {cfg.smtpReady ? " — SMTP آمادهٔ ارسال است ✅" : " — هنوز کامل نشده است"}
        </p>
      )}

      {/* تنظیمات SMTP */}
      <div className="mt-5 rounded-2xl border p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-black">سرور ارسال ایمیل (SMTP)</p>
          <div className="flex flex-wrap gap-1.5">
            {EMAIL_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[10px] font-bold text-muted-foreground transition-colors hover:border-emerald-400/60 hover:text-emerald-600"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <Label className="text-[11px]">میزبان (Host)</Label>
            <Input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.gmail.com" className="mt-1 text-left text-[11px]" style={{ direction: "ltr" }} autoComplete="off" />
          </div>
          <div>
            <Label className="text-[11px]">پورت</Label>
            <Input value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} placeholder="465 یا 587" className="mt-1 text-left text-[11px]" style={{ direction: "ltr" }} autoComplete="off" />
          </div>
          <div>
            <Label className="text-[11px]">نام کاربری SMTP (معمولاً همان آدرس ایمیل)</Label>
            <Input value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} placeholder="user@gmail.com" className="mt-1 text-left text-[11px]" style={{ direction: "ltr" }} autoComplete="off" />
          </div>
          <div>
            <Label className="text-[11px]">{cfg?.smtpPassMasked ? `رمز فعلی: ${cfg.smtpPassMasked} — برای تغییر بنویسید` : "رمز / App Password"}</Label>
            <Input type="password" value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} placeholder="برای Gmail حتماً App Password دو مرحله‌ای" className="mt-1 text-left text-[11px]" style={{ direction: "ltr" }} autoComplete="new-password" />
          </div>
          <div>
            <Label className="text-[11px]">آدرس فرستنده (اختیاری — پیش‌فرض همان نام کاربری)</Label>
            <Input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="no-reply@dr247.ir" className="mt-1 text-left text-[11px]" style={{ direction: "ltr" }} autoComplete="off" />
          </div>
          <div>
            <Label className="text-[11px]">نام نمایشی فرستنده</Label>
            <Input value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="دکتر۲۴۷" className="mt-1 text-[11px]" />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-secondary/30 px-3.5 py-2.5">
          <div>
            <p className="text-[11px] font-bold">اتصال امن TLS مستقیم (SSL)</p>
            <p className="text-[10px] text-muted-foreground">پورت ۴۶۵ روشن باشد؛ پورت ۵۸۷ معمولاً خاموش می‌ماند</p>
          </div>
          <Switch checked={smtpSecure} onCheckedChange={setSmtpSecure} aria-label="کلید TLS مستقیم" />
        </div>
      </div>

      {/* گیرنده‌های مدیر */}
      <div className="mt-4 rounded-2xl border p-4">
        <Label className="text-[11px]">ایمیل‌های دریافت‌کنندهٔ اطلاع‌رسانی مدیر (با کاما جدا کنید — خودتان و هر نفر دیگر)</Label>
        <Textarea
          value={adminTo}
          onChange={(e) => setAdminTo(e.target.value)}
          placeholder="admin@dr247.ir, doctor-manager@gmail.com"
          className="mt-1.5 min-h-16 text-left text-[11px]"
          style={{ direction: "ltr" }}
        />
        <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
          ایمیل پزشک‌ها و مشاوران از بخش پزشکان/مشاوران تنظیم می‌شود (دکمهٔ اعلان کنار هر پزشک)؛ همان‌جایی که حسابشان را ثبت می‌کنید.
        </p>
      </div>

      {/* رویدادها */}
      <div className="mt-4 rounded-2xl border border-dashed border-border bg-secondary/30 p-4">
        <p className="mb-3 text-[11px] font-black text-muted-foreground">کدام رویدادها ایمیل بفرستند؟</p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {BOT_EVENT_ORDER.map((k) => (
            <label key={k} className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2">
              <span className="text-[11px] font-bold">{cfg?.labels?.[k] ?? k}</span>
              <Switch
                checked={events[k] !== false}
                onCheckedChange={(v) => setEvents((prev) => ({ ...prev, [k]: v }))}
                aria-label={`کلید رویداد ایمیلی ${k}`}
              />
            </label>
          ))}
        </div>
      </div>

      {/* دکمه‌ها + نتیجه */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={busy || testing || verifying} className="rounded-xl">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          ذخیره تنظیمات
        </Button>
        <Button onClick={saveAndTest} disabled={busy || testing || verifying} variant="outline" className="rounded-xl">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          ذخیره + ایمیل آزمایشی
        </Button>
        <Button onClick={verify} disabled={busy || testing || verifying} variant="outline" className="rounded-xl">
          {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          فقط تست اتصال
        </Button>
      </div>
      {(testRes || verifyRes) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {testRes && <EmailResultBadge label="ایمیل آزمایشی" res={testRes} />}
          {verifyRes && <EmailResultBadge label="اتصال SMTP" res={verifyRes} />}
        </div>
      )}

      {/* راهنمای کوتاه */}
      <p className="mt-4 rounded-xl border border-dashed border-border bg-secondary/40 px-3.5 py-2.5 text-[11px] leading-6 text-muted-foreground">
        سریع‌ترین راه Gmail: اول در حساب Google «تأیید دو مرحله‌ای» را روشن کنید، بعد در myaccount.google.com/apppasswords یک App Password
        بگیرید و همان را در کادر رمز بگذارید (رمز اصلی حساب کار نمی‌کند). پیش‌تنظیم Gmail بالای کارت، میزبان و پورت را خودش پر می‌کند.
        بعد از ذخیره، «ایمیل آزمایشی» بزنید تا مطمئن شوید نامه می‌رسد. اگر خطا دیدید، پیام زیر دکمه‌ها دقیقاً می‌گوید چه چیزی غلط است.
      </p>
    </div>
  );
}

/* ============================================================
   تب «خدمات سایت» — خواست صاحب سایت:
   هر خدمت منوی سایت با یک کلید روشن/خاموش می‌شود؛ خدمتِ خاموش
   در کل سایت با نشان «به‌زودی» دیده می‌شود تا کاربر بفهمد خدمت
   در حال بررسی و فعال‌سازی است. وضعیت در جدول ServiceFlag ذخیره
   می‌شود و بی‌درنگ برای همهٔ بازدیدکننده‌ها اعمال می‌گردد.
============================================================ */

/* آیکون هر خدمت — فقط برای نمایش در همین تب */
const SERVICE_ICONS: Record<string, React.ElementType> = {
  triage: Sparkles,
  "online-visit": MonitorPlay,
  doctors: Stethoscope,
  lab: FlaskConical,
  "med-order": Pill,
  "home-services": House,
  nursing: HousePlus,
  counseling: Brain,
  "symptom-guide": ClipboardCopy,
  bmi: Calculator,
  breathing: Wind,
  articles: BookOpen,
  tips: HeartPulse,
  partner: Handshake,
};

/* رنگ مکمل هر خدمت برای چیپ آیکون */
const SERVICE_TINTS: Record<string, string> = {
  triage: "bg-teal-500/15 text-teal-600 dark:text-teal-300",
  "online-visit": "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  doctors: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  lab: "bg-violet-500/15 text-violet-600 dark:text-violet-300",
  "med-order": "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  "home-services": "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  nursing: "bg-lime-500/15 text-lime-600 dark:text-lime-300",
  counseling: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300",
  "symptom-guide": "bg-orange-500/15 text-orange-600 dark:text-orange-300",
  bmi: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300",
  breathing: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
  articles: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
  tips: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-300",
  partner: "bg-green-500/15 text-green-600 dark:text-green-300",
};

function ServicesTab() {
  const [services, setServices] = useState<Record<string, boolean> | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(() => {
    publicFetch<{ services: Record<string, boolean> }>("/api/admin/services")
      .then((r) => setServices(r.services))
      .catch(() => setServices({}));
  }, []);

  useEffect(load, [load]);

  const toggle = async (key: string, label: string, next: boolean) => {
    setBusyKey(key);
    /* آپدیت خوش‌بینانه — کلید بی‌درنگ تغییر می‌کند و اگر خطا شد برمی‌گردد */
    setServices((m) => (m ? { ...m, [key]: next } : m));
    try {
      await publicFetch("/api/admin/services", {
        method: "PATCH",
        body: JSON.stringify({ key, enabled: next }),
      });
      toast.success(
        next
          ? `«${label}» فعال شد — از همین لحظه در سایت در دسترس است`
          : `«${label}» غیرفعال شد — در سایت با نشان «به‌زودی» نمایش داده می‌شود`
      );
    } catch (err) {
      setServices((m) => (m ? { ...m, [key]: !next } : m));
      toast.error(err instanceof Error ? err.message : "خطا در تغییر وضعیت خدمت");
    } finally {
      setBusyKey(null);
    }
  };

  /* گروه‌بندی خدمات برای چیدمان خوانا */
  const groups = useMemo(() => {
    const g: Record<string, typeof SERVICE_CATALOG> = {};
    for (const s of SERVICE_CATALOG) {
      (g[s.group] ??= []).push(s);
    }
    return g;
  }, []);

  const groupIcon: Record<string, React.ElementType> = {
    "بالینی": Stethoscope,
    "دارو و پرستاری": Pill,
    "محتوای سلامت": BookOpen,
  };

  return (
    <div className="space-y-5">
      {/* سربرگ تب */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/30">
            <Wrench className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black">خدمات سایت — فعال/غیرفعال</p>
            <p className="text-[10px] text-muted-foreground">
              خدمتِ خاموش در منو، کارت‌ها و صفحات سایت با نشان «به‌زودی» نمایش داده می‌شود
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={load} className="rounded-xl">
          <RefreshCw className="h-3.5 w-3.5" />
          تازه‌سازی
        </Button>
      </div>

      {/* راهنمای کوتاه */}
      <div className="rounded-2xl border border-dashed border-amber-500/40 bg-amber-500/[0.06] px-4 py-3 text-[11px] leading-6 text-muted-foreground">
        <b className="text-amber-600 dark:text-amber-300">چطور کار می‌کند؟</b> با خاموش‌کردن هر خدمت، همان لحظه منوی سایت، کارت‌های دسترسی سریع و
        حتی ورود با لینک مستقیم به صفحهٔ زیبای «به‌زودی» هدایت می‌شوند — یعنی کاربر می‌فهمد خدمت در حال بررسی و فعال‌سازی است، نه اینکه خطا ببیند.
        با روشن‌کردن دوباره، خدمت فوراً به سایت برمی‌گردد.
      </div>

      {services === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : (
        Object.entries(groups).map(([groupName, items]) => {
          const GIcon = groupIcon[groupName] ?? Wrench;
          return (
            <div key={groupName} className="space-y-2.5">
              <p className="flex items-center gap-2 text-xs font-black text-muted-foreground">
                <GIcon className="h-4 w-4 text-primary" />
                {groupName}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((s, i) => {
                  const Icon = SERVICE_ICONS[s.key] ?? Wrench;
                  const enabled = services[s.key] !== false; /* بی‌رکورد = فعال */
                  return (
                    <motion.div
                      key={s.key}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.03, 0.3), duration: 0.3 }}
                      className={cn(
                        "relative flex items-center gap-3 overflow-hidden rounded-2xl border bg-card p-3.5 transition-all duration-300",
                        enabled ? "border-emerald-500/30 shadow-sm" : "border-dashed border-amber-500/40 bg-amber-500/[0.04]"
                      )}
                    >
                      {/* خط وضعیت لبهٔ کارت */}
                      <span
                        className={cn(
                          "absolute inset-y-0 right-0 w-1 rounded-l-2xl",
                          enabled ? "bg-gradient-to-b from-emerald-500 to-teal-400" : "bg-gradient-to-b from-amber-500 to-orange-400"
                        )}
                        aria-hidden
                      />
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                          SERVICE_TINTS[s.key] ?? "bg-secondary text-secondary-foreground",
                          !enabled && "opacity-60"
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-[13px] font-black">
                          {s.label}
                          {!enabled && (
                            <span className="flex-none rounded-full bg-amber-500/15 px-2 py-0.5 text-[9px] font-black text-amber-600 dark:text-amber-300">
                              به‌زودی
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10.5px] text-muted-foreground">{s.desc}</p>
                      </div>
                      <Switch
                        checked={enabled}
                        disabled={busyKey === s.key}
                        onCheckedChange={(v) => toggle(s.key, s.label, v)}
                        aria-label={`${enabled ? "غیرفعال کردن" : "فعال کردن"} ${s.label}`}
                      />
                    </motion.div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

function SettingsTab({ onLogout, credentialsMissing }: { onLogout: () => void; credentialsMissing: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [nextUsername, setNextUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [defaultPw, setDefaultPw] = useState(credentialsMissing);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const links = [
    { label: "لینک ورود پزشکان (مخفی — فقط به پزشک بدهید)", path: "/?view=doctor", icon: "doctor" as const },
    { label: "لینک پنل مدیریت (مخفی — فقط شما)", path: "/?view=admin", icon: "admin" as const },
    { label: "لینک پنل حسابداری (مخفی — فقط به حسابدار بدهید)", path: "/?view=accountant", icon: "accountant" as const },
    /* مورد ۱۲ کاربر: لینک هر پنل با اسم خودش — خوانا و قابل فهم */
    { label: "لینک پنل روانشناس/مشاور (مخفی — فقط به مشاور بدهید)", path: "/?view=psych", icon: "psych" as const },
  ];

  const change = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await postJSON("/api/admin/password", { current, next, nextUsername });
      toast.success("اطلاعات ورود مدیر به‌روزرسانی شد ✅");
      setCurrent("");
      setNext("");
      setNextUsername("");
      /* از این لحظه هشدار مقداردهی‌نشده نمایش داده نمی‌شود */
      setDefaultPw(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (path: string) => {
    try {
      const ok = await copyTextSafe(origin + path);
      if (ok) {
        setCopied(path);
        setTimeout(() => setCopied(null), 1800);
        toast.success("کپی شد");
      } else toast.error("کپی نشد");
    } catch {
      toast.error("کپی نشد");
    }
  };

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      {/* پل اعلان بله و تلگرام — هر رویداد سایت به‌صورت پیام برای مدیر */}
      <BotsNotifyCard />

      {/* مورد ۲ کاربر: پل اعلان ایمیلی — هر درخواست با ایمیل فارسی برای مدیر و پزشک */}
      <EmailNotifyCard />

      {/* خواست صاحب سایت: هوش مصنوعی z.ai — تحلیل آزمایش‌ها با کلید پنل */}
      <AiDirectCard />

      {/* حالت تعمیر سایت — کلید خاموش/روشن نگهداری کل سایت */}
      <MaintenanceCard />

      {/* مورد ۹: مستندات سایت — آپلود عنوان + فایل برای صفحهٔ «مستندات دکتر۲۴۷» */}
      <DocumentsManager />

      {/* secret links */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-1 font-black">لینک‌های مخفی</h3>
        <p className="mb-4 text-[11px] text-muted-foreground">
          این لینک‌ها در هیچ منویی دیده نمی‌شوند؛ فقط با داشتن همین آدرس قابل دسترسی‌اند.
        </p>
        <div className="space-y-2.5">
          {links.map((l) => (
            <div key={l.path} className="flex items-center gap-3 rounded-2xl border p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                {l.icon === "doctor" ? <Stethoscope className="h-5 w-5" /> : l.icon === "accountant" ? <Calculator className="h-5 w-5" /> : l.icon === "psych" ? <BrainCircuit className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold">{l.label}</p>
                <p className="truncate text-[11px] text-muted-foreground" style={{ direction: "ltr" }}>
                  {l.path}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => copy(l.path)} className="shrink-0 rounded-lg">
                {copied === l.path ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                کپی
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* change credentials — یوزر + رمز */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-4 font-black">تغییر اطلاعات ورود مدیر</h3>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>رمز فعلی</Label>
            <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className="h-11 rounded-xl" style={{ direction: "ltr" }} />
          </div>
          <div className="space-y-1.5">
            <Label>رمز جدید (حداقل ۸ کاراکتر)</Label>
            <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} className="h-11 rounded-xl" style={{ direction: "ltr" }} />
          </div>
          <div className="space-y-1.5">
            <Label>نام کاربری جدید (اختیاری — خالی بماند تغییر نمی‌کند)</Label>
            <Input type="text" value={nextUsername} onChange={(e) => setNextUsername(e.target.value)} className="h-11 rounded-xl" style={{ direction: "ltr" }} />
          </div>
        </div>
        <Button onClick={change} disabled={busy || current.length < 1 || next.length < 8} className="btn-med mt-4 h-11 rounded-xl">
          {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <KeyRound className="h-4.5 w-4.5" />}
          ذخیره تغییرات
        </Button>
        {defaultPw && (
          <p className="mt-3 rounded-xl border border-amber-300/60 bg-amber-500/10 px-3.5 py-2.5 text-[11px] font-semibold leading-6 text-amber-700 dark:border-amber-500/40 dark:text-amber-300">
            اعتبارنامه مدیر هنوز مقداردهی نشده است — اسکریپت «set-panel-credentials» را اجرا کنید تا یوزر و رمز مدیر ثبت شود.
          </p>
        )}
      </div>

      {/* مورد ۲۳: ماژول‌های در راه — پنل پیامکی و درگاه پرداخت */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-1 font-black">ماژول‌های در راه</h3>
        <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
          زیرساخت هر دو ماژول از قبل در سامانه آماده است؛ با فعال‌سازی، بدون تغییر دیگر بخش‌ها وصل می‌شوند.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl border border-sky-300/50 bg-sky-500/[0.06] p-4">
            <span className="absolute left-4 top-4 rounded-full bg-gradient-to-l from-sky-600 to-indigo-500 px-3 py-1 text-[10px] font-black text-white shadow-md shadow-sky-500/30">
              به‌زودی
            </span>
            <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Bell className="h-5 w-5" />
            </span>
            <p className="text-sm font-black">پنل پیامکی</p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              اطلاع‌رسانی خودکار پیامکی: کد ویزیت، وضعیت سفارش دارو و یادآور نوبت پزشک.
            </p>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-emerald-300/50 bg-emerald-500/[0.06] p-4">
            <span className="absolute left-4 top-4 rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 px-3 py-1 text-[10px] font-black text-white shadow-md shadow-emerald-500/30">
              به‌زودی
            </span>
            <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <PackageCheck className="h-5 w-5" />
            </span>
            <p className="text-sm font-black">درگاه پرداخت آنلاین</p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              پرداخت آنلاین حق ویزیت و سفارش دارو — نقطه اتصال آماده؛ فقط فعال‌سازی لازم است.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-dashed border-rose-300 p-6 dark:border-rose-500/40">
        <h3 className="mb-2 font-black text-rose-600 dark:text-rose-300">خروج از پنل</h3>
        <Button onClick={onLogout} variant="outline" className="rounded-xl border-rose-300 text-rose-600 hover:bg-rose-500/10">
          <LogOut className="h-4 w-4" />
          خروج
        </Button>
      </div>
    </div>
  );
}

/* ============================================================
   Orders badge — دایره رنگی با تعداد سفارش‌های در جریان روی تب سفارش دارو
============================================================ */

function OrdersBadge() {
  const [count, setCount] = useState(0);
  const [pulse, setPulse] = useState(false);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    /* مورد ۳: پایش لحظه‌ای با long-poll — به‌محض ثبت سفارش جدید یا اتمام/لغو،
       عدد نشان همان لحظه تغییر می‌کند (نه با تاخیر پولینگ ۱۵ ثانیه‌ای) */
    let stop = false;
    let v: string | null = null;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const run = async () => {
      while (!stop) {
        try {
          const url = `/api/admin/orders-watch${v ? `?v=${encodeURIComponent(v)}` : ""}`;
          const res = await publicFetch<{ version: string; active: number }>(url);
          if (stop) return;
          v = res.version;
          if (res.active >= 0) {
            if (lastRef.current !== null && res.active > lastRef.current) {
              setPulse(true);
              setTimeout(() => setPulse(false), 2600);
            }
            lastRef.current = res.active;
            setCount(res.active);
          }
        } catch {
          /* خطای شبکه یا انقضای ورود — کمی صبر و ادامه */
          await sleep(3000);
        }
      }
    };
    run();
    return () => {
      stop = true;
    };
  }, []);

  if (count === 0) return null;
  /* مورد ۱۸: نشان داخل خود دکمه و هم‌تراز متن قرار می‌گیرد (نه شناور بالای تب) تا
     همیشه کامل و خوانا دیده شود و در موبایل هم چیزی از آن بریده نشود */
  return (
    <motion.span
      animate={pulse ? { scale: [1, 1.5, 1, 1.25, 1] } : { scale: 1 }}
      transition={{ duration: 0.9 }}
      className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-md shadow-rose-500/40"
      title={`${count.toLocaleString("fa-IR")} سفارش در جریان`}
    >
      {toFaDigits(count)}
    </motion.span>
  );
}

/* ============================================================
   Online doctors tab — ثبت پزشک ویزیت آنلاین (بدون درمانگاه)
============================================================ */

function OnlineDoctorsTab({ onChange }: { onChange: () => void }) {
  const [doctors, setDoctors] = useState<AdminDoctor[] | null>(null);
  const [form, setForm] = useState({ name: "", specialty: "", username: "", password: "", experienceYears: "5", bio: "", visitRate: "150,000", photo: "" });
  const [busy, setBusy] = useState(false);
  const [pwEdit, setPwEdit] = useState<{ id: string; value: string } | null>(null);
  /* اعلان شخصی بله/تلگرام هر پزشک آنلاین — مورد ۱ کاربر */
  const [botsEdit, setBotsEdit] = useState<AdminDoctor | null>(null);
  /* مورد ۳: ویرایش پزشک آنلاین با مداد */
  const [edit, setEdit] = useState<{
    id: string;
    name: string;
    specialty: string;
    username: string;
    experienceYears: string;
    bio: string;
    visitRate: string;
    /* مورد ۴: عکس پروفایل — انتخاب عکس جدید یا حذف عکس فعلی */
    photo: string;
    photoRemoved: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const startEdit = (d: AdminDoctor) => {
    setPwEdit(null);
    setEdit({
      id: d.id,
      name: d.name,
      specialty: d.specialty,
      username: d.username,
      experienceYears: String(d.experienceYears),
      bio: d.bio ?? "",
      visitRate: formatToman(String(d.visitRate ?? 0)),
      photo: "",
      photoRemoved: false,
    });
  };

  const saveEdit = async () => {
    if (!edit || saving) return;
    setSaving(true);
    try {
      await publicFetch(`/api/admin/doctors/${edit.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: edit.name,
          specialty: edit.specialty,
          username: edit.username.toLowerCase().trim(),
          experienceYears: Number(edit.experienceYears) || 0,
          bio: edit.bio,
          visitRate: parseToman(edit.visitRate),
          /* مورد ۴: عکس پروفایل — اگر عکس جدید انتخاب شده باشد ثبت می‌شود */
          ...(edit.photo ? { photo: edit.photo } : {}),
          ...(edit.photoRemoved ? { photoRemove: true } : {}),
        }),
      });
      toast.success("اطلاعات پزشک آنلاین ویرایش شد");
      setEdit(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ویرایش پزشک");
    } finally {
      setSaving(false);
    }
  };

  const load = useCallback(() => {
    publicFetch<{ doctors: AdminDoctor[] }>("/api/admin/doctors")
      .then((r) => {
        const all = r.doctors;
        /* خواست صاحب سایت: بخش ویزیت آنلاین فقط پزشکان «ویزیت آنلاین» را نشان می‌دهد؛
           پزشکان شیفت حضوری حتی اگر فلگ آنلاین داشته باشند در این فهرست (و کل بخش
           ویزیت آنلاین سایت) نمی‌آیند تا دو لیست هیچ‌وقت قاطی نشوند. */
        setDoctors(all.filter((d) => d.isOnline && !d.isInPerson));
      })
      .catch(() => setDoctors([]));
  }, []);

  useEffect(load, [load]);

  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await postJSON("/api/admin/doctors", {
        ...form,
        experienceYears: Number(form.experienceYears) || 5,
        visitRate: parseToman(form.visitRate),
        isOnline: true,
        /* مورد ۴: عکس پروفایل پزشک آنلاین */
        photo: form.photo || undefined,
      });
      toast.success("پزشک ویزیت آنلاین ثبت شد — فقط در بخش ویزیت آنلاین سایت نمایش داده می‌شود");
      setForm({ name: "", specialty: "", username: "", password: "", experienceYears: "5", bio: "", visitRate: "150,000", photo: "" });
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  const changePw = async (id: string) => {
    if (!pwEdit || pwEdit.value.length < 6) {
      toast.error("رمز جدید باید حداقل ۶ کاراکتر باشد");
      return;
    }
    try {
      await publicFetch(`/api/admin/doctors/${id}`, { method: "PATCH", body: JSON.stringify({ password: pwEdit.value }) });
      toast.success("رمز پزشک تغییر کرد");
      setPwEdit(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const remove = async (id: string, name: string) => {
    if (!confirm(`حذف «${name}» از پزشکان ویزیت آنلاین؟`)) return;
    try {
      await publicFetch(`/api/admin/doctors/${id}`, { method: "DELETE" });
      toast.success("پزشک حذف شد");
      load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  /* مورد ۲ قدیمی حذف شد (خواست صاحب سایت): دیگر پزشک حضوری به بخش ویزیت
     آنلاین اضافه نمی‌شود — دو بخش کاملاً از هم جدول‌اند. */

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
      {/* فرم ثبت پزشک آنلاین */}
      <div className="h-fit rounded-3xl border border-sky-400/30 bg-sky-500/[0.04] p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
            <MonitorPlay className="h-5 w-5" />
          </span>
          ثبت پزشک ویزیت آنلاین
        </h3>
        <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
          پزشکان این بخش «فقط ویزیت آنلاین» هستند و هیچ‌وقت با پزشکان شیفت حضوری قاطی نمی‌شوند —
          در سایت هم فقط همین‌ها در صفحهٔ ویزیت آنلاین و صفحه‌های تخصص دیده می‌شوند.
        </p>
        <div className="space-y-3.5">
          {/* مورد ۴: عکس پروفایل پزشک آنلاین — همان انتخابگر پزشک حضوری */}
          <div className="rounded-2xl border border-sky-400/30 bg-sky-500/[0.06] p-3">
            <DoctorPhotoPicker
              value={form.photo}
              onChange={(dataUrl) => setForm({ ...form, photo: dataUrl })}
              onRemove={() => setForm({ ...form, photo: "" })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>نام و نام خانوادگی *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="دکتر آرمین صادقی" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label>تخصص *</Label>
            {/* مورد ۱: تخصص به‌صورت کشویی مثل پزشک حضوری — بدون تایپ دستی */}
            <Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="از فهرست انتخاب یا تایپ کنید" className="h-11 rounded-xl" list="spec-presets-online" />
            <datalist id="spec-presets-online">
              {SPECIALTY_PRESETS.map((s) => <option key={s} value={s} />)}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>نام کاربری *</Label>
              <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} placeholder="armin" className="h-11 rounded-xl" style={{ direction: "ltr" }} />
            </div>
            <div className="space-y-1.5">
              <Label>رمز عبور *</Label>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="حداقل ۶ کاراکتر" className="h-11 rounded-xl" style={{ direction: "ltr" }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>سابقه (سال)</Label>
              <Input type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Percent className="h-3.5 w-3.5 text-sky-500" />
                نرخ ویزیت (تومان)
              </Label>
              <TomanInput
                value={form.visitRate}
                onChange={(v) => setForm({ ...form, visitRate: v })}
                ariaLabel="نرخ ویزیت پزشک آنلاین به تومان"
                className="h-11 rounded-xl"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>معرفی کوتاه (اختیاری)</Label>
            <Input value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="مثلاً مشاوره آنلاین تخصصی پوست و مو" className="h-11 rounded-xl" />
          </div>
          <div className="rounded-xl border border-sky-400/40 bg-sky-500/10 p-3 text-[11px] font-bold leading-5 text-sky-700 dark:text-sky-300">
            توجه: برای این پزشکان گزینه درمانگاه وجود ندارد و به شیفت حضوری هم نیاز نیست؛ بیمار از صفحه ویزیت آنلاین برای او پذیرش ثبت می‌کند.
          </div>
          <Button onClick={add} disabled={busy || form.name.trim().length < 3 || !form.specialty.trim() || form.username.length < 3 || form.password.length < 6} className="h-11 w-full rounded-xl bg-gradient-to-l from-sky-600 to-indigo-500 text-white hover:opacity-95">
            {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Plus className="h-4.5 w-4.5" />}
            ثبت پزشک آنلاین
          </Button>
        </div>
      </div>

      {/* فهرست پزشکان آنلاین */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-4 font-black">پزشکان ویزیت آنلاین</h3>
        {doctors === null ? (
          <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        ) : doctors.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">هنوز پزشک آنلاینی ثبت نشده است.</p>
        ) : (
          <div className="max-h-[30rem] space-y-2.5 overflow-y-auto pl-1">
            {doctors.map((d) => (
              <motion.div key={d.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-sky-400/25 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  {/* مورد ۴: عکس پروفایل در فهرست — اگر عکس داشته باشد نشان داده می‌شود */}
                  {d.hasPhoto ? (
                    <DoctorPhotoCard doctorId={d.id} name={d.name} hasPhoto size={44} />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                      <MonitorPlay className="h-5 w-5" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 font-bold">
                      {d.name}
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/10 px-2 py-0.5 text-[9px] font-black text-sky-600 dark:text-sky-300">
                        <MonitorPlay className="h-2.5 w-2.5" />
                        فقط ویزیت آنلاین
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {d.specialty} • <span style={{ direction: "ltr" }}>{d.username}</span>
                      {" • "}
                      <span className="font-black text-emerald-600 dark:text-emerald-400">
                        نرخ ویزیت: {toFaDigits((d.visitRate || 0).toLocaleString("en-US"))} تومان
                      </span>
                    </p>
                  </div>
                  {/* اعلان شخصی بله/تلگرام پزشک آنلاین — مورد ۱ کاربر */}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setBotsEdit(d)}
                    className={cn(
                      d.notifyBotsEnabled
                        ? "text-sky-500 hover:bg-sky-500/10 hover:text-sky-600"
                        : "text-muted-foreground hover:bg-sky-500/10 hover:text-sky-500"
                    )}
                    aria-label={`اعلان پیام‌رسان ${d.name}`}
                    title={d.notifyBotsEnabled ? "اعلان بله/تلگرام این پزشک فعال است — کلیک برای ویرایش" : "تنظیم اعلان بله/تلگرام برای این پزشک"}
                  >
                    <BellRing className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => startEdit(d)} className="text-muted-foreground hover:text-primary" aria-label={`ویرایش ${d.name}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(d.id, d.name)} className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-600" aria-label={`حذف ${d.name}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {edit?.id === d.id ? (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-sky-400/30 bg-sky-500/[0.05] p-3">
                    {/* مورد ۴: ویرایش عکس پروفایل پزشک آنلاین */}
                    <DoctorPhotoPicker
                      value={edit.photo}
                      currentHasPhoto={d.hasPhoto}
                      doctorId={d.id}
                      onChange={(dataUrl) => setEdit({ ...edit, photo: dataUrl, photoRemoved: false })}
                      onRemove={() => setEdit({ ...edit, photo: "", photoRemoved: true })}
                    />
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="نام" className="h-9 rounded-lg" />
                      {/* مورد ۱: تخصص کشویی در ویرایش هم */}
                      <Input value={edit.specialty} onChange={(e) => setEdit({ ...edit, specialty: e.target.value })} placeholder="تخصص" className="h-9 rounded-lg" list="spec-presets-online" />
                      <Input value={edit.username} onChange={(e) => setEdit({ ...edit, username: e.target.value })} placeholder="نام کاربری" className="h-9 rounded-lg" style={{ direction: "ltr" }} />
                      <Input type="number" min={0} max={60} value={edit.experienceYears} onChange={(e) => setEdit({ ...edit, experienceYears: e.target.value })} placeholder="سابقه" className="h-9 rounded-lg" />
                      <TomanInput
                        value={edit.visitRate}
                        onChange={(v) => setEdit({ ...edit, visitRate: v })}
                        ariaLabel="نرخ ویزیت به تومان"
                        className="h-9 rounded-lg"
                      />
                      <Input value={edit.bio} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} placeholder="معرفی کوتاه" className="h-9 rounded-lg sm:col-span-2" />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={saveEdit} disabled={saving || edit.name.trim().length < 3 || !edit.specialty.trim()} className="rounded-lg">
                        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        ذخیره
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEdit(null)} className="rounded-lg">انصراف</Button>
                    </div>
                  </div>
                ) : pwEdit?.id === d.id ? (
                  <div className="mt-3 flex gap-2">
                    <Input type="password" value={pwEdit.value} onChange={(e) => setPwEdit({ id: d.id, value: e.target.value })} placeholder="رمز جدید" className="h-9 rounded-lg" style={{ direction: "ltr" }} />
                    <Button size="sm" onClick={() => changePw(d.id)} className="rounded-lg">ثبت</Button>
                    <Button size="sm" variant="ghost" onClick={() => setPwEdit(null)} className="rounded-lg">لغو</Button>
                  </div>
                ) : (
                  <button onClick={() => setPwEdit({ id: d.id, value: "" })} className="mt-2 flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                    <KeyRound className="h-3.5 w-3.5" />
                    تغییر رمز
                  </button>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
      {/* دیالوگ تنظیم اعلان بله/تلگرام پزشک آنلاین — مورد ۱ کاربر */}
      {botsEdit && <DoctorBotsDialog doctor={botsEdit} onClose={() => setBotsEdit(null)} />}
    </div>
  );
}

/* ============================================================
   مورد ۶ — تب کدهای تخفیف خدمات سایت
   تعریف کد با: خدمت + درصد + بازه فعال‌بودن؛
   مورد ۳: سقف تعداد استفاده حذف شد — همه می‌توانند استفاده کنند؛
   پس از ثبت، پیش‌نمایش زیبای اطلاع‌رسانی با دکمه کپی نمایش داده می‌شود.
============================================================ */

interface DiscountRow {
  id: string;
  code: string;
  serviceKey: string;
  serviceLabel: string;
  percent: number;
  startsAt: string;
  endsAt: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
}

const DISCOUNT_SERVICES = [
  { key: "all", label: "همه خدمات ویزیت" },
  { key: "visit_online", label: "ویزیت آنلاین" },
  { key: "visit_clinic", label: "ویزیت حضوری درمانگاه" },
];

function faDateTimeLocal(iso: string): string {
  try {
    const d = new Date(iso);
    return toFaDigits(
      new Intl.DateTimeFormat("fa-IR", {
        timeZone: "Asia/Tehran",
        dateStyle: "short",
        timeStyle: "short",
      }).format(d)
    );
  } catch {
    return "—";
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function DiscountsTab() {
  const [rows, setRows] = useState<DiscountRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [preview, setPreview] = useState<DiscountRow | null>(null);
  /* تغییر ۱۱ کاربر: پیام راهنمای کد تخفیف — خودِ مدیر هر چه بخواهد می‌نویسد */
  const CODE_MSG_KEY = "discount.codeMessage";
  const CODE_MSG_DEFAULT = "کد را کپی کن و هنگام ویزیت وارد کن";
  const [codeMsg, setCodeMsg] = useState("");
  const [codeMsgLoaded, setCodeMsgLoaded] = useState(false);
  const [codeMsgSaving, setCodeMsgSaving] = useState(false);
  const now = new Date();
  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const fmtLocal = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const [form, setForm] = useState({
    code: "",
    serviceKey: "all",
    percent: "20",
    startsAt: fmtLocal(now),
    endsAt: fmtLocal(inTwoHours),
    /* مورد ۷: سقف تعداد استفاده — از ۱ شروع می‌شود؛ ۱ یعنی فقط یک بار قابل استفاده است */
    maxUses: "1",
  });

  const load = useCallback(() => {
    publicFetch<{ discounts: DiscountRow[] }>("/api/admin/discounts")
      .then((r) => setRows(r.discounts))
      .catch(() => setRows([]));
  }, []);
  useEffect(load, [load]);

  /* تغییر ۱۱ کاربر: خواندن پیام فعلی از پنل محتوا + ذخیره‌ساز مستقل */
  useEffect(() => {
    publicFetch<{ content: Record<string, string> }>("/api/content")
      .then((r) => {
        setCodeMsg(r.content?.[CODE_MSG_KEY] ?? "");
        setCodeMsgLoaded(true);
      })
      .catch(() => setCodeMsgLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveCodeMsg = async () => {
    if (codeMsgSaving) return;
    setCodeMsgSaving(true);
    try {
      await publicFetch("/api/admin/content", {
        method: "PUT",
        body: JSON.stringify({ key: CODE_MSG_KEY, value: codeMsg.trim() }),
      });
      toast.success("پیام راهنمای کد تخفیف ذخیره شد — از این به بعد همین متن در سایت نمایش داده می‌شود");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ذخیرهٔ پیام");
    } finally {
      setCodeMsgSaving(false);
    }
  };

  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await postJSON<{ discount: DiscountRow }>("/api/admin/discounts", {
        code: form.code,
        serviceKey: form.serviceKey,
        percent: Number(form.percent),
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: new Date(form.endsAt).toISOString(),
        /* مورد ۷: سقف تعداد استفاده — حداقل ۱ بار؛ پس از تکمیل سقف، کد دیگر اعمال نمی‌شود */
        maxUses: Math.max(1, Math.round(Number(form.maxUses) || 1)),
      });
      toast.success("کد تخفیف ثبت شد و در سایت اطلاع‌رسانی می‌شود");
      setPreview(res.discount);
      setForm({ ...form, code: "" });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (row: DiscountRow) => {
    try {
      await publicFetch(`/api/admin/discounts/${row.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !row.active }),
      });
      toast.success(row.active ? "کد تخفیف غیرفعال شد" : "کد تخفیف فعال شد");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const remove = async (row: DiscountRow) => {
    if (!confirm(`کد تخفیف «${row.code}» حذف شود؟`)) return;
    try {
      await publicFetch(`/api/admin/discounts/${row.id}`, { method: "DELETE" });
      toast.success("کد تخفیف حذف شد");
      if (preview?.id === row.id) setPreview(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const copyCode = async (code: string) => {
    const ok = await copyText(code);
    if (ok) {
      setCopiedCode(code);
      toast.success(`کد «${toLatinDigits(code)}» کپی شد`);
      setTimeout(() => setCopiedCode(null), 2000);
    } else {
      toast.error("کپی نشد — دستی کپی کنید");
    }
  };

  const statusOf = (r: DiscountRow): { label: string; cls: string } => {
    const nowT = Date.now();
    const s = new Date(r.startsAt).getTime();
    const e = new Date(r.endsAt).getTime();
    if (!r.active) return { label: "غیرفعال", cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30" };
    if (nowT < s) return { label: "شروع نشده", cls: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30" };
    if (nowT > e) return { label: "منقضی‌شده", cls: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30" };
    if (r.maxUses > 0 && r.usedCount >= r.maxUses) return { label: "سقف تکمیل", cls: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30" };
    return { label: "فعال", cls: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30" };
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
      {/* فرم تعریف کد تخفیف */}
      <div className="h-fit rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <Percent className="h-5 w-5" />
          </span>
          تعریف کد تخفیف خدمات
        </h3>
        <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
          خدمت، درصد، بازهٔ فعال‌بودن و «حداکثر تعداد استفاده» را تعیین کنید؛ به‌محض تکمیل شدن تعداد مجاز، کد دیگر روی سایت اعمال نمی‌شود و پیام «تعداد مجاز استفاده به پایان رسیده» به بیمار نشان داده می‌شود. پس از ثبت، اطلاع‌رسانی زیبا در همان صفحه ساخته می‌شود و در سایت هم بنر تخفیف نمایش داده می‌شود.
        </p>

        {/* تغییر ۱۱ کاربر: پیام راهنمای کد تخفیف — متنِ دلخواهِ خودتان جای «کد را کپی کن و هنگام ویزیت وارد کن» */}
        <div className="mb-5 rounded-2xl border border-rose-300/50 bg-rose-500/[0.04] p-3.5">
          <Label className="text-xs font-black">پیام راهنمای کد تخفیف در سایت (متن دلخواه شما)</Label>
          <Textarea
            value={codeMsgLoaded ? codeMsg : ""}
            onChange={(e) => setCodeMsg(e.target.value)}
            rows={2}
            placeholder={CODE_MSG_DEFAULT}
            className="mt-2 rounded-xl text-sm leading-6"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] leading-4 text-muted-foreground">
              این متن داخل بنر تخفیف سایت، بعد از «باقی‌مانده» نمایش داده می‌شود. اگر خالی بگذارید، پیش‌فرض «کد را کپی کن و هنگام ویزیت وارد کن» نشان داده می‌شود.
            </p>
            <Button
              onClick={saveCodeMsg}
              disabled={codeMsgSaving || !codeMsgLoaded}
              className="h-9 flex-none rounded-xl bg-gradient-to-l from-rose-600 to-orange-500 px-4 text-xs font-black text-white hover:opacity-95"
            >
              {codeMsgSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              ذخیرهٔ پیام
            </Button>
          </div>
        </div>
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label>کد تخفیف *</Label>
            <Input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s+/g, "") })}
              placeholder="مثلاً NOWRUZ25"
              className="h-11 rounded-xl"
              style={{ direction: "ltr" }}
            />
          </div>
          <div className="space-y-1.5">
            <Label>خدمت موردنظر *</Label>
            <select
              value={form.serviceKey}
              onChange={(e) => setForm({ ...form, serviceKey: e.target.value })}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {DISCOUNT_SERVICES.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>درصد تخفیف (۱ تا ۹۰) *</Label>
            <Input type="number" min={1} max={90} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value })} className="h-11 rounded-xl" />
          </div>
          {/* مورد ۷: سقف تعداد استفاده هر کد تخفیف — از ۱ شروع می‌شود */}
          <div className="space-y-1.5">
            <Label>حداکثر تعداد استفاده (تعداد دفعاتی که کد قابل استفاده است) *</Label>
            <Input
              type="number"
              min={1}
              max={100000}
              value={form.maxUses}
              onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
              className="h-11 rounded-xl"
            />
            <p className="text-[10px] leading-5 text-muted-foreground">
              اگر ۱ بزنید یعنی فقط یک نفر می‌تواند از این کد استفاده کند؛ هر عدد دیگر، به همان تعداد قابل استفاده است. پس از تکمیل تعداد، کد به‌طور خودکار غیرقابل استفاده می‌شود.
            </p>
          </div>
          {/* مورد ۵: انتخابگر شمسی دو مرحله‌ای (تقویم جلالی ← انتخاب ساعت با انیمیشن) */}
          <JalaliDateTimePicker
            label="شروع تخفیف *"
            value={form.startsAt}
            onChange={(v) => setForm({ ...form, startsAt: v })}
            accent="teal"
          />
          <JalaliDateTimePicker
            label="پایان تخفیف *"
            value={form.endsAt}
            onChange={(v) => setForm({ ...form, endsAt: v })}
            accent="rose"
          />
          <Button
            onClick={add}
            disabled={busy || form.code.trim().length < 3 || !form.percent}
            className="h-11 w-full rounded-xl bg-gradient-to-l from-rose-600 to-orange-500 text-white hover:opacity-95"
          >
            {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Plus className="h-4.5 w-4.5" />}
            ثبت کد تخفیف
          </Button>

          {/* پیش‌نمایش اطلاع‌رسانی پس از ثبت */}
          <AnimatePresence>
            {preview && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <div className="relative mt-4 overflow-hidden rounded-2xl bg-gradient-to-l from-rose-600 via-orange-500 to-amber-500 p-4 text-white shadow-lg shadow-orange-500/25">
                  <motion.span
                    className="pointer-events-none absolute -top-8 left-6 h-20 w-20 rounded-full bg-white/15"
                    animate={{ scale: [1, 1.35, 1] }}
                    transition={{ duration: 3, repeat: Infinity }}
                  />
                  <p className="text-[10px] font-black opacity-90">پیش‌نمایش اطلاع‌رسانی در سایت</p>
                  <p className="mt-1.5 text-sm font-black leading-6">
                    {preview.percent}٪ تخفیف ویژه {preview.serviceKey === "all" ? "همه خدمات ویزیت" : preview.serviceKey === "visit_online" ? "ویزیت آنلاین" : "ویزیت حضوری"}!
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold opacity-90">
                    با کد تخفیف زیر همین حالا سفارش بده
                  </p>
                  <button
                    type="button"
                    onClick={() => copyCode(preview.code)}
                    className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl bg-white/15 px-3 py-2 backdrop-blur transition-colors hover:bg-white/25"
                  >
                    <span className="font-mono text-sm font-black tracking-widest" style={{ direction: "ltr" }}>
                      {preview.code}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-black">
                      <Copy className="h-3.5 w-3.5" />
                      {copiedCode === preview.code ? "کپی شد!" : "کپی کد"}
                    </span>
                  </button>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setPreview(null)} className="mt-1 w-full text-muted-foreground">
                  بستن پیش‌نمایش
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* فهرست کدهای تخفیف */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-4 font-black">کدهای تخفیف تعریف‌شده</h3>
        {rows === null ? (
          <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">هنوز کد تخفیفی تعریف نشده است.</p>
        ) : (
          <div className="max-h-[30rem] space-y-2.5 overflow-y-auto pl-1">
            {rows.map((r) => {
              const st = statusOf(r);
              return (
                <motion.div key={r.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border p-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                      <Percent className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-bold">
                        <span className="font-mono tracking-wide" style={{ direction: "ltr" }}>{r.code}</span>
                        <span className={cn("rounded-full border px-2 py-0.5 text-[9px] font-black", st.cls)}>{st.label}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {toFaDigits(r.percent)}٪ تخفیف {r.serviceLabel}
                        {" • "}
                        از {faDateTimeLocal(r.startsAt)} تا {faDateTimeLocal(r.endsAt)}
                        {" • "}
                        {r.maxUses > 0
                          ? `استفاده‌شده: ${toFaDigits(r.usedCount)} از ${toFaDigits(r.maxUses)} بار مجاز`
                          : `استفاده‌شده: ${toFaDigits(r.usedCount)} بار (بدون سقف)`}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => copyCode(r.code)} className="text-primary hover:text-primary" aria-label="کپی کد">
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggle(r)}
                      className={cn(r.active ? "text-emerald-500 hover:bg-emerald-500/10" : "text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-500")}
                      aria-label={r.active ? "غیرفعال کردن" : "فعال کردن"}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(r)} className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-600" aria-label="حذف کد">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   Feedback tab — مدیریت نظرسنجی‌ها
============================================================ */

interface FeedbackViewRow {
  id: string;
  name: string;
  city: string | null;
  rating: number;
  comment: string;
  visible: boolean;
  createdAt: string;
}

function FeedbackTab() {
  const [items, setItems] = useState<FeedbackViewRow[] | null>(null);
  /* مورد ۶: ویرایش متن و نام نظر در پنل مدیریت */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editComment, setEditComment] = useState("");
  const [editName, setEditName] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const load = useCallback(() => {
    publicFetch<{ feedback: FeedbackViewRow[] }>("/api/admin/feedback")
      .then((r) => setItems(r.feedback))
      .catch(() => setItems([]));
  }, []);

  useEffect(load, [load]);

  const toggle = async (row: FeedbackViewRow) => {
    try {
      const res = await patchJSON<{ feedback: FeedbackViewRow }>("/api/admin/feedback", { id: row.id, visible: !row.visible });
      setItems((prev) => (prev ? prev.map((f) => (f.id === res.feedback.id ? res.feedback : f)) : prev));
      toast.success(res.feedback.visible ? "نظر در سایت نمایش داده می‌شود" : "نظر از نمایش عمومی خارج شد");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  /* مورد ۶: شروع ویرایش یک نظر */
  const startEdit = (row: FeedbackViewRow) => {
    setEditingId(row.id);
    setEditComment(row.comment);
    setEditName(row.name);
  };

  /* مورد ۶: ذخیره ویرایش */
  const saveEdit = async () => {
    if (!editingId || editBusy) return;
    if (editComment.trim().length < 2) {
      toast.error("متن نظر نمی‌تواند خالی باشد");
      return;
    }
    setEditBusy(true);
    try {
      const res = await patchJSON<{ feedback: FeedbackViewRow }>("/api/admin/feedback", {
        id: editingId,
        comment: editComment,
        name: editName,
      });
      setItems((prev) => (prev ? prev.map((f) => (f.id === res.feedback.id ? res.feedback : f)) : prev));
      toast.success("نظر با موفقیت ویرایش شد");
      setEditingId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ویرایش");
    } finally {
      setEditBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("حذف کامل این نظر؟")) return;
    try {
      await publicFetch(`/api/admin/feedback?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      toast.success("نظر حذف شد");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  return (
    <div className="rounded-3xl border bg-card p-6">
      <h3 className="mb-1 flex items-center gap-2 font-black">
        <Star className="h-5 w-5 text-amber-500" />
        نظرسنجی‌های بیماران
      </h3>
      <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
        نظرات ثبت‌شده بیماران؛ نظر نامناسب را می‌توانی موقتاً از نمایش عمومی خارج کنی یا حذفش کنی.
      </p>
      {items === null ? (
        <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">هنوز نظری ثبت نشده است؛ اولین نظرها را بیماران از صفحه نظرسنجی سایت می‌فرستند.</p>
      ) : (
        <div className="max-h-[32rem] space-y-2.5 overflow-y-auto pl-1">
          {items.map((f) => (
            <motion.div key={f.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("rounded-2xl border p-4", !f.visible && "opacity-60 border-dashed")}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className={cn("h-3.5 w-3.5", s <= f.rating ? "fill-amber-400 text-amber-400" : "fill-transparent text-muted-foreground/30")} />
                  ))}
                </span>
                <b className="text-sm">{f.name}</b>
                {f.city && <span className="text-[11px] text-muted-foreground">• {f.city}</span>}
                <span className="text-[10px] text-muted-foreground">{new Date(f.createdAt).toLocaleDateString("fa-IR")}</span>
                {!f.visible && <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[9px] font-black text-rose-500">پنهان</span>}
              </div>
              {editingId === f.id ? (
                /* مورد ۶: حالت ویرایش درجا */
                <div className="mt-2 space-y-2">
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="نام نظردهنده" className="h-9 rounded-xl text-xs" />
                  <Textarea value={editComment} onChange={(e) => setEditComment(e.target.value)} rows={3} className="rounded-xl text-xs leading-6" />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={saveEdit} disabled={editBusy} className="h-8 rounded-full bg-gradient-to-l from-teal-600 to-emerald-500 text-[11px] text-white">
                      {editBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      ذخیره ویرایش
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} disabled={editBusy} className="h-8 rounded-full text-[11px]">
                      انصراف
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{f.comment}</p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => toggle(f)} className="h-8 rounded-full text-[11px]">
                      {f.visible ? "پنهان‌کردن" : "نمایش در سایت"}
                    </Button>
                    {/* مورد ۶: دکمه ویرایش نظر */}
                    <Button size="sm" variant="outline" onClick={() => startEdit(f)} className="h-8 rounded-full text-[11px] text-primary">
                      <Pencil className="h-3.5 w-3.5" />
                      ادیت
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(f.id)} className="h-8 rounded-full text-[11px] text-rose-500 hover:bg-rose-500/10">حذف</Button>
                  </div>
                </>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   لاگ ورود/خروج همهٔ پنل‌ها — ادمین، حسابدار، پزشک، روانشناس
   فقط در همین پنل (ادمین) نمایش داده می‌شود تا ادمین بتواند
   ورود و خروج همهٔ پنل‌های تخصصی را هم بررسی کند.
============================================================ */

interface AuthLogRow {
  id: number;
  who: string;
  action: string;
  ip: string | null;
  detail: string | null;
  at: string;
}

const WHO_META: Record<string, { label: string; cls: string }> = {
  admin: { label: "پنل ادمین", cls: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  accountant: { label: "پنل حسابداری", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  doctor: { label: "پنل پزشک", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  psychologist: { label: "پنل روانشناس", cls: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300" },
};

const ACTION_META: Record<string, { label: string; cls: string }> = {
  login: { label: "ورود موفق", cls: "border-emerald-300 bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-300" },
  logout: { label: "خروج", cls: "border-slate-300 bg-slate-500/10 text-slate-600 dark:border-slate-500/40 dark:text-slate-300" },
  failed: { label: "تلاش ناموفق", cls: "border-rose-300 bg-rose-500/10 text-rose-600 dark:border-rose-500/40 dark:text-rose-300" },
  change: { label: "تغییر حساب", cls: "border-sky-300 bg-sky-500/10 text-sky-600 dark:border-sky-500/40 dark:text-sky-300" },
};

function LogsTab() {
  const [logs, setLogs] = useState<AuthLogRow[] | null>(null);

  const load = useCallback(() => {
    publicFetch<{ logs: AuthLogRow[] }>("/api/admin/logs")
      .then((r) => setLogs(r.logs))
      .catch(() => setLogs([]));
  }, []);

  useEffect(load, [load]);

  /* تاریخ + ساعت دقیق تهران */
  const faStamp = (iso: string) => {
    try {
      const key = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
      }).format(new Date(iso));
      const time = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hour12: false,
      }).format(new Date(iso));
      const [, jm, jd] = dateKeyToJalali(key);
      return `${toFaDigits(jd)} ${JALALI_MONTHS[jm - 1]} — ساعت ${toFaDigits(time)}`;
    } catch {
      return timeAgoFa(iso);
    }
  };

  return (
    <div className="rounded-3xl border bg-card p-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
            <LockKeyhole className="h-5 w-5" />
          </span>
          لاگ ورود و خروج پنل‌های مدیریتی
        </h3>
        <Button variant="outline" size="sm" onClick={load} className="rounded-xl">
          <RefreshCw className="h-3.5 w-3.5" />
          تازه‌سازی
        </Button>
      </div>
      <p className="mb-4 text-[11px] text-muted-foreground">
        ورود، خروج و تلاش‌های ناموفق «پنل ادمین»، «پنل حسابداری»، «پنل پزشک‌ها» و «پنل روانشناس‌ها» همین‌جا ثبت می‌شود — فقط شما (ادمین) این گزارش را می‌بینید و می‌توانید ورود و خروج همهٔ پنل‌ها را کنترل کنید.
      </p>
      {logs === null ? (
        <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
      ) : logs.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">هنوز رخدادی ثبت نشده است — پس از اولین ورود، این‌جا نمایش داده می‌شود.</p>
      ) : (
        <div className="max-h-[34rem] space-y-2 overflow-y-auto pl-1">
          {logs.map((l) => {
            const who = WHO_META[l.who] ?? { label: l.who, cls: "bg-secondary text-secondary-foreground" };
            const act = ACTION_META[l.action] ?? { label: l.action, cls: "" };
            return (
              <div key={l.id} className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-3.5">
                <span className={cn("rounded-lg px-2.5 py-1 text-[10px] font-black", who.cls)}>{who.label}</span>
                <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", act.cls)}>{act.label}</span>
                <div className="min-w-40 flex-1">
                  <p className="text-xs font-bold">{faStamp(l.at)}</p>
                  {l.detail && <p className="mt-0.5 text-[10px] text-muted-foreground">{l.detail}</p>}
                </div>
                {l.ip && (
                  <span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>
                    IP: {l.ip}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Pharmacy orders tab — سفارش‌های دارو
============================================================ */

interface OrderItemView {
  name: string;
  qty: number;
}

interface MedicineOrderView {
  id: string;
  code: string;
  items: OrderItemView[];
  otcItems: OrderItemView[];
  deliveryAddress: string;
  phone: string;
  note: string | null;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  statusNote: string | null;
  createdAt: string;
  /* فیش کارت به کارت — مورد ۲ */
  receiptStatus?: string;
  receiptName?: string | null;
  receiptSize?: number | null;
  /* شماره رسید فیش واریز — سفارش مستقل (اجباری) و ویزیت */
  receiptTracking?: string | null;
  record: { code: string; fullName: string } | null;
  /* سفارش مستقل دارو (فلو جدید سفارش دارو بدون ویزیت) */
  kind?: "direct";
  fullName?: string;
  age?: number;
  gender?: string;
  recipientType?: string;
  recipient?: {
    name: string | null;
    nationalId: string | null;
    phone: string | null;
    gender: string | null;
    insurance: string | null;
  } | null;
  hasPrescription?: boolean;
  prescriptionType?: string | null;
  prescriptionCode?: string | null;
  prescriptionFileName?: string | null;
  insuranceName?: string | null;
}

const ORDER_FLOW: { key: string; label: string; hint: string }[] = [
  { key: "reviewing", label: "بررسی", hint: "در حال تایید و بررسی داروخانه" },
  { key: "packing", label: "نسخه‌پیچی", hint: "تایید شد و در حال آماده‌سازی" },
  { key: "delivering", label: "پیک در مسیر", hint: "تحویل به پیک و ارسال" },
  { key: "delivered", label: "تحویل شد", hint: "اتمام فرایند و تحویل به بیمار" },
  { key: "cancelled", label: "لغو", hint: "لغو سفارش" },
];

const ORDER_STATUS_ORDER: Record<string, number> = { placed: 0, reviewing: 1, packing: 2, delivering: 3, delivered: 4, cancelled: 5 };

/** سفارش‌های در جریان که باید در لیست اصلی دیده شوند */
const ORDER_ACTIVE = ["placed", "reviewing", "packing", "delivering"];

/* ============================================================
   تغییر ۸ — اعلان فوری ادمین (سفارش دارو / سفارش داروخانه / پذیرش و ویزیت جدید / تماس آنلاین)
   long-poll روی /api/admin/activity-watch — به‌محض ثبت، زنگوله + صدا + toast + اعلان مرورگر
   ============================================================ */

interface AdminActivityEvent {
  type: "med_request" | "medicine_order" | "visit" | "online_session" | "counseling";
  id: string;
  code: string;
  name: string;
  status: string;
  at: string;
}

function describeActivityEvent(e: AdminActivityEvent): { title: string; detail: string; icon: "pill" | "cart" | "user" | "video" | "brain" } {
  if (e.type === "med_request")
    return { title: "سفارش داروی جدید ثبت شد", detail: `${e.name ?? "بیمار"} • کد ${e.code}`, icon: "pill" };
  if (e.type === "medicine_order")
    return { title: "سفارش دارو (پس از ویزیت) ثبت شد", detail: `${e.name ?? "بیمار"} • کد ${e.code}`, icon: "cart" };
  if (e.type === "visit") {
    const kind = e.status?.startsWith("online") ? "ویزیت آنلاین" : "پیش‌ویزیت حضوری";
    return { title: `پذیرش جدید — ${kind}`, detail: `${e.name ?? "بیمار"} • کد پیگیری ${e.code}`, icon: "user" };
  }
  if (e.type === "counseling")
    return { title: "درخواست مشاوره/روانکاوی جدید ثبت شد", detail: `${e.name ?? "کاربر"} • موضوع: ${e.code}`, icon: "brain" };
  return { title: "درخواست تماس آنلاین جدید", detail: `کد نشست ${e.code} • حالت ${e.name === "audio" ? "صوتی" : "تصویری"}`, icon: "video" };
}

function AdminActivityWatcher() {
  const [items, setItems] = useState<AdminActivityEvent[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState<string>("default");

  const notifyBrowser = (title: string, body: string) => {
    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body, icon: "/dr247-icon-192.png" });
      }
    } catch {
      /* اعلان مرورگر در دسترس نیست */
    }
  };

  useEffect(() => {
    try {
      setPerm(typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default");
    } catch {
      setPerm("default");
    }
    let stop = false;
    let version: string | null = null;
    const known = new Set<string>();
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const run = async () => {
      let first = true;
      while (!stop) {
        try {
          const r = await publicFetch<{ version: string; events: AdminActivityEvent[] }>(
            `/api/admin/activity-watch${version ? `?v=${encodeURIComponent(version)}` : ""}`
          );
          version = r.version;
          const evs = Array.isArray(r.events) ? r.events : [];
          if (first) {
            /* بار اول فقط ثبت می‌کنیم تا اعلان‌های قدیمی دوباره پخش نشوند */
            for (const e of evs) known.add(`${e.type}:${e.id}`);
            first = false;
            continue;
          }
          const fresh = evs.filter((e) => !known.has(`${e.type}:${e.id}`));
          if (fresh.length > 0) {
            for (const e of fresh) known.add(`${e.type}:${e.id}`);
            setItems((prev) => [...fresh, ...prev].slice(0, 25));
            setUnread((u) => u + fresh.length);
            try {
              unlockAudio();
              playNotify();
            } catch {}
            const d = describeActivityEvent(fresh[0]);
            toast.success(d.title, { description: d.detail, icon: "🔔" });
            notifyBrowser(d.title, d.detail);
          }
        } catch {
          await sleep(3000);
        }
      }
    };
    void run();
    return () => {
      stop = true;
    };
  }, []);

  const enableBrowserNotifications = async () => {
    try {
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p === "granted") toast.success("اعلان مرورگر فعال شد — حتی وقتی تب پنل باز است خبر می‌شوید");
    } catch {
      toast.error("اعلان مرورگر پشتیبانی نشد");
    }
  };

  const lastDesc = items[0] ? describeActivityEvent(items[0]) : null;

  return (
    <div className="mb-4 rounded-2xl border border-amber-300/50 bg-amber-500/[0.06] p-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title="فهرست رویدادهای لحظه‌ای"
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 transition-colors hover:bg-amber-500/25 dark:text-amber-300"
        >
          <BellRing className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow">
              {toFaDigits(unread)}
            </span>
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black">اعلان‌های لحظه‌ای — سفارش و ویزیت جدید</p>
          <p className="truncate text-[10.5px] text-muted-foreground">
            {lastDesc
              ? `${lastDesc.title} — ${lastDesc.detail}`
              : "منتظر سفارش یا ویزیت جدید… هر ثبت، همین‌جا با زنگ و صدا اطلاع می‌رسد"}
          </p>
        </div>
        {perm === "default" && (
          <Button size="sm" variant="outline" onClick={() => void enableBrowserNotifications()} className="rounded-full text-[10.5px] font-black">
            <BellRing className="h-3.5 w-3.5" />
            فعال‌سازی اعلان مرورگر
          </Button>
        )}
        {unread > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setUnread(0)} className="text-[10.5px] font-black text-muted-foreground">
            خوانده شد
          </Button>
        )}
      </div>
      {open && (
        <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto">
          {items.length === 0 ? (
            <p className="py-3 text-center text-[10.5px] text-muted-foreground">هنوز رویدادی ثبت نشده است</p>
          ) : (
            items.map((e, i) => {
              const d = describeActivityEvent(e);
              return (
                <div key={`${e.type}:${e.id}:${i}`} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      d.icon === "pill" && "bg-teal-500/15 text-teal-600 dark:text-teal-300",
                      d.icon === "cart" && "bg-amber-500/15 text-amber-600 dark:text-amber-300",
                      d.icon === "user" && "bg-sky-500/15 text-sky-600 dark:text-sky-300",
                      d.icon === "video" && "bg-violet-500/15 text-violet-600 dark:text-violet-300",
                      d.icon === "brain" && "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300"
                    )}
                  >
                    {d.icon === "pill" || d.icon === "cart" ? <Package className="h-4 w-4" /> : d.icon === "user" ? <Stethoscope className="h-4 w-4" /> : d.icon === "brain" ? <Brain className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-black leading-5">{d.title}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {d.detail} • {new Date(e.at).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- تنظیم شماره کارت + نام صاحب حساب دریافت هزینه ----------
   دو حساب کاملاً مستقل: کارت «ویزیت» (حساب مدیریت سایت) و کارت «داروخانه» (سفارش دارو).
   هر سرویس کارت بانکی اختصاصی خودش را دارد و مقادیر در دیتابیس رمزنگاری می‌شوند. */
function VisitCardSetting() {
  return (
    <div className="space-y-3">
      <CardConfigRow
        type="visit"
        title="کارت دریافت حق ویزیت — حساب مدیریت سایت"
        desc="در گام نخست پذیرش هوشمند (صفحه پرداخت) به بیمار نمایش داده می‌شود؛ بیمار رسید را می‌فرستد و شما در تب «تایید پرداخت‌ها» تایید می‌کنید."
      />
      <CardConfigRow
        type="pharmacy"
        title="کارت اختصاصی داروخانه — سفارش دارو"
        desc="در روش پرداخت «کارت به کارت» سفارش دارو (مستقل و بعد از ویزیت) به بیمار نمایش داده می‌شود؛ فیش سفارش در تب «سفارش دارو» بررسی و تایید می‌شود. کاملاً جدا از کارت ویزیت است."
      />
    </div>
  );
}

/* ============================================================
   تغییر ۵ — تعرفهٔ سرویس سفارش دارو (تومان) — تعیین توسط ادمین
   این مبلغ به‌عنوان «هزینهٔ سرویس» در فاکتور سفارش دارو محاسبه می‌شود
   و در صفحهٔ سفارش دارو هم به بیمار نمایش داده می‌شود.
   ============================================================ */
function MedOrderFeeSetting() {
  const [fee, setFee] = useState("");
  const [savedFee, setSavedFee] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    publicFetch<{ fee: number }>("/api/admin/med-order-fee")
      .then((r) => {
        setFee(r.fee ? formatToman(String(r.fee)) : "");
        setSavedFee(Number(r.fee) || null);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await publicFetch<{ fee: number }>("/api/admin/med-order-fee", {
        method: "PUT",
        body: JSON.stringify({ fee: parseToman(fee) }),
      });
      setSavedFee(res.fee);
      toast.success("تعرفهٔ سرویس سفارش دارو ثبت شد — در فاکتور بیمار و صفحه سفارش دارو اعمال می‌شود");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ثبت تعرفه");
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return null;
  return (
    <div className="rounded-3xl border border-teal-300/50 bg-teal-500/[0.05] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-300">
          <ReceiptText className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-40 flex-1">
          <p className="text-xs font-black">تعرفهٔ خدمات سایت — سرویس سفارش دارو (تومان)</p>
          <p className="mt-0.5 text-[10.5px] leading-5 text-muted-foreground">
            این مبلغ به‌عنوان «هزینهٔ سرویس سفارش دارو» در فاکتور بیمار محاسبه می‌شود و در صفحهٔ سفارش دارو هم نمایش داده می‌شود؛ هزینهٔ خود داروها جداگانه اعلام می‌شود. اگر خالی بماند، تعرفهٔ پیش‌فرض سامانه اعمال می‌شود.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2.5">
        <div className="min-w-52 flex-1">
          <Label className="mb-1 text-[10.5px] font-black">تعرفهٔ سرویس سفارش دارو (تومان)</Label>
          <TomanInput
            value={fee}
            onChange={setFee}
            ariaLabel="تعرفهٔ سرویس سفارش دارو به تومان"
            className="h-10 rounded-xl"
          />
        </div>
        <Button
          onClick={() => void save()}
          disabled={busy}
          className="btn-med h-10 rounded-xl text-xs font-black sm:px-6"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          ذخیره تعرفه
        </Button>
      </div>
      {savedFee != null && (
        <p className="mt-2 text-[10.5px] font-bold text-muted-foreground">
          تعرفهٔ فعلی: <span className="font-black text-teal-600 dark:text-teal-300">{toFaDigits(savedFee.toLocaleString("en-US"))} تومان</span>
        </p>
      )}
    </div>
  );
}

/** یک ردیف تنظیمات کارت — visit یا pharmacy */
function CardConfigRow({ type, title, desc }: { type: "visit" | "pharmacy"; title: string; desc: string }) {
  const [card, setCard] = useState("");
  const [holder, setHolder] = useState("");
  const [savedCard, setSavedCard] = useState("");
  const [savedHolder, setSavedHolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const url = `/api/admin/visit-pay-config?type=${type}`;

  useEffect(() => {
    publicFetch<{ cardNumber: string; holderName: string }>(url)
      .then((r) => {
        setCard(r.cardNumber ?? "");
        setHolder(r.holderName ?? "");
        setSavedCard(r.cardNumber ?? "");
        setSavedHolder(r.holderName ?? "");
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [url]);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await publicFetch<{ ok: boolean }>(url, {
        method: "PUT",
        body: JSON.stringify({ cardNumber: card, holderName: holder }),
      });
      setSavedCard(card);
      setSavedHolder(holder);
      toast.success(
        type === "visit"
          ? "کارت ویزیت ثبت شد و در صفحه پرداخت بیمار نمایش داده می‌شود"
          : "کارت داروخانه ثبت شد و در پرداخت سفارش دارو به بیمار نمایش داده می‌شود"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ثبت مشخصات کارت");
    } finally {
      setBusy(false);
    }
  };

  const dirty = card.trim() !== savedCard.trim() || holder.trim() !== savedHolder.trim();

  if (!loaded) return null;
  return (
    <div className={cn(
      "rounded-3xl border p-4",
      type === "visit" ? "border-amber-300/50 bg-amber-500/[0.05]" : "border-sky-300/50 bg-sky-500/[0.05]"
    )}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          type === "visit" ? "bg-amber-500/15 text-amber-600 dark:text-amber-300" : "bg-sky-500/15 text-sky-600 dark:text-sky-300"
        )}>
          <CreditCard className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-40 flex-1">
          <p className="text-xs font-black">{title}</p>
          <p className="mt-0.5 text-[10.5px] leading-5 text-muted-foreground">{desc}</p>
        </div>
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <div>
          <Label className="mb-1 text-[10.5px] font-black">شماره کارت</Label>
          <Input
            value={card}
            onChange={(e) => setCard(e.target.value.slice(0, 34))}
            placeholder="مثلاً: 6037-9975-XXXX-XXXX"
            className="h-10 rounded-xl text-sm font-black"
            style={{ direction: "ltr", textAlign: "center" }}
          />
        </div>
        <div>
          <Label className="mb-1 text-[10.5px] font-black">نام صاحب حساب</Label>
          <Input
            value={holder}
            onChange={(e) => setHolder(e.target.value.slice(0, 80))}
            placeholder={type === "visit" ? "مثلاً: درمانگاه دکتر ۲۴۷" : "مثلاً: داروخانه دکتر ۲۴۷"}
            className="h-10 rounded-xl text-sm font-black"
          />
        </div>
      </div>
      <Button
        onClick={() => void save()}
        disabled={busy || !dirty}
        className="btn-med mt-3 h-10 w-full rounded-xl text-xs font-black sm:w-auto sm:px-6"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        ذخیره و نمایش به بیمار
      </Button>
    </div>
  );
}

/* ============================================================
   تب «تایید پرداخت‌ها» — گیت پرداخت حق ویزیت (کارت‌به‌کارت)
   بیمار در گام نخست پذیرش، عکس رسید + شماره واریز می‌فرستد؛ ادمین همین‌جا
   رسید را می‌بیند (تصویر + شماره + مبلغ) و تایید یا رد می‌کند.
   به‌محض تایید، پاپ‌آپ برخط «فیش شما تایید شد» برای بیمار می‌رود و
   گیت شروع ویزیت (پزشک + ویزیت آنلاین) باز می‌شود.
   ============================================================ */

interface PayReceiptRecord {
  code: string;
  fullName: string;
  phone: string | null;
  visitKind: string;
  status: string;
  payStatus: string;
  payAmount: number | null;
  doctorName: string | null;
  expectedAmount: number | null;
}

interface PayReceiptView {
  id: string;
  recordId: string | null;
  tracking: string;
  fileName: string;
  fileMime: string;
  fileSize: number;
  amount: number | null;
  status: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  rejectNote: string | null;
  createdAt: string;
  record: PayReceiptRecord | null;
}

interface UnpaidRecordView {
  id: string;
  code: string;
  fullName: string;
  phone: string | null;
  visitKind: string;
  createdAt: string;
  expectedAmount: number | null;
  doctorName: string | null;
}

const PAY_FILTERS = [
  { key: "submitted", label: "در انتظار بررسی" },
  { key: "verified", label: "تاییدشده" },
  { key: "rejected", label: "ردشده" },
  { key: "all", label: "همه" },
] as const;

function PaymentsBadge() {
  const [count, setCount] = useState(0);
  const [pulse, setPulse] = useState(false);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    /* پایش لحظه‌ای فیش‌های در انتظار بررسی — long-poll مثل سفارش دارو */
    let stop = false;
    let v: string | null = null;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const run = async () => {
      while (!stop) {
        try {
          const url = `/api/admin/payments-watch${v ? `?v=${encodeURIComponent(v)}` : ""}`;
          const res = await publicFetch<{ version: string; pending: number }>(url);
          if (stop) return;
          v = res.version;
          if (res.pending >= 0) {
            if (lastRef.current !== null && res.pending > lastRef.current) {
              setPulse(true);
              setTimeout(() => setPulse(false), 2600);
            }
            lastRef.current = res.pending;
            setCount(res.pending);
          }
        } catch {
          await sleep(3000);
        }
      }
    };
    run();
    return () => {
      stop = true;
    };
  }, []);

  if (count === 0) return null;
  return (
    <motion.span
      animate={pulse ? { scale: [1, 1.5, 1, 1.25, 1] } : { scale: 1 }}
      transition={{ duration: 0.9 }}
      className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-md shadow-rose-500/40"
      title={`${count.toLocaleString("fa-IR")} فیش در انتظار بررسی`}
    >
      {toFaDigits(count)}
    </motion.span>
  );
}

function PaymentsTab() {
  const [receipts, setReceipts] = useState<PayReceiptView[] | null>(null);
  const [unpaidRecords, setUnpaidRecords] = useState<UnpaidRecordView[]>([]);
  const [filter, setFilter] = useState<(typeof PAY_FILTERS)[number]["key"]>("submitted");
  const [busyId, setBusyId] = useState("");
  const [rejectFor, setRejectFor] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  /* نمایش تصویر فیش — با blob و هدر نشست (سازگار با iframe پیش‌نمایش) */
  const [imgView, setImgView] = useState<{ receiptId: string; code: string; url: string | null } | null>(null);
  const seenPendingRef = useRef<number | null>(null);
  const soundUnlockedRef = useRef(false);

  const load = useCallback(() => {
    publicFetch<{ receipts: PayReceiptView[]; unpaidRecords: UnpaidRecordView[] }>("/api/admin/payments")
      .then((r) => {
        const pending = r.receipts.filter((x) => x.status === "submitted").length;
        /* اعلان لحظه‌ای فیش جدید: زنگ + صدای اعلان */
        if (seenPendingRef.current === null) {
          seenPendingRef.current = pending;
        } else if (pending > seenPendingRef.current) {
          unlockAudio();
          playNotify();
          toast.success("فیش واریزی جدید رسید — بررسی کنید", { icon: "💳" });
        }
        seenPendingRef.current = pending;
        setReceipts(r.receipts);
        setUnpaidRecords(r.unpaidRecords);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    /* پایش لحظه‌ای — به‌محض رسیدن فیش جدید یا تغییر وضعیت، لیست رفرش می‌شود */
    let stop = false;
    let v: string | null = null;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      while (!stop) {
        try {
          const url = `/api/admin/payments-watch${v ? `?v=${encodeURIComponent(v)}` : ""}`;
          const res = await publicFetch<{ version: string; pending: number }>(url);
          if (stop) return;
          if (res.version !== v) {
            v = res.version;
            load();
          }
        } catch {
          await sleep(3000);
        }
      }
    })();
    const t = setInterval(load, 30_000);
    const unlock = () => {
      if (!soundUnlockedRef.current) {
        unlockAudio();
        soundUnlockedRef.current = true;
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      stop = true;
      clearInterval(t);
      window.removeEventListener("pointerdown", unlock);
    };
  }, [load]);

  const act = async (payload: { receiptId?: string; recordId?: string; action: string; note?: string }, okMsg: string) => {
    if (busyId) return;
    setBusyId(payload.receiptId ?? payload.recordId ?? "");
    try {
      await postJSON("/api/admin/payments", payload);
      toast.success(okMsg);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ثبت تصمیم");
    } finally {
      setBusyId("");
    }
  };

  const openImage = async (r: PayReceiptView) => {
    const code = r.record?.code ?? "";
    setImgView({ receiptId: r.id, code, url: null });
    try {
      const url = `/api/payments/receipt-image?id=${encodeURIComponent(r.id)}&code=${encodeURIComponent(code)}`;
      const res = await fetch(url, { headers: authHeaders(url), cache: "no-store" });
      if (!res.ok) throw new Error("دسترسی به فیش ممکن نیست");
      const blob = await res.blob();
      setImgView((prev) => (prev && prev.receiptId === r.id ? { ...prev, url: URL.createObjectURL(blob) } : prev));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در نمایش فیش");
      setImgView(null);
    }
  };

  const filtered = (receipts ?? []).filter((r) => (filter === "all" ? true : r.status === filter));
  const pendingCount = (receipts ?? []).filter((r) => r.status === "submitted").length;

  const visitKindLabel = (k: string) => (k === "online" ? "ویزیت آنلاین" : "پیش‌ویزیت حضوری");
  const statusChip = (s: string) =>
    s === "verified"
      ? { label: "تایید شد", cls: "border-emerald-300/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" }
      : s === "rejected"
        ? { label: "رد شد", cls: "border-rose-300/60 bg-rose-500/10 text-rose-600 dark:text-rose-400" }
        : { label: "در انتظار بررسی", cls: "border-amber-300/60 bg-amber-500/10 text-amber-600 dark:text-amber-400" };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-primary/25 bg-primary/[0.04] p-4">
        <p className="flex items-center gap-2 text-xs font-bold leading-6 text-primary">
          <Wallet className="h-4 w-4 shrink-0" />
          روند کار: بیمار در گام نخست پذیرش، عکس رسید واریز + شماره رسید را می‌فرستد؛ فیش جدید همین‌جا با زنگ اعلان می‌رسد.
          پس از تطبیق با حساب بانکی، «تایید» بزنید — همان لحظه پاپ‌آپ برخط برای بیمار می‌رود و پزشک می‌تواند ویزیت را شروع کند.
          رسیدهای بدون مشکل پزشک را با دکمه «ثبت پرداخت دستی» تایید کنید (پرداخت نقدی/کارتخوان در پذیرش).
        </p>
      </div>

      {/* تنظیم شماره کارت + نام صاحب حساب — همان بخش موجود، اینجا هم برای دسترسی سریع */}
      <VisitCardSetting />

      {/* فیلتر وضعیت */}
      <div className="flex flex-wrap items-center gap-1.5">
        {PAY_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[11px] font-black transition-all",
              filter === f.key
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary"
            )}
          >
            {f.label}
            {f.key === "submitted" && pendingCount > 0 && (
              <span className="mr-1.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                {toFaDigits(pendingCount)}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* فهرست فیش‌ها */}
      {receipts === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary/30 bg-card/60 p-10 text-center">
          <Wallet className="mx-auto mb-3 h-10 w-10 text-primary/50" />
          <p className="font-bold">فیشی در این وضعیت نیست</p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            رسیدهای بیماران بعد از ثبت در گام پرداخت پذیرش، بلافاصله همین‌جا نمایش داده می‌شوند.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => {
            const chip = statusChip(r.status);
            return (
              <div
                key={r.id}
                className={cn(
                  "rounded-3xl border bg-card p-4 transition-colors",
                  r.status === "submitted" && "border-amber-300/50",
                  r.status === "verified" && "border-emerald-300/40",
                  r.status === "rejected" && "border-rose-300/40"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-black">{r.record?.fullName ?? "پرونده در حال تکمیل پذیرش"}</p>
                      <span className={cn("rounded-full border px-2 py-0.5 text-[9.5px] font-black", chip.cls)}>
                        {chip.label}
                      </span>
                    </div>
                    {r.record ? (
                      <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                        کد ویزیت: <span dir="ltr" className="font-black text-primary">{r.record.code}</span>
                        {" · "}
                        {visitKindLabel(r.record.visitKind)}
                        {r.record.doctorName ? ` · ${r.record.doctorName}` : ""}
                        {r.record.phone ? ` · ${toFaDigits(r.record.phone)}` : ""}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                        تا بیمار پذیرش را کامل کند، این فیش به پرونده وصل می‌شود.
                      </p>
                    )}
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] text-muted-foreground">{timeAgoFa(r.createdAt)}</p>
                    {r.record?.expectedAmount ? (
                      <p className="text-[10.5px] font-bold text-muted-foreground">
                        مبلغ اعلامی: {faToman(r.record.expectedAmount)}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-[1fr_auto]">
                  <div className="rounded-2xl border bg-secondary/40 px-3 py-2.5">
                    <p className="text-[9.5px] font-bold text-muted-foreground">شماره رسید واریز</p>
                    <p dir="ltr" className="mt-0.5 text-right font-mono text-sm font-black tracking-wider">
                      {r.tracking}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {r.fileName} · {toFaDigits(Math.max(1, Math.round(r.fileSize / 1024)))} کیلوبایت
                    </p>
                    {r.status === "verified" && r.verifiedAt && (
                      <p className="mt-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        تایید توسط {r.verifiedBy} · {timeAgoFa(r.verifiedAt)}
                      </p>
                    )}
                    {r.status === "rejected" && r.rejectNote && (
                      <p className="mt-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">دلیل رد: {r.rejectNote}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => void openImage(r)}
                      className="h-10 rounded-xl px-3 text-[11px] font-black"
                    >
                      <Eye className="h-4 w-4" />
                      دیدن عکس فیش
                    </Button>
                    {r.status === "submitted" && r.record && (
                      <>
                        <Button
                          disabled={busyId === r.id}
                          onClick={() => void act({ receiptId: r.id, action: "verify" }, "فیش تایید شد؛ پاپ‌آپ برخط برای بیمار ارسال شد و گیت ویزیت باز شد")}
                          className="btn-med h-10 rounded-xl px-3 text-[11px] font-black"
                        >
                          {busyId === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                          تایید
                        </Button>
                        <Button
                          variant="outline"
                          disabled={busyId === r.id}
                          onClick={() => {
                            setRejectFor(r.id);
                            setRejectNote("");
                          }}
                          className="h-10 rounded-xl border-rose-300 px-3 text-[11px] font-black text-rose-600 hover:bg-rose-500/10"
                        >
                          <XCircle className="h-4 w-4" />
                          رد
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* فرم رد کردن با دلیل */}
                {rejectFor === r.id && (
                  <div className="mt-3 rounded-2xl border border-rose-300/60 bg-rose-500/[0.05] p-3">
                    <Label className="mb-1 text-[10.5px] font-black">دلیل رد فیش (برای بیمار نمایش داده می‌شود)</Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        value={rejectNote}
                        onChange={(e) => setRejectNote(e.target.value.slice(0, 300))}
                        placeholder="مثلاً: مبلغ واریزی با تعرفه ویزیت همخوانی ندارد"
                        className="h-10 flex-1 rounded-xl text-xs font-bold"
                      />
                      <div className="flex gap-2">
                        <Button
                          disabled={busyId === r.id}
                          onClick={() => {
                            void act({ receiptId: r.id, action: "reject", note: rejectNote }, "فیش رد شد؛ دلیل برای بیمار ارسال شد");
                            setRejectFor(null);
                          }}
                          className="h-10 rounded-xl bg-rose-500 px-4 text-[11px] font-black text-white hover:bg-rose-600"
                        >
                          ثبت رد
                        </Button>
                        <Button variant="outline" onClick={() => setRejectFor(null)} className="h-10 rounded-xl px-4 text-[11px] font-black">
                          انصراف
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* پرونده‌های بدون تایید پرداخت — ثبت پرداخت دستی (نقدی/کارتخوان) */}
      {unpaidRecords.length > 0 && (
        <div className="rounded-3xl border border-slate-300/50 bg-slate-500/[0.04] p-4">
          <p className="flex items-center gap-2 text-xs font-black">
            <CreditCard className="h-4 w-4 text-slate-500" />
            پرونده‌های بدون تایید پرداخت ({toFaDigits(unpaidRecords.length)})
          </p>
          <p className="mt-1 text-[10.5px] leading-5 text-muted-foreground">
            اگر بیمار در پذیرش به‌صورت نقدی یا کارتخوان پرداخت کرده، با دکمه «ثبت پرداخت دستی» گیت ویزیتش را باز کنید.
          </p>
          <div className="mt-3 space-y-2">
            {unpaidRecords.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-black">{r.fullName}</p>
                  <p className="text-[10px] font-semibold text-muted-foreground">
                    <span dir="ltr" className="font-black text-primary">{r.code}</span>
                    {" · "}
                    {visitKindLabel(r.visitKind)}
                    {r.doctorName ? ` · ${r.doctorName}` : ""}
                    {r.expectedAmount ? ` · ${faToman(r.expectedAmount)}` : ""}
                    {" · "}
                    {timeAgoFa(r.createdAt)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === r.id}
                  onClick={() => void act({ recordId: r.id, action: "manual_verify" }, "پرداخت دستی ثبت شد؛ گیت ویزیت باز شد")}
                  className="h-9 rounded-full px-3 text-[11px] font-black"
                >
                  {busyId === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  ثبت پرداخت دستی
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* نمایش بزرگ عکس فیش */}
      <Dialog open={imgView !== null} onOpenChange={(v) => !v && setImgView(null)}>
        <DialogContent className="max-w-2xl">
          <DialogTitle className="text-sm font-black">عکس فیش واریزی</DialogTitle>
          {imgView?.url ? (
             
            <img src={imgView.url} alt="فیش واریزی بیمار" className="max-h-[65vh] w-full rounded-2xl border object-contain" />
          ) : (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PharmacyOrdersTab() {
  const [orders, setOrders] = useState<MedicineOrderView[] | null>(null);
  const [busyId, setBusyId] = useState("");
  /* اعلان لحظه‌ای سفارش جدید */
  const [newOrderFlash, setNewOrderFlash] = useState("");
  const seenIdsRef = useRef<Set<string> | null>(null);
  const soundUnlockedRef = useRef(false);

  /* واکشی سفارش‌های داروخانه (RX) + سفارش‌های مستقل دارو (MR) — ادغام در یک لیست */
  const load = useCallback(() => {
    Promise.all([
      publicFetch<{ orders: MedicineOrderView[] }>("/api/admin/pharmacy/orders").catch(() => ({ orders: [] as MedicineOrderView[] })),
      publicFetch<{ orders: MedicineOrderView[] }>("/api/admin/med-orders").catch(() => ({ orders: [] as MedicineOrderView[] })),
    ])
      .then(([rxRes, mrRes]) => {
        const incoming = [...rxRes.orders, ...mrRes.orders].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        /* اولین بار: فقط ثبت شناسه‌ها بدون صدا؛ بعد از آن: سفارش جدید = زنگ + فلش */
        if (seenIdsRef.current === null) {
          seenIdsRef.current = new Set(incoming.map((o) => o.id));
        } else {
          const fresh = incoming.filter((o) => !seenIdsRef.current!.has(o.id));
          if (fresh.length > 0) {
            for (const o of fresh) seenIdsRef.current!.add(o.id);
            unlockAudio();
            playNotify();
            toast.success(`سفارش جدید دارو رسید: ${fresh[0].code}`, { icon: "🔔" });
            setNewOrderFlash(fresh[0].id);
            setTimeout(() => setNewOrderFlash(""), 6000);
          }
        }
        setOrders(incoming);
      });
  }, []);

  useEffect(() => {
    load();
    /* مورد ۳: پایش لحظه‌ای — به‌محض رسیدن سفارش جدید یا تغییر وضعیت، لیست رفرش می‌شود */
    let stop = false;
    let v: string | null = null;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      while (!stop) {
        try {
          const url = `/api/admin/orders-watch${v ? `?v=${encodeURIComponent(v)}` : ""}`;
          const res = await publicFetch<{ version: string; active: number }>(url);
          if (stop) return;
          if (res.version !== v) {
            v = res.version;
            load();
          }
        } catch {
          await sleep(3000);
        }
      }
    })();
    /* شبکه پشتیبان: هر ۳۰ ثانیه رفرش کامل */
    const t = setInterval(load, 30_000);
    const unlock = () => {
      if (!soundUnlockedRef.current) {
        unlockAudio();
        soundUnlockedRef.current = true;
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      stop = true;
      clearInterval(t);
      window.removeEventListener("pointerdown", unlock);
    };
  }, [load]);

  const update = async (o: MedicineOrderView, patch: { status?: string; paymentStatus?: string; statusNote?: string }) => {
    if (busyId) return;
    setBusyId(o.id);
    try {
      /* نکته: تغییر وضعیت باید PATCH باشد — قبلاً POST فرستاده می‌شد و خطای ۴۰۵ می‌داد */
      const url = o.kind === "direct" ? "/api/admin/med-orders" : "/api/admin/pharmacy/orders";
      const res = await patchJSON<{ order: MedicineOrderView }>(url, { id: o.id, ...patch });
      setOrders((prev) => (prev ? prev.map((x) => (x.id === res.order.id ? res.order : x)) : prev));
      toast.success(res.order.status === "cancelled" ? "سفارش لغو شد" : "وضعیت سفارش به‌روزرسانی شد و به بیمار نمایش داده می‌شود");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در به‌روزرسانی سفارش");
    } finally {
      setBusyId("");
    }
  };

  /* مورد ۴: جداسازی سفارش‌های در جریان از بایگانی */
  const activeOrders = (orders ?? []).filter((o) => ORDER_ACTIVE.includes(o.status));
  const historyOrders = (orders ?? [])
    .filter((o) => !ORDER_ACTIVE.includes(o.status))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-primary/25 bg-primary/[0.04] p-4">
        <p className="flex items-center gap-2 text-xs font-bold leading-6 text-primary">
          <Package className="h-4 w-4" />
          بستر داروخانه آنلاین: سفارش‌های بیمار به‌صورت لحظه‌ای همین‌جا می‌رسند (زنگ اعلان + دایره قرمز روی تب).
          با دکمه‌های «بررسی ← نسخه‌پیچی ← پیک در مسیر ← تحویل شد» روند سفارش را جلو ببر؛ هر تغییر همان لحظه
          در صفحه پیگیری بیمار با نوار پیشرفت رنگی نمایش داده می‌شود.
        </p>
      </div>

      {/* تنظیم شماره کارت + نام صاحب حساب دریافت هزینه — نمایش به بیمار در گام پرداخت و سفارش دارو */}
      <VisitCardSetting />

      {/* تغییر ۵: تعرفهٔ سرویس سفارش دارو — تعیین توسط ادمین */}
      <MedOrderFeeSetting />

      {orders === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary/30 bg-card/60 p-10 text-center">
          <Pill className="mx-auto mb-3 h-10 w-10 text-primary/50" />
          <p className="font-bold">هنوز سفارشی ثبت نشده است</p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            سفارش‌های ویزیت (RX) و سفارش‌های مستقل دارو (MR) بعد از ثبت، همین‌جا نمایش داده می‌شوند.
          </p>
        </div>
      ) : (
        <>
          {/*
            مورد ۴ خواسته کاربر: سفارش‌های لغو‌شده و تحویل‌شده از لیست جاری خارج و
            به «سابقه سفارش‌ها» در انتهای همین صفحه منتقل می‌شوند تا فقط سفارش‌های
            واقعاً در جریان این‌جا دیده شوند.
          */}
          {activeOrders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-primary/30 bg-card/60 p-10 text-center">
              <Package className="mx-auto mb-3 h-10 w-10 text-primary/40" />
              <p className="font-bold">سفارش در جریانی وجود ندارد</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                سفارش‌های تحویل‌شده و لغو‌شده در «سابقه سفارش‌ها» پایین همین صفحه نگهداری می‌شوند.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeOrders.map((o) => (
                <OrderCard
                  key={o.id}
                  o={o}
                  isNew={newOrderFlash === o.id}
                  busyId={busyId}
                  onStatus={(s) => void update(o, { status: s })}
                  onPay={() => void update(o, { paymentStatus: "paid" })}
                  past={false}
                />
              ))}
            </div>
          )}

          {historyOrders.length > 0 && (
            <OrderHistory orders={historyOrders} />
          )}
        </>
      )}
    </div>
  );
}

/* ---------- کارت سفارش دارو (جاری یا سابقه) ---------- */

/** نشان «این دارو چطور سفارش داده شده؟» — از طریق ویزیت یا سفارش مستقل دارو */
function OrderSourceBadge({ o }: { o: MedicineOrderView }) {
  const meta =
    o.kind === "direct"
      ? o.hasPrescription
        ? o.prescriptionType === "electronic"
          ? { label: "سفارش مستقل — با نسخه الکترونیک", cls: "border-amber-300 bg-amber-500/10 text-amber-700 dark:text-amber-300" }
          : { label: "سفارش مستقل — با نسخه کاغذی", cls: "border-orange-300 bg-orange-500/10 text-orange-700 dark:text-orange-300" }
        : { label: "فقط سفارش دارو — بدون نسخه", cls: "border-sky-300 bg-sky-500/10 text-sky-700 dark:text-sky-300" }
      : { label: "سفارش پس از ویزیت — از روی نسخه پزشک", cls: "border-violet-300 bg-violet-500/10 text-violet-700 dark:text-violet-300" };
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${meta.cls}`} title="نحوه سفارش این دارو">
      {meta.label}
    </span>
  );
}

function OrderCard({
  o,
  isNew,
  busyId,
  onStatus,
  onPay,
  past,
}: {
  o: MedicineOrderView;
  isNew: boolean;
  busyId: string;
  onStatus: (status: string) => void;
  onPay: () => void;
  past: boolean;
}) {
  const step = ORDER_STATUS_ORDER[o.status] ?? 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={isNew ? { opacity: [0.4, 1, 0.75, 1], scale: [1, 1.02, 1] } : { opacity: 1, y: 0 }}
      transition={isNew ? { duration: 1.4, repeat: 2 } : { duration: 0.3 }}
      className={cn(
        "relative rounded-3xl border bg-card p-5 transition-colors duration-500",
        isNew && "border-amber-400 shadow-xl shadow-amber-500/20",
        past && "opacity-80"
      )}
    >
      {isNew && (
        <span className="absolute -top-2.5 right-5 flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-[10px] font-black text-white shadow-lg">
          <Bell className="h-3 w-3 animate-pulse" />
          سفارش جدید!
        </span>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-black" style={{ direction: "ltr" }}>
            {o.code}
          </span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${ORDER_STATUS_CLASSES[o.status] ?? ""}`}>
            {ORDER_STATUS_LABELS[o.status] ?? o.status}
          </span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${
            o.paymentStatus === "paid"
              ? "border-emerald-300 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
              : "border-amber-300 bg-amber-500/10 text-amber-600 dark:text-amber-300"
          }`}>
            {o.paymentStatus === "paid" ? "پرداخت شده" : "پرداخت نشده"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderSourceBadge o={o} />
          <span className="text-[10px] text-muted-foreground">
            {o.kind === "direct"
              ? <>سفارش‌دهنده: {o.fullName ?? "—"} • گیرنده: {o.recipientType === "other" ? o.recipient?.name ?? "—" : "خودش"}</>
              : <>ویزیت: {o.record?.code ?? "—"} • {o.record?.fullName ?? "—"}</>}
          </span>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {/* اقلام — یا از نسخه پزشک یا لیست دستی سفارش مستقل */}
        <div className="rounded-2xl border border-primary/25 bg-primary/[0.03] p-3">
          {o.items.length > 0 ? (
            <>
              <p className="mb-1.5 text-[10px] font-black text-muted-foreground">
                {o.kind === "direct" ? "اقلام سفارش مستقل" : "اقلام نسخه پزشک"} ({o.items.length.toLocaleString("fa-IR")} قلم)
              </p>
              <ul className="space-y-1">
                {o.items.slice(0, 8).map((it, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-1.5 text-xs">
                    <Pill className="h-3 w-3 text-primary/70" />
                    {it.name}
                    {(it as OrderItemView & { type?: string }).type && (
                      <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-black text-primary">
                        {(it as OrderItemView & { type?: string }).type}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-muted-foreground">× {toFaDigits((it as OrderItemView & { type?: string }).qty ?? 1)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : o.kind === "direct" && o.hasPrescription ? (
            <>
              <p className="mb-1.5 text-[10px] font-black text-muted-foreground">اقلام از روی نسخه بیمار تهیه شود</p>
              {o.prescriptionType === "electronic" ? (
                <p className="text-xs leading-6">
                  نسخه الکترونیک — کد رهگیری نسخه: <b style={{ direction: "ltr" }}>{o.prescriptionCode}</b>
                </p>
              ) : (
                <div className="text-xs leading-6">
                  <p>نسخه کاغذی — فایل بارگذاری‌شده: {o.prescriptionFileName ?? "—"}</p>
                  <a
                    href={`/api/admin/med-orders/file?id=${o.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/10 px-3 py-1.5 text-[11px] font-black text-amber-700 transition-colors hover:bg-amber-500 hover:text-white dark:text-amber-300"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    مشاهده فایل نسخه
                  </a>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-muted-foreground">قلمی ثبت نشده است.</p>
          )}
        </div>
        <div className="rounded-2xl border bg-secondary/40 p-3 text-xs leading-6">
          <p className="mb-1.5 text-[10px] font-black text-muted-foreground">تحویل و پرداخت</p>
          <p>نشانی: {o.deliveryAddress}</p>
          <p>موبایل: <span style={{ direction: "ltr" }}>{o.phone}</span></p>
          {o.kind === "direct" && o.recipientType === "other" && o.recipient && (
            <p className="text-[11px]">
              گیرنده: {o.recipient.name} • کد ملی: <span style={{ direction: "ltr" }}>{toFaDigits(o.recipient.nationalId ?? "—")}</span>
              {o.recipient.phone && <> • همراه گیرنده: <span style={{ direction: "ltr" }}>{o.recipient.phone}</span></>}
              {o.recipient.insurance && <> • بیمه گیرنده: {o.recipient.insurance}</>}
            </p>
          )}
          {o.kind === "direct" && o.insuranceName && <p>بیمه سفارش‌دهنده: {o.insuranceName}</p>}
          {/* مورد ۲: برچسب روش پرداخت — فقط دو روش: کارتخوان در محل، کارت به کارت */}
          <p className="flex flex-wrap items-center gap-1.5">
            روش پرداخت: <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-black text-primary">{paymentMethodLabel(o.paymentMethod)}</span>
            {(o.paymentMethod === "card" || o.paymentMethod === "online") && o.receiptStatus === "uploaded" && (
              <a
                /* فیش سفارش مستقل (PH) از مسیر مخصوص خودش؛ فیش سفارش ویزیت (RX) از مسیر داروخانه */
                href={o.kind === "direct" ? `/api/admin/med-orders/file?id=${o.id}&kind=receipt` : `/api/admin/pharmacy/receipt?id=${o.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/60 bg-amber-500/10 px-2 py-0.5 text-[10px] font-black text-amber-700 transition-colors hover:bg-amber-500 hover:text-white dark:text-amber-300"
              >
                <Eye className="h-3 w-3" />
                مشاهده فیش واریز بیمار
              </a>
            )}
            {o.kind === "direct" && o.receiptTracking && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2 py-0.5 text-[10px] font-black text-muted-foreground">
                شماره رسید: <span style={{ direction: "ltr" }}>{toFaDigits(o.receiptTracking)}</span>
              </span>
            )}
          </p>
          {o.note && <p className="text-muted-foreground">توضیح بیمار: {o.note}</p>}
          {o.statusNote && <p className="text-muted-foreground">یادداشت شما: {o.statusNote}</p>}
        </div>
      </div>

      {/* اقلام متفرقه (OTC) — درخواست شخصی بیمار؛ جدای از نسخه */}
      {o.otcItems.length > 0 && (
        <div className="mt-3 rounded-2xl border border-dashed border-amber-400/60 bg-amber-500/[0.07] p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black text-amber-700 dark:text-amber-300">
            <ShoppingBasket className="h-3.5 w-3.5" />
            داروهای متفرقه (OTC) — درخواست شخصی بیمار است و «جزو نسخه نیست»؛ جدا از اقلام نسخه ارسال شود.
          </p>
          <ul className="space-y-1">
            {o.otcItems.map((it, i) => (
              <li key={i} className="flex items-center gap-1.5 text-xs text-amber-800 dark:text-amber-200">
                <ShoppingBasket className="h-3 w-3 text-amber-600/70" />
                <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black">OTC</span>
                {it.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* دکمه‌های روند — فقط برای سفارش‌های در جریان؛ سابقه فقط خواندنی است */}
      {!past && (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {ORDER_FLOW.map((s) => {
              const target = ORDER_STATUS_ORDER[s.key];
              /* فقط حرکت رو به جلو + لغو؛ برگشت به عقب نیست تا روند بیمار خراب نشود */
              const allowed = s.key === "cancelled" ? o.status !== "delivered" : target === step + 1;
              return (
                <Button
                  key={s.key}
                  size="sm"
                  variant={o.status === s.key ? "default" : "outline"}
                  disabled={busyId === o.id || o.status === s.key || o.status === "delivered" || !allowed}
                  title={s.hint}
                  onClick={() => onStatus(s.key)}
                  className={cn(
                    "rounded-full",
                    o.status === s.key
                      ? "btn-med"
                      : s.key === "cancelled"
                        ? "border-rose-300 text-rose-500 hover:bg-rose-500/10"
                        : "border-primary/30 hover:bg-primary/10"
                  )}
                >
                  {busyId === o.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  {s.label}
                </Button>
              );
            })}
            <Button
              size="sm"
              variant="outline"
              disabled={busyId === o.id || o.paymentStatus === "paid" || o.status === "cancelled"}
              onClick={onPay}
              className="rounded-full border-emerald-400/50 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-300"
            >
              <Check className="h-3.5 w-3.5" />
              ثبت پرداخت
            </Button>
          </div>
          <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
            هر تغییری که این‌جا بدهی، همین لحظه در صفحه «پیگیری پرونده» بیمار با نوار پیشرفت رنگی نمایش داده می‌شود.
          </p>
        </>
      )}
    </motion.div>
  );
}

/* ---------- سابقه سفارش‌ها (تحویل‌شده و لغو‌شده) — مورد ۴ ---------- */

function OrderHistory({ orders }: { orders: MedicineOrderView[] }) {
  const [open, setOpen] = useState(false);
  /* مورد ۴: کلیک روی هر سفارش (نام بیمار) = نمایش ریز کامل سفارش به ادمین */
  const [detail, setDetail] = useState<MedicineOrderView | null>(null);
  return (
    <div className="rounded-3xl border border-dashed bg-card/50">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 p-4 text-right"
        aria-expanded={open}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
          <Archive className="h-5 w-5" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-black">سابقه سفارش‌ها</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">
            سفارش‌های تحویل‌شده و لغو‌شده ({orders.length.toLocaleString("fa-IR")} مورد) — با کلیک روی هر مورد، ریز کامل سفارش نمایش داده می‌شود
          </span>
        </span>
        <span className={cn("rounded-full bg-secondary px-3 py-1.5 text-[11px] font-black text-muted-foreground transition-transform duration-300", open && "rotate-180")}>
          {open ? "بستن" : "مشاهده"}
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="max-h-[30rem] space-y-2.5 overflow-y-auto border-t p-4 pl-1">
              {orders.map((o, idx) => (
                <motion.button
                  key={o.id}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(idx * 0.03, 0.5), type: "spring", stiffness: 260, damping: 22 }}
                  whileHover={{ y: -3, scale: 1.008 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => setDetail(o)}
                  className="group relative flex w-full flex-wrap items-center gap-3 overflow-hidden rounded-2xl border bg-card p-3.5 text-right shadow-sm transition-[box-shadow,border-color] duration-300 hover:border-primary/60 hover:shadow-lg hover:shadow-primary/15"
                  title="نمایش ریز کامل سفارش"
                >
                  {/* درخشش عبوری نرم روی هاور — مورد ۱۵ */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 -right-1/3 w-1/3 -skew-x-12 bg-gradient-to-l from-transparent via-primary/10 to-transparent opacity-0 transition-all duration-700 ease-out group-hover:right-[110%] group-hover:opacity-100"
                  />
                  <motion.span
                    whileHover={{ rotate: o.status === "cancelled" ? 0 : 10 }}
                    transition={{ type: "spring", stiffness: 300, damping: 15 }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/70 text-muted-foreground transition-colors duration-300 group-hover:bg-primary/15 group-hover:text-primary"
                  >
                    {o.status === "cancelled" ? <XCircle className="h-4.5 w-4.5 text-rose-400" /> : <PackageCheck className="h-4.5 w-4.5 text-emerald-500" />}
                  </motion.span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span style={{ direction: "ltr" }}>{o.code}</span>
                      {" • "}
                      <span className="underline decoration-dotted underline-offset-4">
                        {o.kind === "direct" ? o.fullName ?? "—" : o.record?.fullName ?? "—"}
                      </span>
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {o.items.length.toLocaleString("fa-IR")} قلم دارو
                      {o.otcItems.length > 0 && <> + {o.otcItems.length.toLocaleString("fa-IR")} قلم OTC</>}
                      {" • "}
                      {timeAgoFa(o.createdAt)}
                      {" • کلیک = ریز سفارش"}
                    </p>
                  </div>
                  <OrderSourceBadge o={o} />
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${ORDER_STATUS_CLASSES[o.status] ?? ""}`}>
                    {ORDER_STATUS_LABELS[o.status] ?? o.status}
                  </span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* دیالوگ ریز سفارش — مورد ۴ */}
      <Dialog open={Boolean(detail)} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-2xl" dir="rtl">
          <DialogTitle className="flex items-center gap-2 text-sm font-black">
            <PackageCheck className="h-4.5 w-4.5 text-emerald-500" />
            ریز سفارش {detail?.code} — {detail ? (detail.kind === "direct" ? detail.fullName ?? "—" : detail.record?.fullName ?? "—") : ""}
          </DialogTitle>
          {detail && (
            <OrderCard o={detail} isNew={false} busyId="" onStatus={() => {}} onPay={() => {}} past />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   مورد ۱۸ — فاکتورساز ادمین: صدور فاکتور برای بیمار
   ادمین نام/کدملی/بیمه + ردیف خدمات با مبلغ قابل ویرایش ثبت می‌کند؛
   خروجی: PDF روی سربرگ رسمی سایت + نمایش تحت وب.
============================================================ */

interface ClinicInvoiceItemView {
  title: string;
  qty: number;
  unitPrice: number;
  total: number;
}

interface ClinicInvoiceView {
  id: number;
  code: string;
  patientName: string;
  phone: string | null;
  nationalId: string | null;
  insurance: string | null;
  items: ClinicInvoiceItemView[];
  note: string | null;
  totalAmount: number;
  pdfSize?: number | null;
  createdAt: string;
}

const EMPTY_SERVICE = { title: "", qty: 1, unitPrice: 0 };

function InvoicesTab() {
  const [patientName, setPatientName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [insurance, setInsurance] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState([{ ...EMPTY_SERVICE }]);
  const [busy, setBusy] = useState(false);
  const [invoices, setInvoices] = useState<ClinicInvoiceView[] | null>(null);
  const [previewId, setPreviewId] = useState<number | null>(null);

  const load = useCallback(() => {
    publicFetch<{ invoices: ClinicInvoiceView[] }>("/api/admin/invoices")
      .then((r) => setInvoices(r.invoices))
      .catch(() => setInvoices([]));
  }, []);

  useEffect(load, [load]);

  const total = items.reduce((a, b) => a + (Number(b.qty) || 0) * (Number(b.unitPrice) || 0), 0);

  const patchItem = (i: number, patch: Partial<typeof EMPTY_SERVICE>) => {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  };

  const issue = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await postJSON<{ invoice: ClinicInvoiceView }>("/api/admin/invoices", {
        patientName,
        nationalId,
        insurance,
        phone,
        note,
        items: items
          .filter((it) => it.title.trim())
          .map((it) => ({ title: it.title.trim(), qty: Number(it.qty) || 1, unitPrice: Number(it.unitPrice) || 0 })),
      });
      toast.success(`فاکتور ${res.invoice.code} صادر شد — PDF روی سربرگ رسمی آماده دانلود است`);
      /* فرم برای فاکتور بعدی خالی می‌شود */
      setPatientName("");
      setNationalId("");
      setInsurance("");
      setPhone("");
      setNote("");
      setItems([{ ...EMPTY_SERVICE }]);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در صدور فاکتور");
    } finally {
      setBusy(false);
    }
  };

  const removeInvoice = async (inv: ClinicInvoiceView) => {
    if (!confirm(`حذف فاکتور ${inv.code}؟`)) return;
    try {
      await publicFetch(`/api/admin/invoices/${inv.id}`, { method: "DELETE" });
      toast.success("فاکتور حذف شد");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در حذف فاکتور");
    }
  };

  const nationalIdValid = !nationalId || /^\d{10}$/.test(nationalId);
  const canIssue =
    patientName.trim().length >= 3 &&
    nationalIdValid &&
    items.some((it) => it.title.trim().length >= 2) &&
    !busy;

  return (
    <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
      {/* ---- فرم صدور فاکتور ---- */}
      <div className="h-fit rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <ReceiptText className="h-5 w-5" />
          </span>
          صدور فاکتور جدید برای بیمار
        </h3>
        <p className="mb-4 text-[11px] leading-5 text-muted-foreground">
          مشخصات بیمار و ردیف خدمات را ثبت کن؛ خروجی PDF روی سربرگ رسمی سایت صادر می‌شود.
        </p>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label>نام و نام خانوادگی بیمار *</Label>
            <Input value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="مثلاً: زهرا محمدی" className="h-11 rounded-xl" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>کد ملی</Label>
              <Input
                value={nationalId}
                onChange={(e) => setNationalId(toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 10))}
                placeholder="۱۰ رقم"
                inputMode="numeric"
                className="h-11 rounded-xl"
              />
              {nationalId.length > 0 && !nationalIdValid && (
                <p className="text-[10px] font-bold text-rose-500">کد ملی باید دقیقاً ۱۰ رقم باشد</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>شماره تماس</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 11))}
                placeholder="09xxxxxxxxx"
                inputMode="tel"
                className="h-11 rounded-xl"
                style={{ direction: "ltr", textAlign: "left" }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>بیمه</Label>
            <Input value={insurance} onChange={(e) => setInsurance(e.target.value.slice(0, 60))} placeholder="مثلاً: تامین اجتماعی / بدون بیمه" className="h-11 rounded-xl" />
          </div>

          {/* ردیف خدمات — مبلغ قابل ویرایش توسط ادمین */}
          <div className="space-y-2 rounded-2xl border border-dashed border-emerald-400/50 bg-emerald-500/[0.04] p-3">
            <p className="flex items-center gap-1.5 text-xs font-black text-emerald-700 dark:text-emerald-300">
              <Plus className="h-4 w-4" />
              خدمات ارائه شده (مبلغ هر ردیف قابل ویرایش است)
            </p>
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-[1fr_64px_110px_36px] items-center gap-1.5">
                <Input
                  value={it.title}
                  onChange={(e) => patchItem(i, { title: e.target.value })}
                  placeholder={`شرح خدمت ${(i + 1).toLocaleString("fa-IR")}`}
                  className="h-10 rounded-xl text-xs"
                />
                <Input
                  value={String(it.qty)}
                  onChange={(e) => patchItem(i, { qty: Math.min(999, Math.max(1, Number(toLatinDigits(e.target.value).replace(/\D/g, "")) || 1)) })}
                  inputMode="numeric"
                  title="تعداد"
                  className="h-10 rounded-xl px-2 text-center text-xs"
                />
                <Input
                  value={it.unitPrice ? String(it.unitPrice) : ""}
                  onChange={(e) => patchItem(i, { unitPrice: Math.min(9_999_999_999, Math.max(0, Number(toLatinDigits(e.target.value).replace(/\D/g, "")) || 0)) })}
                  inputMode="numeric"
                  placeholder="مبلغ (تومان)"
                  title="مبلغ واحد به تومان"
                  className="h-10 rounded-xl px-2 text-center text-xs"
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : [{ ...EMPTY_SERVICE }]))}
                  className="flex h-10 w-9 items-center justify-center rounded-xl text-rose-500 transition-colors hover:bg-rose-500/10"
                  aria-label="حذف ردیف"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setItems((prev) => [...prev, { ...EMPTY_SERVICE }])}
                className="rounded-full border-primary/30 text-xs font-black hover:bg-primary/10"
              >
                <Plus className="h-3.5 w-3.5" />
                افزودن ردیف
              </Button>
              <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                جمع کل: {faToman(total)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>یادداشت پایین فاکتور (اختیاری)</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 800))} placeholder="مثلاً: بابت خدمات آبان ماه ۱۴۰۴" className="min-h-16 rounded-xl" />
          </div>

          <Button onClick={() => void issue()} disabled={!canIssue} className="btn-med h-12 w-full rounded-xl text-sm font-black">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ReceiptText className="h-5 w-5" />}
            صدور فاکتور + خروجی PDF
          </Button>
        </div>
      </div>

      {/* ---- فهرست فاکتورهای صادرشده ---- */}
      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-black">
          <FileDown className="h-4.5 w-4.5 text-primary" />
          فاکتورهای صادرشده ({(invoices?.length ?? 0).toLocaleString("fa-IR")} فاکتور)
        </h3>
        {invoices === null ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : invoices.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-primary/30 bg-card/60 p-10 text-center">
            <ReceiptText className="mx-auto mb-3 h-10 w-10 text-primary/40" />
            <p className="font-bold">هنوز فاکتوری صادر نشده است</p>
            <p className="mt-1.5 text-xs text-muted-foreground">اولین فاکتور را از فرم سمت راست صادر کن؛ خروجی PDF روی سربرگ رسمی آماده می‌شود.</p>
          </div>
        ) : (
          invoices.map((inv) => (
            <motion.div
              key={inv.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-black" style={{ direction: "ltr" }}>
                    {inv.code}
                  </span>
                  <span className="text-sm font-black">{inv.patientName}</span>
                  {inv.nationalId && (
                    <span className="text-[10px] font-bold text-muted-foreground" style={{ direction: "ltr" }}>
                      کد ملی: {toFaDigits(inv.nationalId)}
                    </span>
                  )}
                  {inv.insurance && (
                    <span className="rounded-full border border-sky-300 bg-sky-500/10 px-2 py-0.5 text-[10px] font-black text-sky-700 dark:text-sky-300">
                      بیمه: {inv.insurance}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setPreviewId(inv.id)} className="h-8 rounded-full border-primary/30 px-3 text-[11px] font-black hover:bg-primary/10">
                    <Eye className="h-3.5 w-3.5" />
                    نمایش وب
                  </Button>
                  <a href={`/api/admin/invoices/${inv.id}/pdf`} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline" className="h-8 rounded-full border-emerald-400/50 px-3 text-[11px] font-black text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-300">
                      <Eye className="h-3.5 w-3.5" />
                      نمایش PDF
                    </Button>
                  </a>
                  <a href={`/api/admin/invoices/${inv.id}/pdf?download=1`}>
                    <Button size="sm" className="btn-med h-8 rounded-full px-3 text-[11px] font-black">
                      <FileDown className="h-3.5 w-3.5" />
                      دانلود PDF
                    </Button>
                  </a>
                  <button
                    onClick={() => void removeInvoice(inv)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-rose-500 transition-colors hover:bg-rose-500/10"
                    aria-label={`حذف ${inv.code}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>
                  {inv.items.length.toLocaleString("fa-IR")} ردیف خدمت • {timeAgoFa(inv.createdAt)}
                </span>
                <span className="text-sm font-black text-emerald-700 dark:text-emerald-300">جمع: {faToman(inv.totalAmount)}</span>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* نمایش تحت وب فاکتور روی سربرگ رسمی */}
      <Dialog open={previewId !== null} onOpenChange={(v) => !v && setPreviewId(null)}>
        <DialogContent className="h-[92vh] max-w-3xl overflow-hidden rounded-3xl p-3 sm:p-4" dir="rtl">
          <DialogTitle className="flex items-center justify-between gap-2 px-1 pb-2 text-sm font-black">
            نمایش فاکتور روی سربرگ رسمی
            <a href={previewId ? `/api/admin/invoices/${previewId}/html` : "#"} target="_blank" rel="noreferrer" className="text-xs font-bold text-primary hover:underline">
              باز کردن در تب جدید ↗
            </a>
          </DialogTitle>
          {previewId !== null && (
            <iframe
              src={`/api/admin/invoices/${previewId}/html`}
              title="نمایش فاکتور"
              className="h-[calc(92vh-5.5rem)] w-full rounded-2xl border bg-white"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   مورد ۱۷/۱۸ — خدمات پرستاری در منزل (پنل ادمین)
   فرم‌های ثبت‌شده از سه صفحه خدمت اینجا با نوتیفیکیشن می‌آیند؛
   ادمین وضعیت هر درخواست را کنترل می‌کند. پیگیری نهایی تلفنی است.
============================================================ */

interface NursingRequestView {
  id: string;
  service: string;
  serviceFa: string;
  name: string;
  phone: string;
  address: string;
  note: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

const NURSING_STATUS_LABELS: Record<string, string> = {
  new: "جدید",
  in_progress: "در جریان",
  done: "انجام شد",
  cancelled: "لغو شده",
};

const NURSING_STATUS_CLASSES: Record<string, string> = {
  new: "border-sky-400/60 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  in_progress: "border-amber-400/60 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  done: "border-emerald-400/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  cancelled: "border-slate-400/60 bg-slate-500/10 text-muted-foreground",
};

/** نشان «درخواست جدید» روی تب خدمات پرستاری — هر ۱۵ ثانیه چک می‌شود */
function NursingBadge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const tick = () => {
      publicFetch<{ counts?: { new?: number } }>("/api/admin/nursing")
        .then((r) => setCount(r.counts?.new ?? 0))
        .catch(() => {});
    };
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);
  if (count <= 0) return null;
  return (
    <motion.span
      animate={{ scale: [1, 1.15, 1] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      className="count-badge absolute -top-1.5 left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white shadow-lg shadow-rose-500/40"
    >
      {toFaDigits(count)}
    </motion.span>
  );
}

function NursingTab() {
  const [requests, setRequests] = useState<NursingRequestView[] | null>(null);
  const [counts, setCounts] = useState<{ all: number; new: number; inProgress: number; done: number; cancelled: number } | null>(null);
  const [busyId, setBusyId] = useState("");
  const [filter, setFilter] = useState<"all" | "new" | "in_progress" | "done" | "cancelled">("all");
  /* مورد ۱۸ — با کلیک روی هر پرونده، ریز جزئیات کامل در پنجره جدا نشان داده می‌شود */
  const [detail, setDetail] = useState<NursingRequestView | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    publicFetch<{ requests: NursingRequestView[]; counts: { all: number; new: number; inProgress: number; done: number; cancelled: number } }>(
      "/api/admin/nursing"
    )
      .then((r) => {
        setRequests(r.requests);
        setCounts(r.counts);
      })
      .catch(() => setRequests([]));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const setStatus = async (id: string, status: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await patchJSON("/api/admin/nursing", { id, status });
      toast.success("وضعیت درخواست به‌روزرسانی شد");
      /* اگر پنجره جزئیات باز است، رکوردش هم تازه شود */
      setDetail((d) => (d && d.id === id ? { ...d, status } : d));
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyId("");
    }
  };

  const copyDetailPhone = async () => {
    if (!detail) return;
    try {
      /* کپی امن — helper داخلی همین فایل با روش جایگزین */
      const ok = await copyText(detail.phone);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } else toast.error("کپی نشد");
    } catch {
      toast.error("کپی نشد");
    }
  };

  /* دکمه‌های کنترل وضعیت — در ردیف و داخل پنجره جزئیات استفاده می‌شوند */
  const statusControls = (r: NursingRequestView, stop: boolean) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {r.status === "new" && (
        <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "in_progress"); }} className="h-8 rounded-lg border-amber-400/60 text-amber-600 hover:bg-amber-500/10 dark:text-amber-300">
          شروع پیگیری
        </Button>
      )}
      {r.status !== "done" && r.status !== "cancelled" && (
        <Button size="sm" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "done"); }} className="h-8 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500">
          <Check className="h-3.5 w-3.5" />
          انجام شد
        </Button>
      )}
      {r.status !== "cancelled" && r.status !== "done" && (
        <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "cancelled"); }} className="h-8 rounded-lg border-rose-300 text-rose-600 hover:bg-rose-500/10">
          <XCircle className="h-3.5 w-3.5" />
          لغو
        </Button>
      )}
      {r.status === "cancelled" && (
        <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "new"); }} className="h-8 rounded-lg">
          بازگشایی
        </Button>
      )}
    </div>
  );

  const visible = (requests ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <div className="space-y-4">
      {/* سربرگ + شمارنده‌ها */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <HousePlus className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black">خدمات پرستاری در منزل</p>
            <p className="text-[10px] text-muted-foreground">فرم‌های ثبت‌شده از سایت — پیگیری تلفنی بین طرفین</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {counts && (
            <>
              <span className="rounded-lg bg-sky-500/10 px-2.5 py-1 text-[10px] font-black text-sky-600 dark:text-sky-300">جدید: {toFaDigits(counts.new)}</span>
              <span className="rounded-lg bg-amber-500/10 px-2.5 py-1 text-[10px] font-black text-amber-600 dark:text-amber-300">در جریان: {toFaDigits(counts.inProgress)}</span>
              <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1 text-[10px] font-black text-emerald-600 dark:text-emerald-300">انجام‌شده: {toFaDigits(counts.done)}</span>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={load} className="text-muted-foreground hover:text-primary" aria-label="تازه‌سازی">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* فیلتر وضعیت */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", "new", "in_progress", "done", "cancelled"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[11px] font-black transition-all",
              filter === f
                ? "border-primary bg-primary text-white shadow-md"
                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary"
            )}
          >
            {f === "all" ? "همه" : NURSING_STATUS_LABELS[f]}
          </button>
        ))}
      </div>

      {/* فهرست درخواست‌ها — هر پرونده با کلیک باز می‌شود (مورد ۱۸) */}
      {requests === null ? (
        <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          درخواستی در این وضعیت نیست؛ فرم‌های جدید به‌محض ثبت از سایت همین‌جا با نشان قرمز ظاهر می‌شوند.
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((r, idx) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.4) }}
              onClick={() => setDetail(r)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetail(r); } }}
              className={cn(
                "cursor-pointer rounded-2xl border bg-card p-4 transition-all duration-300 hover:border-primary/60 hover:shadow-lg hover:shadow-primary/10 hover:-translate-y-0.5",
                r.status === "new" && "ring-2 ring-sky-400/40"
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                  {r.serviceFa}
                </span>
                <span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-black", NURSING_STATUS_CLASSES[r.status])}>
                  {NURSING_STATUS_LABELS[r.status] ?? r.status}
                </span>
                {r.status === "new" && (
                  <motion.span
                    animate={{ opacity: [1, 0.5, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity }}
                    className="flex items-center gap-1 text-[10px] font-black text-rose-500"
                  >
                    <BellRing className="h-3 w-3" />
                    درخواست جدید!
                  </motion.span>
                )}
                <span className="ms-auto flex items-center gap-1 text-[10px] font-bold text-primary/80">
                  مشاهده جزئیات
                  <ChevronLeft className="h-3.5 w-3.5" />
                </span>
                <span className="text-[10px] text-muted-foreground">{timeAgoFa(r.createdAt)}</span>
              </div>
              <div className="mt-2.5 grid gap-1.5 text-xs sm:grid-cols-[1fr_auto]">
                <div className="space-y-1">
                  <p className="font-black">
                    {r.name}
                    <span className="ms-2 font-semibold text-muted-foreground" style={{ direction: "ltr" }}>
                      {r.phone}
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5 text-muted-foreground">
                    <Hospital className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="line-clamp-1">{r.address}</span>
                  </p>
                </div>
                {/* کنترل وضعیت — مورد ۱۸ */}
                <div className="self-end">{statusControls(r, true)}</div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* پنجره ریز جزئیات پرونده (مورد ۱۸) */}
      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-w-lg overflow-hidden rounded-3xl p-0">
          {detail && (
            <div className="relative">
              <div className="blob absolute -top-10 -right-8 h-40 w-40 bg-emerald-400/15" aria-hidden />
              <div className="relative space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DialogTitle className="flex items-center gap-2 text-base font-black">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <HousePlus className="h-5 w-5" />
                    </span>
                    ریز جزئیات درخواست خدمات در منزل
                  </DialogTitle>
                  <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", NURSING_STATUS_CLASSES[detail.status])}>
                    {NURSING_STATUS_LABELS[detail.status] ?? detail.status}
                  </span>
                </div>

                <div className="rounded-2xl border bg-secondary/40 p-4 space-y-2.5 text-sm">
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-muted-foreground">خدمت درخواستی</span>
                    <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1 text-[11px] font-black text-emerald-700 dark:text-emerald-300">{detail.serviceFa}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-muted-foreground">نام بیمار / درخواست‌دهنده</span>
                    <span className="font-black">{detail.name}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-muted-foreground">شماره تماس</span>
                    <span className="flex items-center gap-1.5">
                      <span className="font-black" style={{ direction: "ltr" }}>{toFaDigits(detail.phone)}</span>
                      <button
                        onClick={() => void copyDetailPhone()}
                        aria-label="کپی شماره"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </span>
                  </p>
                  <p className="flex items-start justify-between gap-2">
                    <span className="shrink-0 text-xs font-bold text-muted-foreground">آدرس دقیق</span>
                    <span className="text-left font-semibold leading-6">{detail.address}</span>
                  </p>
                  {detail.note && (
                    <p className="rounded-xl bg-card px-3 py-2 text-xs leading-6 text-muted-foreground">
                      <b className="text-foreground">یادداشت بیمار:</b> {detail.note}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl border bg-card px-3 py-2">
                    <p className="text-muted-foreground">ثبت‌شده در</p>
                    <p className="mt-0.5 font-black">{faDateTimeLocal(detail.createdAt)}</p>
                  </div>
                  <div className="rounded-xl border bg-card px-3 py-2">
                    <p className="text-muted-foreground">آخرین تغییر وضعیت</p>
                    <p className="mt-0.5 font-black">{faDateTimeLocal(detail.updatedAt ?? detail.createdAt)}</p>
                  </div>
                </div>

                {/* تماس مستقیم + کنترل وضعیت */}
                <div className="flex flex-wrap items-center gap-2">
                  <a href={`tel:${detail.phone}`} className="btn-med flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-black text-white" style={{ minWidth: "9rem" }}>
                    <Phone className="h-4 w-4" />
                    تماس با بیمار
                  </a>
                  {statusControls(detail, false)}
                </div>
                <p className="text-center text-[10px] leading-5 text-muted-foreground">
                  پیگیری این خدمت تلفنی است؛ پس از هماهنگی، وضعیت پرونده را به‌روز کنید.
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   همکاری با دکتر ۲۴۷ — درخواست‌های پزشکان و درمانگاه‌ها
   فرم صفحه «همکاری با دکتر247» همین‌جا می‌رسد؛ با کلیک روی هر
   پرونده ریز جزئیات کامل باز می‌شود و پیگیری تلفنی است.
============================================================ */

interface PartnerRequestView {
  id: string;
  kind: string;
  kindFa: string;
  name: string;
  phone: string;
  address: string;
  note: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

const PARTNER_STATUS_LABELS: Record<string, string> = {
  new: "جدید",
  seen: "مشاهده شده",
  /* وضعیت‌های قدیمی که دیگر ساخته نمی‌شوند — فقط برای نمایش رکوردهای قبلی */
  in_progress: "در جریان",
  done: "همکار شد",
  cancelled: "لغو شده",
};

const PARTNER_STATUS_CLASSES: Record<string, string> = {
  new: "border-amber-400/60 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  seen: "border-slate-400/60 bg-slate-500/10 text-muted-foreground",
  in_progress: "border-sky-400/60 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  done: "border-emerald-400/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  cancelled: "border-slate-400/60 bg-slate-500/10 text-muted-foreground",
};

/** نشان «درخواست جدید» روی تب همکاری‌ها — هر ۱۵ ثانیه چک می‌شود */
function PartnersBadge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const tick = () => {
      publicFetch<{ counts?: { new?: number } }>("/api/admin/partners")
        .then((r) => setCount(r.counts?.new ?? 0))
        .catch(() => {});
    };
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);
  if (count <= 0) return null;
  return (
    <motion.span
      animate={{ scale: [1, 1.15, 1] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      className="count-badge absolute -top-1.5 left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-black text-white shadow-lg shadow-amber-500/40"
    >
      {toFaDigits(count)}
    </motion.span>
  );
}

/* مورد ۷ — نشان تعداد درخواست‌های جدید روانکاوی و مشاوره */
function CounselingBadge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const tick = () => {
      publicFetch<{ counts?: { new?: number } }>("/api/admin/counseling")
        .then((r) => setCount(r.counts?.new ?? 0))
        .catch(() => {});
    };
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);
  if (count <= 0) return null;
  return (
    <motion.span
      animate={{ scale: [1, 1.15, 1] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      className="count-badge absolute -top-1.5 left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-fuchsia-500 px-1 text-[9px] font-black text-white shadow-lg shadow-fuchsia-500/40"
    >
      {toFaDigits(count)}
    </motion.span>
  );
}

type PartnerCounts = { all: number; new: number; seen: number; other: number };

type PartnerFilter = "all" | "new" | "seen" | "other";

const PARTNER_LEGACY = new Set(["in_progress", "done", "cancelled"]);

function PartnersTab() {
  const [requests, setRequests] = useState<PartnerRequestView[] | null>(null);
  const [counts, setCounts] = useState<PartnerCounts | null>(null);
  const [busyId, setBusyId] = useState("");
  const [filter, setFilter] = useState<PartnerFilter>("all");
  const [detail, setDetail] = useState<PartnerRequestView | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    publicFetch<{ requests: PartnerRequestView[]; counts: PartnerCounts }>(
      "/api/admin/partners"
    )
      .then((r) => {
        setRequests(r.requests);
        setCounts(r.counts);
      })
      .catch(() => setRequests([]));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  /* فقط یک عملیات: «مشاهده شد» — درخواست به لیست مشاهده‌شده‌ها می‌رود؛
     ادامه کار (تماس، مذاکره و…) خارج از سایت با ادمین است */
  const markSeen = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await patchJSON("/api/admin/partners", { id, status: "seen" });
      toast.success("انجام شد — درخواست به لیست «مشاهده شده‌ها» منتقل شد");
      setDetail((d) => (d && d.id === id ? { ...d, status: "seen" } : d));
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyId("");
    }
  };

  const copyDetailPhone = async () => {
    if (!detail) return;
    try {
      /* کپی امن — helper داخلی همین فایل با روش جایگزین */
      const ok = await copyText(detail.phone);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } else toast.error("کپی نشد");
    } catch {
      toast.error("کپی نشد");
    }
  };

  const statusControls = (r: PartnerRequestView, stop: boolean) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {r.status === "new" && (
        <Button size="sm" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void markSeen(r.id); }} className="h-8 rounded-lg bg-primary text-white hover:bg-primary/90">
          <Check className="h-3.5 w-3.5" />
          مشاهده شد
        </Button>
      )}
    </div>
  );

  const filterOf = (r: PartnerRequestView): PartnerFilter =>
    PARTNER_LEGACY.has(r.status) ? "other" : (r.status as PartnerFilter);

  const visible = (requests ?? []).filter((r) => filter === "all" || filterOf(r) === filter);

  return (
    <div className="space-y-4">
      {/* سربرگ + شمارنده‌ها */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Handshake className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-black">همکاری پزشکان و درمانگاه‌ها</span>
              <span className="block text-[10px] text-muted-foreground">فرم‌های «همکاری با دکتر۲۴۷» — بعد از مشاهده، پیگیری تلفنی با شماست</span>
            </span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {counts && (
            <>
              <span className="rounded-lg bg-amber-500/10 px-2.5 py-1 text-[10px] font-black text-amber-600 dark:text-amber-300">جدید: {toFaDigits(counts.new)}</span>
              <span className="rounded-lg bg-slate-500/10 px-2.5 py-1 text-[10px] font-black text-muted-foreground">مشاهده شده: {toFaDigits(counts.seen)}</span>
              {counts.other > 0 && (
                <span className="rounded-lg bg-sky-500/10 px-2.5 py-1 text-[10px] font-black text-sky-600 dark:text-sky-300">سایر: {toFaDigits(counts.other)}</span>
              )}
            </>
          )}
          <Button size="sm" variant="ghost" onClick={load} className="text-muted-foreground hover:text-primary" aria-label="تازه‌سازی">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* فیلتر وضعیت — جدید / مشاهده شده (+ سایر فقط اگر رکورد قدیمی وجود داشته باشد) */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", "new", "seen", ...(counts && counts.other > 0 ? ["other" as const] : [])] as PartnerFilter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[11px] font-black transition-all",
              filter === f
                ? "border-primary bg-primary text-white shadow-md"
                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary"
            )}
          >
            {f === "all" ? "همه" : f === "other" ? "سایر" : PARTNER_STATUS_LABELS[f]}
          </button>
        ))}
      </div>

      {/* فهرست درخواست‌ها */}
      {requests === null ? (
        <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          درخواست همکاری‌ای در این وضعیت نیست؛ فرم‌های جدید از صفحه «همکاری با دکتر۲۴۷» همین‌جا نمایش داده می‌شوند.
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((r, idx) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.4) }}
              onClick={() => setDetail(r)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetail(r); } }}
              className={cn(
                "cursor-pointer rounded-2xl border bg-card p-4 transition-all duration-300 hover:border-amber-400/60 hover:shadow-lg hover:shadow-amber-500/10 hover:-translate-y-0.5",
                r.status === "new" && "ring-2 ring-amber-400/40"
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn(
                  "flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-black",
                  r.kind === "clinic" ? "bg-violet-500/10 text-violet-700 dark:text-violet-300" : "bg-teal-500/10 text-teal-700 dark:text-teal-300"
                )}>
                  {r.kind === "clinic" ? <Building2 className="h-3 w-3" /> : <Stethoscope className="h-3 w-3" />}
                  {r.kindFa}
                </span>
                <span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-black", PARTNER_STATUS_CLASSES[r.status])}>
                  {PARTNER_STATUS_LABELS[r.status] ?? r.status}
                </span>
                {r.status === "new" && (
                  <motion.span
                    animate={{ opacity: [1, 0.5, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity }}
                    className="flex items-center gap-1 text-[10px] font-black text-rose-500"
                  >
                    <BellRing className="h-3 w-3" />
                    درخواست جدید!
                  </motion.span>
                )}
                <span className="ms-auto flex items-center gap-1 text-[10px] font-bold text-primary/80">
                  مشاهده جزئیات
                  <ChevronLeft className="h-3.5 w-3.5" />
                </span>
                <span className="text-[10px] text-muted-foreground">{timeAgoFa(r.createdAt)}</span>
              </div>
              <div className="mt-2.5 grid gap-1.5 text-xs sm:grid-cols-[1fr_auto]">
                <div className="space-y-1">
                  <p className="font-black">{r.name}</p>
                  <p className="font-semibold text-muted-foreground" style={{ direction: "ltr" }}>
                    {toFaDigits(r.phone)}
                  </p>
                </div>
                <div className="self-end">{statusControls(r, true)}</div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* پنجره ریز جزئیات */}
      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-w-lg overflow-hidden rounded-3xl p-0">
          {detail && (
            <div className="relative">
              <div className="blob absolute -top-10 -right-8 h-40 w-40 bg-amber-400/15" aria-hidden />
              <div className="relative space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DialogTitle className="flex items-center gap-2 text-base font-black">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <Handshake className="h-5 w-5" />
                    </span>
                    ریز جزئیات درخواست همکاری
                  </DialogTitle>
                  <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", PARTNER_STATUS_CLASSES[detail.status])}>
                    {PARTNER_STATUS_LABELS[detail.status] ?? detail.status}
                  </span>
                </div>

                <div className="rounded-2xl border bg-secondary/40 p-4 space-y-2.5 text-sm">
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-muted-foreground">نوع درخواست</span>
                    <span className="flex items-center gap-1 rounded-lg bg-teal-500/10 px-2.5 py-1 text-[11px] font-black text-teal-700 dark:text-teal-300">
                      {detail.kind === "clinic" ? <Building2 className="h-3 w-3" /> : <Stethoscope className="h-3 w-3" />}
                      {detail.kindFa}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-muted-foreground">{detail.kind === "clinic" ? "نام درمانگاه" : "نام پزشک"}</span>
                    <span className="font-black">{detail.name}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-muted-foreground">شماره تماس</span>
                    <span className="flex items-center gap-1.5">
                      <span className="font-black" style={{ direction: "ltr" }}>{toFaDigits(detail.phone)}</span>
                      <button
                        onClick={() => void copyDetailPhone()}
                        aria-label="کپی شماره"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </span>
                  </p>
                  <p className="flex items-start justify-between gap-2">
                    <span className="shrink-0 text-xs font-bold text-muted-foreground">آدرس</span>
                    <span className="text-left font-semibold leading-6">{detail.address}</span>
                  </p>
                  {detail.note && (
                    <p className="rounded-xl bg-card px-3 py-2 text-xs leading-6 text-muted-foreground">
                      <b className="text-foreground">توضیح فرستنده:</b> {detail.note}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl border bg-card px-3 py-2">
                    <p className="text-muted-foreground">ثبت‌شده در</p>
                    <p className="mt-0.5 font-black">{faDateTimeLocal(detail.createdAt)}</p>
                  </div>
                  <div className="rounded-xl border bg-card px-3 py-2">
                    <p className="text-muted-foreground">آخرین تغییر وضعیت</p>
                    <p className="mt-0.5 font-black">{faDateTimeLocal(detail.updatedAt)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a href={`tel:${detail.phone}`} className="btn-accent flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-black text-white" style={{ minWidth: "9rem" }}>
                    <Phone className="h-4 w-4" />
                    تماس با {detail.kind === "clinic" ? "درمانگاه" : "پزشک"}
                  </a>
                  {statusControls(detail, false)}
                </div>
                <p className="text-center text-[10px] leading-5 text-muted-foreground">
                  بعد از زدن «مشاهده شد»، پیگیری (تماس و مذاکره) خارج از سایت با شماست؛ شماره تماس بالا همیشه در دسترس است.
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   مورد ۶ — تب «کاربران سایت»: همهٔ کاربران ثبت‌نامی سامانه
   بیماران + پزشکان + مدیر + حسابدار با اطلاعات دقیق ثبت‌شده در
   سیستم: نام، موبایل/نام‌کاربری، عضویت، آخرین ورود، پرونده‌ها و…
   ============================================================ */

interface SiteUserRow {
  id: string;
  role: "patient" | "doctor" | "psychologist" | "admin" | "accountant";
  roleLabel: string;
  name: string;
  contact: string;
  extra: string;
  registeredAt: string;
  lastLoginAt: string | null;
  lastActivityAt: string;
  hasPhoto: boolean;
  flags: string[];
}

/* رخداد تغییر یوزر/رمز — برای رصد توسط ادمین (خواست صاحب سایت) */
interface CredentialEventRow {
  id: string;
  who: string;
  refId: string;
  personName: string;
  oldUsername: string | null;
  newUsername: string | null;
  passwordChanged: boolean;
  newPassword: string | null;
  by: string;
  ip: string | null;
  at: string;
}

const USER_ROLE_META: Record<string, { tint: string; icon: typeof Users }> = {
  patient: { tint: "bg-teal-500/15 text-teal-600 dark:text-teal-300", icon: UserCog },
  doctor: { tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300", icon: Stethoscope },
  psychologist: { tint: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300", icon: BrainCircuit },
  admin: { tint: "bg-sky-500/15 text-sky-600 dark:text-sky-300", icon: ShieldCheck },
  accountant: { tint: "bg-amber-500/15 text-amber-600 dark:text-amber-300", icon: Calculator },
};

function UsersTab() {
  const [users, setUsers] = useState<SiteUserRow[] | null>(null);
  const [counts, setCounts] = useState<{ total: number; patients: number; doctors: number; staff: number } | null>(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "patient" | "doctor" | "psychologist" | "staff">("all");
  const [detail, setDetail] = useState<SiteUserRow | null>(null);
  /* رصد تغییر یوزر/رمز — خواست صاحب سایت: ادمین با کلیک روی نام، تاریخچه را با مقادیر جدید می‌بیند */
  const [credEvents, setCredEvents] = useState<CredentialEventRow[]>([]);
  const [revealPw, setRevealPw] = useState<Record<string, boolean>>({});

  const load = useCallback(() => {
    publicFetch<{ users: SiteUserRow[]; counts: { total: number; patients: number; doctors: number; staff: number } }>("/api/admin/users")
      .then((r) => {
        setUsers(r.users);
        setCounts(r.counts);
      })
      .catch(() => setUsers([]));
    publicFetch<{ events: CredentialEventRow[] }>("/api/admin/credential-events")
      .then((r) => setCredEvents(r.events ?? []))
      .catch(() => setCredEvents([]));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const filtered = (users ?? []).filter((u) => {
    if (roleFilter === "staff" && !(u.role === "admin" || u.role === "accountant")) return false;
    if (roleFilter !== "all" && roleFilter !== "staff" && u.role !== roleFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return u.name.toLowerCase().includes(q) || u.contact.toLowerCase().includes(q) || u.roleLabel.includes(q);
  });

  /* رخدادهای تغییر اطلاعات ورود هر شخص — با شناسه یکی می‌شوند */
  const eventsOf = (u: SiteUserRow) => credEvents.filter((e) => e.refId === u.id);
  const credCount = (u: SiteUserRow) => eventsOf(u).length;
  const copyPw = async (_evId: string, value: string) => {
    try {
      const ok = await copyTextSafe(value);
      if (ok) toast.success("مقدار جدید کپی شد");
      else toast.error("کپی نشد");
    } catch {
      toast.error("کپی نشد");
    }
  };

  const dateFa = (iso: string) =>
    iso === new Date(0).toISOString()
      ? "—"
      : new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  return (
    <div className="space-y-4">
      {/* سربرگ + شمارنده‌ها */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black">کاربران سایت</p>
            <p className="text-[10px] text-muted-foreground">همهٔ ثبت‌نامی‌ها و حساب‌های سامانه با اطلاعات کامل</p>
          </div>
        </div>
        {counts && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black">
            <span className="rounded-full bg-primary/10 px-3 py-1 text-primary">مجموع: {toFaDigits(counts.total)}</span>
            <span className="rounded-full bg-teal-500/15 px-3 py-1 text-teal-600 dark:text-teal-300">بیمار: {toFaDigits(counts.patients)}</span>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-600 dark:text-emerald-300">پزشک: {toFaDigits(counts.doctors)}</span>
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-amber-600 dark:text-amber-300">مدیریت: {toFaDigits(counts.staff)}</span>
          </div>
        )}
      </div>

      {/* جستجو و فیلتر */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو بر اساس نام، موبایل یا نام‌کاربری…"
            className="h-10 rounded-xl pr-10 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { k: "all", label: "همه" },
            { k: "patient", label: "بیماران" },
            { k: "doctor", label: "پزشکان" },
            { k: "psychologist", label: "روانشناسان" },
            { k: "staff", label: "مدیریت" },
          ] as const).map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => setRoleFilter(f.k)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all",
                roleFilter === f.k
                  ? "border-primary bg-primary text-white shadow-md"
                  : "bg-background text-muted-foreground hover:border-primary/50 hover:text-primary"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* فهرست کاربران */}
      {users === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center text-xs font-bold text-muted-foreground">
          کاربری با این مشخصات پیدا نشد.
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((u, i) => {
            const meta = USER_ROLE_META[u.role] ?? USER_ROLE_META.patient;
            const Icon = meta.icon;
            return (
              <motion.button
                key={`${u.role}-${u.id}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.4) }}
                whileHover={{ y: -2 }}
                onClick={() => setDetail(u)}
                className="group flex items-start gap-3 rounded-2xl border bg-card p-3.5 text-right transition-all duration-300 hover:border-primary/50 hover:shadow-lg"
              >
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", meta.tint)}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-black">{u.name}</span>
                    {u.hasPhoto && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="عکس پروفایل ثبت شده" />}
                    {credCount(u) > 0 && (
                      <span
                        className="flex items-center gap-0.5 rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-black text-violet-600 dark:text-violet-300"
                        title="این شخص اطلاعات ورود خود را تغییر داده است"
                      >
                        <KeyRound className="h-2.5 w-2.5" />
                        {toFaDigits(credCount(u))} تغییر ورود
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1">
                    <span className={cn("rounded-md px-1.5 py-0.5 text-[9px] font-black", meta.tint)}>{u.roleLabel}</span>
                    {u.flags.map((f) => (
                      <span key={f} className="rounded-md bg-muted px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">{f}</span>
                    ))}
                  </span>
                  <span className="mt-1 block truncate text-[10.5px] text-muted-foreground" style={{ direction: "ltr", textAlign: "right" }}>
                    {u.contact}
                  </span>
                  <span className="mt-1 block text-[9.5px] text-muted-foreground/80">
                    آخرین ورود: {u.lastLoginAt ? timeAgoFa(u.lastLoginAt) : "بدون ورود"}
                  </span>
                </span>
                <ChevronLeft className="mt-2 h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:-translate-x-1" />
              </motion.button>
            );
          })}
        </div>
      )}

      {/* پنجرهٔ جزئیات کامل کاربر */}
      <Dialog open={Boolean(detail)} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-w-md rounded-[1.75rem]">
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", USER_ROLE_META[detail?.role ?? "patient"]?.tint)}>
              {detail?.role === "doctor" ? <Stethoscope className="h-4.5 w-4.5" /> : detail?.role === "admin" || detail?.role === "accountant" ? <ShieldCheck className="h-4.5 w-4.5" /> : <UserCog className="h-4.5 w-4.5" />}
            </span>
            اطلاعات کامل کاربر
          </DialogTitle>
          {detail && (
            <div className="space-y-2.5 text-xs">
              {[
                { label: "نام / عنوان", value: detail.name },
                { label: "نقش", value: detail.roleLabel },
                { label: detail.role === "doctor" ? "نام‌کاربری" : "موبایل / شناسه", value: detail.contact, ltr: true },
                { label: "اطلاعات تکمیلی", value: detail.extra },
                ...(detail.flags.length ? [{ label: "وضعیت‌ها", value: detail.flags.join(" • ") }] : []),
                { label: "تاریخ عضویت", value: dateFa(detail.registeredAt) },
                { label: "آخرین ورود", value: detail.lastLoginAt ? dateFa(detail.lastLoginAt) : "بدون ورود تاکنون" },
                { label: "آخرین فعالیت در سیستم", value: dateFa(detail.lastActivityAt) },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2">
                  <span className="shrink-0 font-bold text-muted-foreground">{row.label}</span>
                  <span className="text-left font-black" style={row.ltr ? { direction: "ltr" } : undefined}>{row.value}</span>
                </div>
              ))}

              {/* تاریخچه تغییر یوزر/رمز — ادمین با کلیک روی نام شخص می‌بیند چه عوض شده */}
              {detail && (detail.role === "doctor" || detail.role === "psychologist" || detail.role === "admin" || detail.role === "accountant") && (
                <div className="mt-3 rounded-2xl border border-violet-300/50 bg-violet-500/[0.04] p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-black text-violet-700 dark:text-violet-300">
                    <History className="h-3.5 w-3.5" />
                    تاریخچهٔ تغییر اطلاعات ورود این شخص
                  </p>
                  {eventsOf(detail).length === 0 ? (
                    <p className="rounded-xl bg-muted/40 px-3 py-2 text-[10.5px] font-bold leading-5 text-muted-foreground">
                      تاکنون هیچ تغییری در یوزر یا رمز این شخص ثبت نشده است.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {eventsOf(detail).map((ev) => (
                        <div key={ev.id} className="rounded-xl border bg-card p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-muted-foreground">
                              {dateFa(ev.at)} {ev.ip ? `• IP: ${ev.ip}` : ""}
                            </span>
                            <span className={cn("rounded-md px-1.5 py-0.5 text-[9px] font-black", ev.by === "admin" ? "bg-sky-500/15 text-sky-600 dark:text-sky-300" : "bg-muted text-muted-foreground")}>
                              {ev.by === "admin" ? "توسط ادمین" : "توسط خود شخص"}
                            </span>
                          </div>
                          {ev.oldUsername && ev.newUsername && ev.oldUsername !== ev.newUsername && (
                            <p className="mt-1.5 text-[11px] font-bold leading-5">
                              نام‌کاربری: <span style={{ direction: "ltr" }} className="text-muted-foreground line-through">{ev.oldUsername}</span>
                              {" ← "}
                              <span style={{ direction: "ltr" }} className="font-black text-emerald-600 dark:text-emerald-300">{ev.newUsername}</span>
                            </p>
                          )}
                          {ev.passwordChanged && ev.newPassword && (
                            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5">
                              <span className="text-[10.5px] font-bold text-muted-foreground">رمز جدید:</span>
                              <span className="flex items-center gap-1.5">
                                <span className="text-[11.5px] font-black" style={{ direction: "ltr" }}>
                                  {revealPw[ev.id] ? ev.newPassword : "•".repeat(Math.min(14, Math.max(8, ev.newPassword.length)))}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setRevealPw((r) => ({ ...r, [ev.id]: !r[ev.id] }))}
                                  aria-label="نمایش/پنهان‌کردن رمز"
                                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
                                >
                                  {revealPw[ev.id] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void copyPw(ev.id, ev.newPassword ?? "")}
                                  aria-label="کپی رمز جدید"
                                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                      <p className="text-center text-[9.5px] leading-4 text-muted-foreground/80">
                        هر بار که این شخص یوزر یا رمز خود را عوض کند، یک رکورد جدید همین‌جا اضافه می‌شود.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <p className="pt-1 text-center text-[10px] leading-5 text-muted-foreground">
                این اطلاعات مستقیماً از دیتابیس سامانه خوانده می‌شود — با هر تغییر پروفایل/پرونده، همین‌جا به‌روز می‌شود.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   مورد ۷ — تب «روانکاوی و مشاوره»: درخواست‌های فرم عمومی سایت
   کاربر اطلاعات خودش را ثبت می‌کند؛ این‌جا پیگیری تلفنی با
   تغییر وضعیت (در حال پیگیری / انجام شد / لغو) انجام می‌شود.
   با ثبت هر درخواست جدید، ادمین با زنگ + نوتیف خبردار می‌شود.
   ============================================================ */

interface CounselingRow {
  id: string;
  trackCode?: string;
  name: string;
  phone: string;
  age: number | null;
  topic: string;
  preferredTime: string | null;
  description: string;
  status: string;
  statusNote: string | null;
  callStatus?: string;
  meetLink?: string | null;
  psychologist?: { id: string; name: string; title: string } | null;
  createdAt: string;
  updatedAt: string;
}

/** شکل سبک روانشناس برای لیست انتخاب مشاور و تب مدیریت روانشناسان */
interface PsychologistLite {
  id: string;
  name: string;
  title: string;
  bio: string;
  username: string;
  isActive: boolean;
  hasPhoto: boolean;
  notify: { enabled: boolean; baleToken: string; baleChat: string; tgToken: string; tgChat: string; email: string };
  lastLoginAt: string | null;
  createdAt: string;
  clientsCount: number;
}

const COUNSELING_STATUS: Record<string, { label: string; cls: string }> = {
  new: { label: "جدید", cls: "border-fuchsia-400/60 bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300" },
  sent: { label: "ارسال برای مشاور", cls: "border-sky-400/60 bg-sky-500/10 text-sky-600 dark:text-sky-300" },
  in_progress: { label: "در حال مشاوره", cls: "border-amber-400/60 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  done: { label: "انجام شد", cls: "border-emerald-400/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  cancelled: { label: "لغو شده", cls: "border-slate-400/60 bg-slate-500/10 text-muted-foreground" },
};

function CounselingTab() {
  const [requests, setRequests] = useState<CounselingRow[] | null>(null);
  const [counts, setCounts] = useState<{ all: number; new: number; sent: number; in_progress: number; done: number; cancelled: number } | null>(null);
  const [busyId, setBusyId] = useState("");
  const [filter, setFilter] = useState<"all" | "new" | "sent" | "in_progress" | "done" | "cancelled">("all");
  const [detail, setDetail] = useState<CounselingRow | null>(null);
  /* ارسال برای مشاور — انتخاب «یک» مشاور از لیست روانشناسان تعریف‌شده */
  const [sendFor, setSendFor] = useState<CounselingRow | null>(null);
  const [psychologists, setPsychologists] = useState<PsychologistLite[] | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    publicFetch<{ requests: CounselingRow[]; counts: { all: number; new: number; sent: number; in_progress: number; done: number; cancelled: number } }>(
      "/api/admin/counseling"
    )
      .then((r) => {
        setRequests(r.requests);
        setCounts(r.counts);
      })
      .catch(() => setRequests([]));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  /* باز کردن پنجرهٔ «ارسال برای مشاور» — لیست روانشناسان فعال بارگذاری می‌شود */
  const openSendDialog = (r: CounselingRow) => {
    setSendFor(r);
    setPsychologists(null);
    publicFetch<{ psychologists: PsychologistLite[] }>("/api/admin/psychologists")
      .then((d) => setPsychologists(d.psychologists.filter((p) => p.isActive)))
      .catch(() => {
        setPsychologists([]);
        toast.error("خطا در دریافت فهرست مشاوران");
      });
  };

  const sendToPsychologist = async (psyId: string) => {
    if (!sendFor || sending) return;
    setSending(true);
    try {
      await patchJSON("/api/admin/counseling", { id: sendFor.id, action: "send", psychologistId: psyId });
      toast.success("درخواست برای مشاور انتخاب‌شده ارسال شد");
      setSendFor(null);
      setDetail((d) => (d && d.id === sendFor.id ? { ...d, status: "sent" } : d));
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ارسال");
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (id: string, status: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await patchJSON("/api/admin/counseling", { id, status });
      toast.success("وضعیت درخواست به‌روزرسانی شد");
      setDetail((d) => (d && d.id === id ? { ...d, status } : d));
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyId("");
    }
  };

  const removeOne = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await publicFetch(`/api/admin/counseling?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      toast.success("درخواست حذف شد");
      setDetail(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyId("");
    }
  };

  const statusControls = (r: CounselingRow, stop: boolean) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {/* دکمهٔ کلیدی «ارسال برای مشاور» — برای درخواست‌های جدید یا در حال پیگیری */}
      {(r.status === "new" || r.status === "in_progress") && (
        <Button
          size="sm"
          disabled={busyId === r.id}
          onClick={(e) => { if (stop) e.stopPropagation(); openSendDialog(r); }}
          className="h-8 rounded-lg bg-gradient-to-l from-fuchsia-600 to-purple-500 text-white hover:opacity-95"
        >
          <Send className="h-3.5 w-3.5" />
          ارسال برای مشاور
        </Button>
      )}
      {r.status === "new" && (
        <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "in_progress"); }} className="h-8 rounded-lg border-amber-400/60 text-amber-600 hover:bg-amber-500/10 dark:text-amber-300">
          شروع پیگیری
        </Button>
      )}
      {r.status !== "done" && r.status !== "cancelled" && (
        <Button size="sm" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "done"); }} className="h-8 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500">
          <Check className="h-3.5 w-3.5" />
          انجام شد
        </Button>
      )}
      {r.status !== "cancelled" && r.status !== "done" && (
        <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "cancelled"); }} className="h-8 rounded-lg border-rose-300 text-rose-600 hover:bg-rose-500/10">
          <XCircle className="h-3.5 w-3.5" />
          لغو
        </Button>
      )}
      {r.status === "cancelled" && (
        <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={(e) => { if (stop) e.stopPropagation(); void setStatus(r.id, "new"); }} className="h-8 rounded-lg">
          بازگشایی
        </Button>
      )}
    </div>
  );

  const visible = (requests ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <div className="space-y-4">
      {/* سربرگ + شمارنده‌ها */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
            <Brain className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black">خدمات روانکاوی و مشاوره</p>
            <p className="text-[10px] text-muted-foreground">درخواست‌های ثبت‌شده از سایت — پیگیری تلفنی بین کارشناس و کاربر</p>
          </div>
        </div>
        {counts && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black">
            <span className="rounded-full bg-fuchsia-500/15 px-3 py-1 text-fuchsia-600 dark:text-fuchsia-300">جدید: {toFaDigits(counts.new)}</span>
            <span className="rounded-full bg-sky-500/15 px-3 py-1 text-sky-600 dark:text-sky-300">ارسال برای مشاور: {toFaDigits(counts.sent ?? 0)}</span>
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-amber-600 dark:text-amber-300">در حال مشاوره: {toFaDigits(counts.in_progress)}</span>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-600 dark:text-emerald-300">انجام‌شده: {toFaDigits(counts.done)}</span>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-primary">مجموع: {toFaDigits(counts.all)}</span>
          </div>
        )}
      </div>

      {/* فیلتر وضعیت */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          { k: "all", label: "همه" },
          { k: "new", label: "جدید" },
          { k: "sent", label: "ارسال برای مشاور" },
          { k: "in_progress", label: "در حال مشاوره" },
          { k: "done", label: "انجام شد" },
          { k: "cancelled", label: "لغو شده" },
        ] as const).map((f) => (
          <button
            key={f.k}
            type="button"
            onClick={() => setFilter(f.k)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-all",
              filter === f.k
                ? "border-primary bg-primary text-white shadow-md"
                : "bg-background text-muted-foreground hover:border-primary/50 hover:text-primary"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {requests === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center text-xs font-bold text-muted-foreground">
          درخواستی با این فیلتر وجود ندارد — با ثبت فرم جدید از سایت، همین‌جا با اعلان ظاهر می‌شود.
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((r, i) => (
            <motion.button
              key={r.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.4) }}
              whileHover={{ y: -2 }}
              onClick={() => setDetail(r)}
              className="group flex flex-col gap-2 rounded-2xl border bg-card p-3.5 text-right transition-all duration-300 hover:border-primary/50 hover:shadow-lg"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
                    <Brain className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-black">{r.name}</p>
                    <p className="text-[10px] text-muted-foreground" style={{ direction: "ltr", textAlign: "right" }}>{r.phone}</p>
                  </div>
                </div>
                <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-black", COUNSELING_STATUS[r.status]?.cls)}>
                  {COUNSELING_STATUS[r.status]?.label ?? r.status}
                </span>
              </div>
              <p className="line-clamp-1 rounded-lg bg-muted/40 px-2 py-1.5 text-[10.5px] font-bold text-muted-foreground">
                موضوع: {r.topic}
              </p>
              {r.psychologist && (
                <p className="flex items-center gap-1 rounded-lg bg-sky-500/10 px-2 py-1.5 text-[10px] font-black text-sky-600 dark:text-sky-300">
                  <BrainCircuit className="h-3 w-3" />
                  مشاور: {r.psychologist.title} {r.psychologist.name}
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] text-muted-foreground/80">{timeAgoFa(r.createdAt)}</span>
                {statusControls(r, true)}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {/* پنجرهٔ جزئیات کامل درخواست */}
      <Dialog open={Boolean(detail)} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-w-md rounded-[1.75rem]">
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
              <Brain className="h-4.5 w-4.5" />
            </span>
            جزئیات درخواست مشاوره
          </DialogTitle>
          {detail && (
            <div className="space-y-2.5 text-xs">
              {[
                ...(detail.trackCode ? [{ label: "کد پیگیری مراجع", value: detail.trackCode, ltr: true }] : []),
                { label: "نام", value: detail.name },
                { label: "موبایل", value: detail.phone, ltr: true },
                ...(detail.age ? [{ label: "سن", value: toFaDigits(detail.age) }] : []),
                { label: "موضوع مشاوره", value: detail.topic },
                ...(detail.preferredTime ? [{ label: "زمان مناسب تماس", value: detail.preferredTime }] : []),
                ...(detail.psychologist ? [{ label: "مشاور ارسالی", value: `${detail.psychologist.title} ${detail.psychologist.name}` }] : []),
                { label: "زمان ثبت", value: new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(detail.createdAt)) },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2">
                  <span className="shrink-0 font-bold text-muted-foreground">{row.label}</span>
                  <span className="text-left font-black" style={row.ltr ? { direction: "ltr" } : undefined}>{row.value}</span>
                </div>
              ))}
              <div className="rounded-xl bg-muted/40 px-3 py-2">
                <p className="mb-1 font-bold text-muted-foreground">توضیح کاربر</p>
                <p className="whitespace-pre-wrap font-semibold leading-6">{detail.description}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                {statusControls(detail, false)}
                <Button size="sm" variant="outline" disabled={busyId === detail.id} onClick={() => void removeOne(detail.id)} className="h-8 rounded-lg border-rose-300 text-rose-600 hover:bg-rose-500/10">
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ============ پنجرهٔ «ارسال برای مشاور» — انتخاب فقط یک مشاور ============ */}
      <Dialog open={Boolean(sendFor)} onOpenChange={(v) => !v && setSendFor(null)}>
        <DialogContent className="max-w-md rounded-[1.75rem]">
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
              <Send className="h-4.5 w-4.5" />
            </span>
            ارسال درخواست برای مشاور
          </DialogTitle>
          {sendFor && (
            <div className="space-y-3 text-xs">
              <p className="rounded-xl bg-muted/40 px-3 py-2 leading-6">
                درخواست <b>{sendFor.name}</b> با موضوع «{sendFor.topic}» برای کدام مشاور ارسال شود؟
                درخواست فقط برای مشاوری که انتخاب کنید می‌رود — نه همهٔ مشاورها.
              </p>
              {psychologists === null ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-fuchsia-500" />
                </div>
              ) : psychologists.length === 0 ? (
                <p className="rounded-xl border border-dashed border-amber-400/50 bg-amber-500/[0.06] px-3 py-4 text-center font-bold leading-6 text-amber-600 dark:text-amber-300">
                  هنوز هیچ روانشناس/مشاوری تعریف نشده است.
                  <br />
                  اول از تب «روانشناسان» یک مشاور تعریف کنید، بعد این‌جا ارسال کنید.
                </p>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto">
                  {psychologists.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendToPsychologist(p.id)}
                      className="flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-right transition-all hover:border-fuchsia-400/70 hover:bg-fuchsia-500/[0.06] disabled:opacity-50"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
                        <BrainCircuit className="h-4.5 w-4.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-black">{p.title} {p.name}</span>
                        <span className="block text-[10px] text-muted-foreground">
                          {toFaDigits(p.clientsCount)} مراجع ارسال‌شده
                        </span>
                      </span>
                      <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   مورد ۹ — مستندات سایت (بخش تنظیمات پنل ادمین)
   ادمین هر سند را با «عنوان + فایل» (تصویر یا PDF تا ۸MB) آپلود
   می‌کند؛ سند در صفحهٔ عمومی «مستندات دکتر۲۴۷» (لینک فوتر) در
   کادرهای زیبا با مشاهدهٔ بزرگ‌تر نمایش داده می‌شود.
   ============================================================ */

interface SiteDocRow {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  size: number;
  order: number;
  createdAt: string;
}

function DocumentsManager() {
  const [docs, setDocs] = useState<SiteDocRow[] | null>(null);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const load = useCallback(() => {
    publicFetch<{ documents: SiteDocRow[] }>("/api/admin/documents")
      .then((r) => setDocs(r.documents))
      .catch(() => setDocs([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async () => {
    if (busy) return;
    if (!file || title.trim().length < 2) {
      toast.error("عنوان و فایل مستند را انتخاب کنید");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("file", file);
      const res = await fetch("/api/admin/documents", { method: "POST", headers: authHeaders("/api/admin"), body: fd });
      const r = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(r.error ?? "خطا در بارگذاری");
      toast.success("مستند بارگذاری شد و در صفحهٔ عمومی نمایش داده می‌شود");
      setTitle("");
      setFile(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در بارگذاری");
    } finally {
      setBusy(false);
    }
  };

  const removeOne = async (id: string) => {
    try {
      await publicFetch(`/api/admin/documents?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      toast.success("مستند حذف شد");
      setPreviewId(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const sizeFa = (b: number) =>
    b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

  return (
    <div className="rounded-3xl border bg-card p-6">
      <div className="mb-1 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
          <FileBadge2 className="h-4.5 w-4.5" />
        </span>
        <h3 className="font-black">مستندات سایت</h3>
      </div>
      <p className="mb-4 text-[11px] leading-6 text-muted-foreground">
        گواهی پزشکان، مجوزها و اسناد رسمی را با «عنوان + فایل» بارگذاری کنید؛ هر سند در صفحهٔ عمومی
        «مستندات دکتر۲۴۷» (لینک پایین سایت در فوتر) با مشاهدهٔ بزرگ‌تر نمایش داده می‌شود. فرمت‌های مجاز:
        تصویر (JPG/PNG/WebP/GIF) و PDF — حداکثر ۸ مگابایت.
      </p>

      {/* فرم آپلود */}
      <div className="mb-5 rounded-2xl border border-dashed bg-muted/30 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="doc-title" className="text-xs font-black">عنوان مستند *</Label>
            <Input
              id="doc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: گواهی نظام پزشکی دکتر احمدی"
              className="h-10 rounded-xl text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-file" className="text-xs font-black">فایل مستند *</Label>
            <Input
              id="doc-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="h-10 rounded-xl text-xs"
            />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          {file && (
            <p className="truncate text-[10.5px] font-bold text-muted-foreground">
              انتخاب‌شده: {file.name} ({sizeFa(file.size)})
            </p>
          )}
          <Button onClick={() => void upload()} disabled={busy} className="btn-med ml-auto h-10 rounded-xl text-xs font-black">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
            بارگذاری مستند
          </Button>
        </div>
      </div>

      {/* فهرست اسناد */}
      {docs === null ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : docs.length === 0 ? (
        <p className="rounded-xl border border-dashed p-5 text-center text-[11px] font-bold text-muted-foreground">
          هنوز مستندی بارگذاری نشده است.
        </p>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {docs.map((d) => (
            <div key={d.id} className="flex items-center gap-3 rounded-2xl border bg-card p-3">
              <button
                type="button"
                onClick={() => setPreviewId(previewId === d.id ? null : d.id)}
                className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted"
                aria-label={`پیش‌نمایش ${d.title}`}
              >
                {d.mimeType.startsWith("image/") ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={`/api/documents/${d.id}/file`} alt={d.title} className="h-full w-full object-cover" />
                ) : (
                  <FileText className="h-6 w-6 text-rose-500" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-black">{d.title}</p>
                <p className="mt-0.5 truncate text-[9.5px] text-muted-foreground">{d.fileName} • {sizeFa(d.size)}</p>
                <a
                  href={`/api/documents/${d.id}/file?download=1`}
                  download
                  className="mt-1 inline-flex items-center gap-1 text-[10px] font-black text-primary hover:underline"
                >
                  <FileDown className="h-3 w-3" />
                  دانلود
                </a>
              </div>
              <Button
                size="icon"
                variant="outline"
                onClick={() => void removeOne(d.id)}
                className="h-8 w-8 shrink-0 rounded-lg border-rose-300 text-rose-600 hover:bg-rose-500/10"
                aria-label={`حذف ${d.title}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* پیش‌نمایش بزرگ داخل پنل */}
      <AnimatePresence>
        {previewId && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 rounded-2xl border bg-muted/30 p-3">
              {docs?.find((d) => d.id === previewId)?.mimeType.startsWith("image/") ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={`/api/documents/${previewId}/file`} alt="پیش‌نمایش" className="mx-auto max-h-64 rounded-xl object-contain" />
              ) : (
                <iframe src={`/api/documents/${previewId}/file`} title="پیش‌نمایش PDF" className="h-64 w-full rounded-xl border bg-white" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================================================
   تب «روانشناسان» — تعریف مشاور/روانشناس دقیقاً مثل پزشک
   ادمین نام، عنوان، یوزرنیم، پسورد و عکس تعیین می‌کند؛ مشاور با
   لینک مخفی /?view=pb8qs و همین یوزر/رمز وارد پنل خودش می‌شود.
   تنظیم اعلان شخصی بله/تلگرام هر مشاور هم از همین‌جا ممکن است.
   ============================================================ */

const PHOTO_DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,[A-Za-z0-9+/=]+$/;

function PsychologistsTab() {
  const [list, setList] = useState<PsychologistLite[] | null>(null);
  const [busy, setBusy] = useState(false);
  /* فرم تعریف/ویرایش */
  const [editing, setEditing] = useState<PsychologistLite | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("روانشناس");
  const [bio, setBio] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [notifyEnabled, setNotifyEnabled] = useState(false);
  const [baleToken, setBaleToken] = useState("");
  const [baleChat, setBaleChat] = useState("");
  const [tgToken, setTgToken] = useState("");
  const [tgChat, setTgChat] = useState("");
  const [psyEmail, setPsyEmail] = useState("");

  const load = useCallback(() => {
    publicFetch<{ psychologists: PsychologistLite[] }>("/api/admin/psychologists")
      .then((r) => setList(r.psychologists))
      .catch(() => setList([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditing(null);
    setName("");
    setTitle("روانشناس");
    setBio("");
    setUsername("");
    setPassword("");
    setPhoto(null);
    setNotifyEnabled(false);
    setBaleToken("");
    setBaleChat("");
    setTgToken("");
    setTgChat("");
    setPsyEmail("");
  };

  const openCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const openEdit = (p: PsychologistLite) => {
    setEditing(p);
    setName(p.name);
    setTitle(p.title);
    setBio(p.bio ?? "");
    setUsername(p.username);
    setPassword("");
    setPhoto(null);
    setNotifyEnabled(p.notify.enabled);
    setBaleToken(p.notify.baleToken ?? "");
    setBaleChat(p.notify.baleChat ?? "");
    setTgToken(p.notify.tgToken ?? "");
    setTgChat(p.notify.tgChat ?? "");
    setPsyEmail(p.notify.email ?? "");
    setShowForm(true);
  };

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      toast.error("حجم عکس باید کمتر از ۳ مگابایت باشد");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      if (PHOTO_DATA_URL_RE.test(result)) setPhoto(result);
      else toast.error("فقط عکس JPG/PNG/WebP پذیرفته می‌شود");
    };
    reader.readAsDataURL(file);
  };

  const save = async () => {
    if (busy) return;
    if (name.trim().length < 2 || username.trim().length < 3) {
      toast.error("نام و نام کاربری (حداقل ۳ حرف انگلیسی) را کامل وارد کنید");
      return;
    }
    if (!editing && password.length < 6) {
      toast.error("رمز عبور باید حداقل ۶ کاراکتر باشد");
      return;
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        title: title.trim() || "روانشناس",
        bio: bio.trim(),
        username: username.trim(),
        notifyEnabled,
        baleToken,
        baleChat,
        tgToken,
        tgChat,
        email: psyEmail.trim(),
      };
      if (photo) payload.photo = photo;
      if (password) payload.password = password;
      if (editing) {
        await patchJSON("/api/admin/psychologists", { id: editing.id, ...payload });
        toast.success("اطلاعات مشاور به‌روزرسانی شد");
      } else {
        await postJSON("/api/admin/psychologists", payload);
        toast.success("مشاور تعریف شد — یوزر و رمز را برای او بفرستید");
      }
      setShowForm(false);
      resetForm();
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ذخیره");
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (p: PsychologistLite) => {
    try {
      await patchJSON("/api/admin/psychologists", { id: p.id, isActive: !p.isActive });
      toast.success(p.isActive ? "حساب مشاور غیرفعال شد" : "حساب مشاور فعال شد");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    }
  };

  const removeOne = async (p: PsychologistLite) => {
    if (!window.confirm(`«${p.title} ${p.name}» حذف شود؟ مراجعین ارسالی به او بدون مشاور می‌شوند.`)) return;
    try {
      await publicFetch(`/api/admin/psychologists?id=${encodeURIComponent(p.id)}`, { method: "DELETE" });
      toast.success("مشاور حذف شد");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در حذف");
    }
  };

  return (
    <div className="space-y-4">
      {/* سربرگ + دکمه تعریف */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
            <BrainCircuit className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black">مدیریت روانشناسان و مشاوران</p>
            <p className="text-[10px] leading-5 text-muted-foreground">
              تعریف مشاور مثل پزشک — ورود از لینک مخفی <span className="rounded bg-muted px-1.5 py-0.5" style={{ direction: "ltr" }}>/?view=pb8qs</span> با یوزر و رمز همین‌جا
            </p>
          </div>
        </div>
        <Button onClick={openCreate} className="h-10 rounded-xl bg-gradient-to-l from-fuchsia-600 to-purple-500 text-white hover:opacity-95">
          <Plus className="h-4.5 w-4.5" />
          تعریف روانشناس جدید
        </Button>
      </div>

      {list === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-fuchsia-400/40 bg-fuchsia-500/[0.04] p-10 text-center">
          <span className="mx-auto mb-3 flex h-13 w-13 items-center justify-center rounded-2xl bg-fuchsia-500/15 p-3 text-fuchsia-600 dark:text-fuchsia-300">
            <BrainCircuit className="h-6 w-6" />
          </span>
          <p className="text-sm font-black">هنوز مشاوری تعریف نشده است</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-muted-foreground">
            با دکمهٔ «تعریف روانشناس جدید» نام کاربری و رمز بسازید تا مشاور بتواند وارد پنل اختصاصی خودش شود؛
            بعد درخواست‌های روانکاوی را با «ارسال برای مشاور» به او بدهید.
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.4) }}
              whileHover={{ y: -2 }}
              className={cn(
                "flex flex-col gap-2.5 rounded-2xl border bg-card p-4 transition-all duration-300 hover:shadow-lg",
                p.isActive ? "border-fuchsia-400/40" : "border-border opacity-75"
              )}
            >
              <div className="flex items-center gap-2.5">
                {p.hasPhoto ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={`/api/admin/psychologists/${p.id}/photo`}
                    alt={p.name}
                    className="h-12 w-12 shrink-0 rounded-2xl border-2 border-fuchsia-400/50 object-cover shadow-md"
                  />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-500 text-white shadow-md">
                    <BrainCircuit className="h-6 w-6" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black">{p.title} {p.name}</p>
                  <p className="truncate text-[10px] text-muted-foreground" style={{ direction: "ltr", textAlign: "right" }}>
                    @{p.username}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-black",
                    p.isActive
                      ? "border-emerald-400/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                      : "border-slate-400/60 bg-slate-500/10 text-muted-foreground"
                  )}
                >
                  {p.isActive ? "فعال" : "غیرفعال"}
                </span>
              </div>
              {p.bio && <p className="line-clamp-2 rounded-lg bg-muted/40 px-2 py-1.5 text-[10.5px] font-semibold leading-5 text-muted-foreground">{p.bio}</p>}
              <div className="flex flex-wrap items-center gap-1.5 text-[9.5px] font-bold">
                <span className="rounded-full bg-sky-500/10 px-2 py-1 text-sky-600 dark:text-sky-300">
                  {toFaDigits(p.clientsCount)} مراجع
                </span>
                {p.notify.enabled && (
                  <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-emerald-600 dark:text-emerald-300">
                    اعلان پیام‌رسان روشن
                  </span>
                )}
                {p.lastLoginAt && (
                  <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                    آخرین ورود: {timeAgoFa(p.lastLoginAt)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <Button size="sm" variant="outline" onClick={() => openEdit(p)} className="h-8 rounded-lg">
                  <Pencil className="h-3.5 w-3.5" />
                  ویرایش
                </Button>
                <Button size="sm" variant="outline" onClick={() => void toggleActive(p)} className="h-8 rounded-lg">
                  {p.isActive ? <XCircle className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                  {p.isActive ? "غیرفعال" : "فعال"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => void removeOne(p)} className="h-8 rounded-lg border-rose-300 text-rose-600 hover:bg-rose-500/10">
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* ============ فرم تعریف/ویرایش مشاور ============ */}
      <Dialog open={showForm} onOpenChange={(v) => !v && setShowForm(false)}>
        <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto rounded-[1.75rem]">
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
              <BrainCircuit className="h-4.5 w-4.5" />
            </span>
            {editing ? `ویرایش «${editing.name}»` : "تعریف روانشناس جدید"}
          </DialogTitle>
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="font-black">نام و نام خانوادگی *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً سارا احمدی" className="h-11 rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label className="font-black">عنوان تخصصی *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="روانشناس / روانکاو / مشاور" className="h-11 rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label className="font-black">نام کاربری *</Label>
                <Input value={username} onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_.-]/g, "").toLowerCase())} placeholder="مثلاً sara.psy" className="h-11 rounded-xl text-left" style={{ direction: "ltr" }} />
              </div>
              <div className="space-y-1.5">
                <Label className="font-black">{editing ? "رمز عبور جدید (اختیاری)" : "رمز عبور *"}</Label>
                <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="حداقل ۶ کاراکتر" className="h-11 rounded-xl text-left" style={{ direction: "ltr" }} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="font-black">معرفی کوتاه</Label>
              <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} placeholder="مثلاً مشاوره فردی، زناشویی و نوجوانان" className="rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label className="font-black">عکس پروفایل</Label>
              <div className="flex items-center gap-2">
                <label className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-dashed px-3 font-bold text-muted-foreground transition-colors hover:border-fuchsia-400/60 hover:text-fuchsia-600">
                  <ImagePlus className="h-4 w-4" />
                  انتخاب عکس
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                </label>
                {photo && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo} alt="پیش‌نمایش عکس" className="h-11 w-11 rounded-full border-2 border-fuchsia-400/50 object-cover" />
                    <Button size="sm" variant="ghost" onClick={() => setPhoto(null)} className="h-8 rounded-lg text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                      برداشتن
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* اعلان شخصی بله/تلگرام مشاور */}
            <div className="rounded-2xl border border-sky-400/30 bg-sky-500/[0.05] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-black">
                  <Bell className="h-4 w-4 text-sky-500" />
                  اعلان شخصی بله/تلگرام این مشاور
                </p>
                <Switch checked={notifyEnabled} onCheckedChange={setNotifyEnabled} aria-label="فعال‌سازی اعلان" />
              </div>
              {notifyEnabled && (
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <Input value={baleToken} onChange={(e) => setBaleToken(e.target.value)} placeholder="توکن ربات بله" className="h-9 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                  <Input value={baleChat} onChange={(e) => setBaleChat(e.target.value)} placeholder="شناسه چت بله" className="h-9 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                  <Input value={tgToken} onChange={(e) => setTgToken(e.target.value)} placeholder="توکن ربات تلگرام" className="h-9 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                  <Input value={tgChat} onChange={(e) => setTgChat(e.target.value)} placeholder="شناسه چت تلگرام" className="h-9 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                </div>
              )}
            </div>

            {/* ایمیل مشاور — مورد ۲ کاربر */}
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.05] p-3">
              <p className="flex items-center gap-1.5 font-black">
                <Mail className="h-4 w-4 text-emerald-500" />
                ایمیل اطلاع‌رسانی این مشاور
              </p>
              <Input
                value={psyEmail}
                onChange={(e) => setPsyEmail(e.target.value)}
                placeholder="psych@example.com"
                className="mt-2 h-9 rounded-xl text-left text-[11px]"
                style={{ direction: "ltr" }}
              />
              <p className="mt-1.5 text-[10px] leading-5 text-muted-foreground">
                وقتی درخواستِ مراجعی برای این مشاور «ارسال برای مشاور» شود، همین آدرس هم اطلاع داده می‌شود.
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Button variant="outline" onClick={() => setShowForm(false)} className="h-10 rounded-xl">
                انصراف
              </Button>
              <Button onClick={() => void save()} disabled={busy} className="h-10 min-w-32 rounded-xl bg-gradient-to-l from-fuchsia-600 to-purple-500 text-white hover:opacity-95">
                {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Save className="h-4.5 w-4.5" />}
                {editing ? "ذخیره تغییرات" : "تعریف مشاور"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
