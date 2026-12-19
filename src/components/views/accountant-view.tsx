"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  BarChart3,
  BookOpenText,
  Calculator,
  Check,
  Download,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Package,
  Percent,
  Pencil,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  Truck,
  UserRound,
  Video,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Logo } from "@/components/site-header";
import { PanelThemeController, PanelThemeToggle } from "@/components/panel-theme";
import { publicFetch, postJSON } from "@/lib/api-client";
import { ORDER_STATUS_CLASSES, ORDER_STATUS_LABELS } from "@/lib/pharmacy";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { timeAgoFa, toFaDigits } from "@/lib/types";
import { faToman } from "@/lib/invoice";
import { JalaliDateTimePicker } from "@/components/jalali-datetime-picker";
import { dateKeyToJalali, jalaliLabel, addDaysKey } from "@/lib/jalali";

/* ============================================================
   مورد ۱۹ — پنل اختصاصی حسابدار (کاملاً جدا از ادمین و پزشک)
   دفتر کامل ریزحساب‌های سایت: فاکتورها، ویزیت هر پزشک، سفارش دارو و پیک.
   فقط-خواندنی؛ لودینگ اختصاصی: ربات با ماشین‌حساب بزرگ در دست.
   مورد ۱۱ — ارتقای کامل:
     ۱) درآمد ثبت‌شده روزانه + کارکرد هر روز با تاریخ شمسی و ساعت دقیق
     ۳) فاکتورهای ثبت‌شده قابل نمایش  ۴) درصد تخفیف‌های اعمال‌شده
     ۵) سهم بیمه قابل مشاهده  ۶) حذف «درآمد پرسنل»؛ تفکیک درآمد با کلیک
     ۷) دکمه جستجو + ریز تراکنش‌های فرد  ۸) ویزیت‌ها با کد رهگیری و مبلغ
     ۹) پرونده پرسنل با جزئیات هر نفر
   ============================================================ */

interface LedgerSummary {
  totalRevenue: number;
  totalBase: number;
  totalDiscount: number;
  totalInsurance: number;
  todayRevenue: number;
  todayInvoiceCount: number;
  staffRevenue: number;
  invoiceCount: number;
  doneVisits: number;
  activeVisits: number;
  orderCount: number;
  onlineOrderCount: number;
  directOrderCount: number;
  doneOrders: number;
  activeOrders: number;
  paidOrders: number;
  unpaidOrders: number;
  onlineSessionCount: number;
  videoSessionCount: number;
  audioSessionCount: number;
  staffCount: number;
}

/* مورد ۱۱-۶: تفکیک درآمد بر اساس زیرمجموعه‌های فاکتور */
interface IncomeCategory {
  key: string;
  title: string;
  total: number;
  count: number;
}

interface IncomeDetailRow {
  category: string;
  person: string;
  code: string;
  title: string;
  amount: number;
  at: string;
}

/* مورد ۱۱-۱: درآمد روزانه ۳۰ روز اخیر */
interface DailyIncomeRow {
  dateKey: string;
  revenue: number;
  invoiceCount: number;
}

interface InvoiceRow {
  code: string;
  patientName: string;
  totalBase: number;
  totalInsurance: number;
  totalDiscount: number;
  totalPayable: number;
  status: string;
  issuedAt: string;
}

interface VisitRow {
  code: string;
  status: string;
  source: string;
  createdAt: string;
  /* مورد ۱۱-۲: زمان نهایی‌شدن ویزیت (ساعت دقیق کارکرد) */
  doneAt: string;
  doctorName: string | null;
  doctorId: string | null;
  visitRate: number;
}

interface OrderRow {
  code: string;
  kind: "visit" | "direct";
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  recordCode: string | null;
  createdAt: string;
}

interface OnlineSessionRow {
  code: string;
  mode: string;
  status: string;
  doctorId: string | null;
  doctorName: string | null;
  recordCode: string | null;
  createdAt: string;
}

interface StaffRow {
  doctorId: string;
  name: string;
  specialty: string;
  username: string;
  visitRate: number;
  isOnline: boolean;
  isInPerson: boolean;
  doneVisits: number;
  activeVisits: number;
  onlineVisits: number;
  revenue: number;
  lastVisitAt: string | null;
}

interface Ledger {
  summary: LedgerSummary;
  incomeBreakdown: IncomeCategory[];
  incomeDetails: IncomeDetailRow[];
  dailyIncome: DailyIncomeRow[];
  invoices: InvoiceRow[];
  visits: VisitRow[];
  orders: OrderRow[];
  onlineSessions: OnlineSessionRow[];
  staff: StaffRow[];
}

/* مورد ۱۱-۱/۲: گزارش کارکرد یک روز مشخص */
interface DayReport {
  date: string;
  totals: {
    income: number;
    insurance: number;
    discount: number;
    invoiceCount: number;
    visitsDone: number;
    visitsRevenue: number;
    activeVisits: number;
    orderCount: number;
    sessionCount: number;
  };
  invoices: {
    code: string;
    patientName: string;
    totalBase: number;
    totalInsurance: number;
    totalDiscount: number;
    totalPayable: number;
    status: string;
    at: string;
    hour: string;
  }[];
  visits: {
    code: string;
    status: string;
    source: string;
    doctorName: string | null;
    visitRate: number;
    at: string;
    hour: string;
  }[];
  orders: {
    code: string;
    kind: "visit" | "direct";
    patientName: string | null;
    status: string;
    paymentStatus: string;
    at: string;
    hour: string;
  }[];
  sessions: {
    code: string;
    mode: string;
    status: string;
    doctorName: string | null;
    recordCode: string | null;
    at: string;
    hour: string;
  }[];
}

/* ---------- تبدیل زمان دقیق تهران — مورد ۱۱-۲ ---------- */
const timeFmtTehran = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const keyFmtTehran = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** ساعت دقیق «۱۴:۳۵» از ISO */
const faHourOf = (iso: string) => toFaDigits(timeFmtTehran.format(new Date(iso)));
/** تاریخ شمسی کوتاه «۲۹ دی» از ISO */
function faJalaliDateOf(iso: string): string {
  try {
    const key = keyFmtTehran.format(new Date(iso));
    const [, jm, jd] = dateKeyToJalali(key);
    const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
    return `${toFaDigits(jd)} ${months[jm - 1]}`;
  } catch {
    return "";
  }
}

/* ---------- پس‌زمینه لاگین: ماشین‌حساب + دفتر + خودکار معلق مینیمال ---------- */

function AccountantFloatingProps() {
  const items = [
    { Icon: Calculator, cls: "top-[14%] right-[12%]", size: "h-12 w-12", dur: 5.2, delay: 0 },
    { Icon: BookOpenText, cls: "top-[30%] left-[10%]", size: "h-11 w-11", dur: 6, delay: 0.6 },
    { Icon: Pencil, cls: "bottom-[24%] right-[22%]", size: "h-10 w-10", dur: 5.6, delay: 1.1 },
    { Icon: Receipt, cls: "bottom-[16%] left-[18%]", size: "h-11 w-11", dur: 6.4, delay: 1.6 },
    { Icon: Calculator, cls: "top-[58%] right-[6%]", size: "h-9 w-9", dur: 7, delay: 0.4 },
    { Icon: BookOpenText, cls: "top-[12%] left-[30%]", size: "h-8 w-8", dur: 6.8, delay: 2 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {items.map((it, i) => (
        <motion.span
          key={i}
          className={cn("absolute flex items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-500/[0.07] text-amber-600/70 backdrop-blur-sm dark:text-amber-300/60", it.cls, it.size)}
          animate={{ y: [0, -14, 0], rotate: [0, i % 2 ? 6 : -6, 0], opacity: [0.55, 0.9, 0.55] }}
          transition={{ duration: it.dur, repeat: Infinity, ease: "easeInOut", delay: it.delay }}
        >
          <it.Icon className="h-1/2 w-1/2" />
        </motion.span>
      ))}
    </div>
  );
}

export function AccountantView() {
  const [booting, setBooting] = useState(true);
  const [ok, setOk] = useState(false);
  const [credMissing, setCredMissing] = useState(false);

  useEffect(() => {
    publicFetch<{ accountant: boolean; credentialsMissing?: boolean }>("/api/accountant/me")
      .then((r) => {
        setOk(r.accountant);
        setCredMissing(Boolean(r.credentialsMissing));
      })
      .catch(() => setOk(false))
      .finally(() => setBooting(false));
  }, []);

  const handleLogin = () => {
    setOk(true);
    publicFetch<{ credentialsMissing?: boolean }>("/api/accountant/me")
      .then((r) => setCredMissing(Boolean(r.credentialsMissing)))
      .catch(() => {});
  };

  if (booting) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center">
        <Loader2 className="h-9 w-9 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-gradient-to-br from-amber-950/[0.06] via-background to-emerald-900/[0.05]">
      {ok ? (
        <AccountantDashboard onLogout={() => setOk(false)} credMissing={credMissing} />
      ) : (
        <AccountantLogin onLogin={handleLogin} />
      )}
    </div>
  );
}

/* ============================================================
   ورود حسابدار — با پس‌زمینه معلق ماشین‌حساب/دفتر/خودکار
============================================================ */

function AccountantLogin({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const login = async () => {
    if (!username || !password || busy) return;
    setBusy(true);
    try {
      await postJSON("/api/accountant/login", { username, password });
      toast.success("خوش آمدید حسابدار 🧮");
      onLogin();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ورود");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-1 items-center justify-center px-4 py-10">
      <AccountantFloatingProps />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md rounded-[2rem] border bg-card/90 p-8 shadow-2xl backdrop-blur"
      >
        <div className="mb-7 flex flex-col items-center gap-3 text-center">
          <motion.span
            className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-500 via-yellow-500 to-emerald-500 text-white shadow-xl shadow-amber-500/30"
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <Calculator className="h-8 w-8" />
          </motion.span>
          <h1 className="text-xl font-black">پنل حسابداری Dr247</h1>
          <p className="text-xs leading-6 text-muted-foreground">
            دفتر کامل ریزحساب‌ها: ویزیت‌ها، فاکتورها، سفارش دارو و پرونده مالی پرسنل — فقط مشاهده و گزارش.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="acc-user">نام کاربری حسابدار</Label>
            <Input
              id="acc-user"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void login()}
              placeholder="نام کاربری اختصاصی"
              className="h-11 rounded-xl"
              style={{ direction: "ltr" }}
              autoComplete="username"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-pass">رمز عبور حسابدار</Label>
            <Input
              id="acc-pass"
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
          <Button
            onClick={login}
            disabled={busy || !username || !password}
            className="h-12 w-full rounded-xl text-base text-white bg-gradient-to-l from-amber-600 via-yellow-500 to-emerald-500 hover:opacity-95"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
            ورود به پنل حسابداری
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================
   داشبورد حسابدار
============================================================ */

function AccountantDashboard({
  onLogout,
  credMissing,
}: {
  onLogout: () => void;
  credMissing: boolean;
}) {
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  /* مورد ۱۸: جستجو در دفتر تراکنش‌ها + خروجی CSV */
  const [query, setQuery] = useState("");
  /* مورد ۱۱-۷: دکمه جستجو — نمایش ریز تراکنش‌های یافت‌شده */
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  /* مورد ۱۱-۶: دیالوگ تفکیک درآمد ثبت‌شده */
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [incomeCat, setIncomeCat] = useState<string | null>(null);
  /* مورد ۱۱-۹: دیالوگ پرونده پرسنل */
  const [staffDetail, setStaffDetail] = useState<StaffRow | null>(null);
  /* مورد ۱۱-۱/۲: گزارش روزانه */
  const todayStr = keyFmtTehran.format(new Date());
  const [dayKey, setDayKey] = useState<string>(todayStr);
  const [dayReport, setDayReport] = useState<DayReport | null>(null);
  const [dayLoading, setDayLoading] = useState(false);
  const [defaultPw, setDefaultPw] = useState(credMissing);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [nextUsername, setNextUsername] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoadErr(false);
    publicFetch<Ledger>("/api/accountant/ledger")
      .then((r) => {
        setLedger(r);
        setLoadErr(false);
      })
      .catch(() => {
        setLedger(null);
        setLoadErr(true);
      });
  }, []);

  useEffect(load, [load]);

  /* مورد ۱۱-۱/۲: بارگذاری گزارش روز انتخاب‌شده */
  const loadDay = useCallback(() => {
    setDayLoading(true);
    publicFetch<DayReport>(`/api/accountant/day?date=${encodeURIComponent(dayKey)}`)
      .then((r) => setDayReport(r))
      .catch(() => {
        setDayReport(null);
        toast.error("خطا در گزارش روز؛ دوباره تلاش کنید");
      })
      .finally(() => setDayLoading(false));
  }, [dayKey]);

  useEffect(loadDay, [loadDay]);

  const logout = async () => {
    try {
      await publicFetch("/api/accountant/login", { method: "DELETE" });
      toast.success("خارج شدید");
      onLogout();
    } catch {
      toast.error("خطا در خروج");
    }
  };

  const changePw = async () => {
    if (busy || next.length < 8 || current.length < 1) return;
    setBusy(true);
    try {
      await postJSON("/api/accountant/password", { current, next, nextUsername });
      toast.success("اطلاعات ورود حسابدار به‌روزرسانی شد ✅");
      setCurrent("");
      setNext("");
      setNextUsername("");
      setDefaultPw(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  const s = ledger?.summary;

  /* مورد ۱۸: جستجوی ساده بین فاکتورها/ویزیت‌ها/سفارش‌ها بر اساس کد، نام یا پزشک */
  const q = query.trim().toLowerCase();
  const matchQ = (...fields: (string | null | undefined)[]) =>
    !q || fields.some((f) => (f ?? "").toLowerCase().includes(q));

  /* مورد ۱۱-۷: ریز تراکنش‌های یافت‌شده — همه انواع در یک فهرست */
  const searchResults = useMemo(() => {
    if (!ledger || !q) return [];
    type Found = { kind: string; code: string; person: string; note: string; amount: number | null; at: string; cls: string };
    const found: Found[] = [];
    for (const inv of ledger.invoices) {
      if (matchQ(inv.code, inv.patientName))
        found.push({ kind: "فاکتور", code: inv.code, person: inv.patientName, note: inv.status === "issued" ? "معتبر" : "لغوشده", amount: inv.totalPayable, at: inv.issuedAt, cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" });
    }
    for (const v of ledger.visits) {
      if (matchQ(v.code, v.doctorName))
        found.push({ kind: v.source === "online" ? "ویزیت آنلاین" : "ویزیت حضوری", code: v.code, person: v.doctorName ?? "—", note: v.status === "done" ? "تمام‌شده" : "در حال ویزیت", amount: v.visitRate, at: v.doneAt || v.createdAt, cls: "bg-teal-500/15 text-teal-700 dark:text-teal-300" });
    }
    for (const o of ledger.orders) {
      if (matchQ(o.code, o.recordCode))
        found.push({ kind: o.kind === "direct" ? "سفارش مستقل دارو" : "سفارش داروخانه", code: o.code, person: o.recordCode ?? "—", note: ORDER_STATUS_LABELS[o.status] ?? o.status, amount: null, at: o.createdAt, cls: "bg-violet-500/15 text-violet-700 dark:text-violet-300" });
    }
    for (const x of ledger.onlineSessions) {
      if (matchQ(x.code, x.doctorName, x.recordCode))
        found.push({ kind: x.mode === "video" ? "تماس تصویری" : "تماس صوتی", code: x.code, person: x.doctorName ?? "—", note: x.status, amount: null, at: x.createdAt, cls: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300" });
    }
    for (const d of ledger.incomeDetails) {
      if (matchQ(d.person, d.code, d.category))
        found.push({ kind: d.category, code: d.code, person: d.person, note: d.title, amount: d.amount, at: d.at, cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" });
    }
    return found.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [ledger, q]); // matchQ بسته به q است و در هر تغییر دوباره ساخته می‌شود

  /* درصد تخفیف و بیمه از مبلغ پایه — مورد ۱۱-۴ و ۱۱-۵ */
  const baseSum = s?.totalBase ?? 0;
  const discountPct = baseSum > 0 ? Math.round(((s?.totalDiscount ?? 0) / baseSum) * 100) : 0;
  const insurancePct = baseSum > 0 ? Math.round(((s?.totalInsurance ?? 0) / baseSum) * 100) : 0;

  /* مورد ۱۱-۷: اجرای جستجو با دکمه — نمایش ریز تراکنش‌های فرد */
  const doSearch = () => {
    if (!query.trim()) {
      toast.info("اول کد، نام بیمار یا پزشک را بنویس، بعد «جستجو» را بزن");
      searchInputRef.current?.focus();
      return;
    }
    setSearchOpen(true);
  };

  /* مورد ۱۸: خروجی CSV کامل دفتر — برای اکسل حسابدار (با BOM فارسی) */
  const exportCsv = () => {
    if (!ledger) return;
    const rows: string[][] = [];
    rows.push(["ردیف", "نوع", "کد", "عنوان/بیمار/پزشک", "مبلغ پایه", "سهم بیمه", "تخفیف", "قابل‌پرداخت/نرخ", "وضعیت", "پرداخت", "تاریخ"]);
    for (const inv of ledger.invoices) {
      rows.push(["فاکتور", inv.code, inv.patientName, String(inv.totalBase), String(inv.totalInsurance), String(inv.totalDiscount), String(inv.totalPayable), inv.status === "issued" ? "معتبر" : "لغو‌شده", "", new Date(inv.issuedAt).toLocaleString("fa-IR")]);
    }
    for (const v of ledger.visits) {
      rows.push(["ویزیت", v.code, `${v.doctorName ?? "بدون پزشک"} (${v.source === "online" ? "آنلاین" : "حضوری"})`, "", "", "", String(v.visitRate), v.status === "done" ? "تمام‌شده" : "در حال ویزیت", "", new Date(v.createdAt).toLocaleString("fa-IR")]);
    }
    for (const o of ledger.orders) {
      rows.push([o.kind === "direct" ? "سفارش مستقل دارو" : "سفارش داروخانه", o.code, o.recordCode ?? "", "", "", "", "", ORDER_STATUS_LABELS[o.status] ?? o.status, o.paymentStatus === "paid" ? "پرداخت‌شده" : "پرداخت‌نشده", new Date(o.createdAt).toLocaleString("fa-IR")]);
    }
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `دفتر-حسابداری-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV دانلود شد 📊");
  };

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6 sm:py-8">
      {/* مورد ۱۲: تم مستقل پنل حسابداری — هنگام خروج از پنل، تم سایت برمی‌گردد */}
      <PanelThemeController panel="accountant" />
      {/* header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo noLink />
          <span className="hidden h-8 w-px bg-border sm:block" />
          <div>
            <p className="text-sm font-black sm:text-base">پنل حسابداری</p>
            <p className="text-[10px] text-muted-foreground">دفتر ریزحساب‌های سامانه — فقط مشاهده و گزارش</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* مورد ۱۲: تغییر تم مخصوص پنل حسابداری — مستقل از سایت و سایر پنل‌ها */}
          <PanelThemeToggle panel="accountant" />
          <Button variant="outline" onClick={logout} className="rounded-full border-rose-300 text-rose-600 hover:bg-rose-500/10">
            <LogOut className="h-4 w-4" />
            خروج
          </Button>
        </div>
      </div>

      {/* stats — مورد ۱۸ + ۱۱: کارت درآمد ثبت‌شده با کلیک تفکیک می‌شود؛ «درآمد پرسنل» حذف شد */}
      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 sm:gap-3">
        {[
          {
            label: "درآمد ثبت‌شده",
            value: faToman(s?.totalRevenue ?? 0),
            sub: `${toFaDigits(s?.todayInvoiceCount ?? 0)} فاکتور امروز — ${faToman(s?.todayRevenue ?? 0)}`,
            icon: Wallet,
            tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
            onClick: () => setIncomeOpen(true),
          },
          { label: "فاکتور خدمات", value: toFaDigits(s?.invoiceCount ?? 0), icon: Receipt, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
          {
            label: "تخفیف اعمال‌شده",
            value: faToman(s?.totalDiscount ?? 0),
            sub: `${toFaDigits(discountPct)}٪ از مبلغ پایه فاکتورها`,
            icon: Percent,
            tint: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
          },
          {
            label: "سهم بیمه",
            value: faToman(s?.totalInsurance ?? 0),
            sub: `${toFaDigits(insurancePct)}٪ از مبلغ پایه فاکتورها`,
            icon: ShieldCheck,
            tint: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
          },
          { label: "ویزیت تمام‌شده", value: toFaDigits(s?.doneVisits ?? 0), icon: Stethoscope, tint: "bg-teal-500/15 text-teal-600 dark:text-teal-400" },
          { label: "ویزیت در جریان", value: toFaDigits(s?.activeVisits ?? 0), icon: Video, tint: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
          { label: "سفارش دارو", value: toFaDigits(s?.orderCount ?? 0), icon: Package, tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
          { label: "سفارش پرداخت‌شده", value: toFaDigits(s?.paidOrders ?? 0), icon: Banknote, tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
          { label: "سفارش پرداخت‌نشده", value: toFaDigits(s?.unpaidOrders ?? 0), icon: Truck, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
          { label: "تماس تصویری/صوتی", value: toFaDigits(s?.onlineSessionCount ?? 0), icon: Video, tint: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400" },
          { label: "پرسنل (پزشک)", value: toFaDigits(s?.staffCount ?? 0), icon: UserRound, tint: "bg-rose-500/15 text-rose-600 dark:text-rose-400" },
        ].map((c, i) => (
          <motion.div
            key={c.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            onClick={c.onClick}
            role={c.onClick ? "button" : undefined}
            tabIndex={c.onClick ? 0 : undefined}
            onKeyDown={c.onClick ? (e) => (e.key === "Enter" || e.key === " ") && c.onClick?.() : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-2xl border bg-card p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-400/50 hover:shadow-lg hover:shadow-amber-500/10 sm:p-4",
              c.onClick && "cursor-pointer hover:border-emerald-400/60 hover:shadow-emerald-500/15"
            )}
          >
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11", c.tint)}>
              <c.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-black sm:text-base">{c.value}</p>
              <p className="truncate text-[9.5px] font-semibold text-muted-foreground sm:text-[10px]">{c.label}</p>
              {c.sub && <p className="mt-0.5 truncate text-[9px] font-bold text-emerald-600/80 dark:text-emerald-300/80">{c.sub}</p>}
            </div>
          </motion.div>
        ))}
      </div>

      {/* مورد ۱۱-۶: دیالوگ تفکیک درآمد ثبت‌شده — زیرمجموعه‌ها + مبلغ هر فرد */}
      <Dialog open={incomeOpen} onOpenChange={(v) => { setIncomeOpen(v); if (!v) setIncomeCat(null); }}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-2xl" dir="rtl">
          <DialogTitle className="flex items-center gap-2 text-sm font-black">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
              <Wallet className="h-4.5 w-4.5" />
            </span>
            تفکیک درآمد ثبت‌شده — {faToman(s?.totalRevenue ?? 0)}
          </DialogTitle>
          <p className="-mt-2 text-[11px] leading-6 text-muted-foreground">
            روی هر زیرمجموعه کلیک کنید تا فقط ریز همان بخش (چه مقدار، برای چه فردی، چه ساعتی) نمایش داده شود.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setIncomeCat(null)}
              className={cn(
                "rounded-xl border px-3 py-1.5 text-[11px] font-black transition-colors",
                incomeCat === null ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-card hover:bg-secondary"
              )}
            >
              همه ({(ledger?.incomeDetails.length ?? 0).toLocaleString("fa-IR")} قلم)
            </button>
            {(ledger?.incomeBreakdown ?? []).map((cat) => (
              <button
                key={cat.key}
                onClick={() => setIncomeCat(cat.key === incomeCat ? null : cat.key)}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-[11px] font-black transition-colors",
                  incomeCat === cat.key ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-card hover:bg-secondary"
                )}
              >
                {cat.title} — {faToman(cat.total)} ({toFaDigits(cat.count)} قلم)
              </button>
            ))}
            {(ledger?.incomeBreakdown ?? []).length === 0 && (
              <p className="py-6 text-center text-xs text-muted-foreground">هنوز فاکتوری صادر نشده است.</p>
            )}
          </div>
          <div className="max-h-[42vh] space-y-2 overflow-y-auto pl-1">
            {(ledger?.incomeDetails ?? [])
              .filter((d) => !incomeCat || d.category === ledger?.incomeBreakdown.find((c) => c.key === incomeCat)?.title)
              .map((d, i) => (
                <div key={`${d.code}-${i}`} className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-3">
                  <span className="rounded-lg bg-emerald-500/10 px-2 py-1 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                    {faToman(d.amount)}
                  </span>
                  <div className="min-w-36 flex-1">
                    <p className="text-xs font-bold">
                      {d.person}
                      {" • "}
                      <span className="text-[10px] text-muted-foreground" style={{ direction: "ltr" }}>{d.code}</span>
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">{d.category} • {faJalaliDateOf(d.at)} ساعت {faHourOf(d.at)}</p>
                  </div>
                </div>
              ))}
          </div>
        </DialogContent>
      </Dialog>

      <Tabs
        defaultValue="ledger"
        dir="rtl"
        onValueChange={() => {
          /* خواست مدیر: با هر کلیک، صفحه به ابتدای بخش بارگذاری‌شده برود */
          try {
            window.scrollTo({ top: 0, left: 0, behavior: "auto" });
          } catch {
            window.scrollTo(0, 0);
          }
        }}
      >
        {/* مورد ۶: منوی موبایل بدون اسکرول — گزینه‌ها با flex-wrap به ردیف بعد می‌روند؛ دسکتاپ ۶ ستون منظم */}
        <TabsList className="mb-5 flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl p-1 sm:grid sm:grid-cols-6 sm:gap-px">
          <TabsTrigger value="ledger" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2">
            <BookOpenText className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">دفتر تراکنش‌ها</span>
          </TabsTrigger>
          <TabsTrigger value="daily" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2">
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">درآمد روزانه</span>
          </TabsTrigger>
          <TabsTrigger value="sessions" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2">
            <Video className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">تماس‌ها</span>
          </TabsTrigger>
          <TabsTrigger value="staff" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2">
            <UserRound className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">پرونده پرسنل</span>
          </TabsTrigger>
          <TabsTrigger value="orders" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2">
            <Truck className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">دارو و پیک</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="h-9 flex-none justify-center gap-1.5 rounded-xl px-2">
            <KeyRound className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">تنظیمات</span>
          </TabsTrigger>
        </TabsList>

        {/* ---------- دفتر تراکنش‌ها ---------- */}
        <TabsContent value="ledger">
          <div className="space-y-5">
            {/* مورد ۱۸ + ۱۱-۷: نوار ابزار — جستجو + خروجی CSV + تازه‌سازی */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3">
              <div className="relative min-w-48 flex-1">
                <BookOpenText className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && doSearch()}
                  placeholder="کد، نام بیمار یا پزشک…"
                  className="h-10 rounded-xl pr-9"
                />
              </div>
              {/* مورد ۱۱-۷: دکمه جستجو کنار تازه‌سازی و خروجی */}
              <Button onClick={doSearch} className="h-10 rounded-xl bg-gradient-to-l from-amber-600 via-yellow-500 to-emerald-500 text-white hover:opacity-95">
                <Search className="h-4 w-4" />
                جستجو
              </Button>
              <Button variant="outline" onClick={load} className="h-10 rounded-xl">
                <RefreshCw className="h-4 w-4" />
                تازه‌سازی
              </Button>
              <Button
                onClick={exportCsv}
                disabled={!ledger}
                className="h-10 rounded-xl bg-gradient-to-l from-amber-600 via-yellow-500 to-emerald-500 text-white hover:opacity-95"
              >
                <Download className="h-4 w-4" />
                خروجی CSV
              </Button>
              {query && (
                <Button variant="ghost" onClick={() => { setQuery(""); setSearchOpen(false); }} className="h-10 rounded-xl text-muted-foreground">
                  <X className="h-4 w-4" />
                  پاک‌کردن
                </Button>
              )}
            </div>

            {/* مورد ۱۱-۷: نتیجه جستجو — ریز تراکنش‌های یافت‌شده (همه انواع) */}
            {searchOpen && (
              <div className="rounded-3xl border-2 border-amber-400/50 bg-amber-500/[0.04] p-5">
                <h3 className="mb-1 flex items-center gap-2 font-black">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    <Search className="h-5 w-5" />
                  </span>
                  نتیجه جستجو برای «{query}» — {toFaDigits(searchResults.length)} ریز تراکنش
                </h3>
                <p className="mb-4 text-[11px] text-muted-foreground">
                  همه ریز تراکنش‌های فرد/کد جستجوشده، از فاکتور تا ویزیت و سفارش — با ساعت دقیق.
                </p>
                {searchResults.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">چیزی پیدا نشد؛ عبارت دیگری را امتحان کنید.</p>
                ) : (
                  <div className="max-h-[26rem] space-y-2 overflow-y-auto pl-1">
                    {searchResults.map((r, i) => (
                      <div key={i} className="flex flex-wrap items-center gap-2.5 rounded-2xl border bg-card p-3">
                        <span className={cn("rounded-lg px-2 py-1 text-[10px] font-black", r.cls)}>{r.kind}</span>
                        <span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{r.code}</span>
                        <div className="min-w-32 flex-1">
                          <p className="text-xs font-bold">{r.person}</p>
                          <p className="mt-0.5 text-[10px] text-muted-foreground">{r.note} • {faJalaliDateOf(r.at)} ساعت {faHourOf(r.at)}</p>
                        </div>
                        {r.amount !== null && (
                          <span className="rounded-xl bg-emerald-500/10 px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">{faToman(r.amount)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {loadErr && (
              <div className="rounded-2xl border border-rose-300 bg-rose-500/10 p-4 text-center text-sm font-bold text-rose-600 dark:border-rose-500/40 dark:text-rose-300">
                خطا در خواندن دفتر؛ دکمه «تازه‌سازی» را بزنید. اگر تکرار شد، از پنل ادمین وضعیت دیتابیس را بررسی کنید.
              </div>
            )}
            {/* فاکتورها */}
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-1 flex items-center gap-2 font-black">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Receipt className="h-5 w-5" />
                </span>
                فاکتورهای رسمی خدمات
              </h3>
              <p className="mb-4 text-[11px] text-muted-foreground">
                سهم بیمه و تخفیف از مبلغ پایه کسر و فقط مبلغ قابل‌پرداخت به‌عنوان درآمد ثبت می‌شود.
              </p>
              {!ledger ? (
                <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-amber-500" /></div>
              ) : ledger.invoices.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">هنوز فاکتوری صادر نشده است.</p>
              ) : (
                <div className="max-h-[30rem] space-y-2.5 overflow-y-auto pl-1">
                  <AnimatePresence initial={false}>
                    {ledger.invoices.filter((inv) => matchQ(inv.code, inv.patientName)).map((inv) => (
                      <motion.div
                        key={inv.code}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-wrap items-center gap-3 rounded-2xl border p-4 transition-colors hover:border-amber-400/40"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          <FileText className="h-5 w-5" />
                        </span>
                        <div className="min-w-40 flex-1">
                          <p className="font-bold">
                            {inv.patientName}
                            {" "}
                            <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>
                              {inv.code}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            مبلغ پایه: {faToman(inv.totalBase)}
                            {inv.totalInsurance > 0 && <> • سهم بیمه: −{faToman(inv.totalInsurance)}</>}
                            {inv.totalDiscount > 0 && <> • تخفیف: −{faToman(inv.totalDiscount)}</>}
                            {" • "}
                            {timeAgoFa(inv.issuedAt)}
                          </p>
                        </div>
                        <span className={cn(
                          "rounded-full border px-2.5 py-1 text-[10px] font-black",
                          inv.status === "issued"
                            ? "border-emerald-300 bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-300"
                            : "border-rose-300 bg-rose-500/10 text-rose-600 dark:border-rose-500/40 dark:text-rose-300"
                        )}>
                          {inv.status === "issued" ? "معتبر" : "لغو‌شده"}
                        </span>
                        <span className="rounded-xl bg-emerald-500/10 px-3 py-1.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
                          {faToman(inv.totalPayable)}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* ویزیت‌های پزشکان */}
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-1 flex items-center gap-2 font-black">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <Stethoscope className="h-5 w-5" />
                </span>
                ویزیت‌های پزشکان — حضوری و آنلاین
              </h3>
              <p className="mb-4 text-[11px] text-muted-foreground">
                نرخ هر پزشک از پرونده او خوانده می‌شود؛ مبلغ هر ردیف = نرخ × همان ویزیت.
              </p>
              {!ledger ? (
                <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-amber-500" /></div>
              ) : ledger.visits.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">هنوز ویزیت ثبت نشده است.</p>
              ) : (
                <div className="max-h-[26rem] space-y-2.5 overflow-y-auto pl-1">
                  {ledger.visits.filter((v) => matchQ(v.code, v.doctorName)).map((v) => (
                    <div key={v.code} className="flex flex-wrap items-center gap-3 rounded-2xl border p-4">
                      <span className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                        v.status === "done" ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30" : "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                      )}>
                        <Stethoscope className="h-5 w-5" />
                      </span>
                      <div className="min-w-40 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-bold">
                          {v.doctorName ?? "بدون پزشک"}
                          {/* مورد ۱۱-۸: نوع ویزیت با نشان رنگی مشخص */}
                          <span className={cn(
                            "rounded-full px-2 py-0.5 text-[9px] font-black",
                            v.source === "online"
                              ? "bg-sky-500/15 text-sky-600 dark:text-sky-300"
                              : "bg-teal-500/15 text-teal-600 dark:text-teal-300"
                          )}>
                            {v.source === "online" ? "ویزیت آنلاین" : "ویزیت حضوری"}
                          </span>
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          {/* مورد ۱۱-۸: کد رهگیری ویزیت */}
                          <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-black text-secondary-foreground" style={{ direction: "ltr" }}>
                            کد رهگیری: {v.code}
                          </span>
                          <span>• {faJalaliDateOf(v.doneAt || v.createdAt)} ساعت {faHourOf(v.doneAt || v.createdAt)}</span>
                          <span>({timeAgoFa(v.createdAt)})</span>
                        </p>
                      </div>
                      <span className={cn(
                        "rounded-full border px-2.5 py-1 text-[10px] font-black",
                        v.status === "done"
                          ? "border-emerald-300 bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-300"
                          : "border-sky-300 bg-sky-500/10 text-sky-600 dark:border-sky-500/40 dark:text-sky-300"
                      )}>
                        {v.status === "done" ? "تمام‌شده" : "در حال ویزیت"}
                      </span>
                      {/* مورد ۱۱-۸: مبلغ ویزیت */}
                      <span className="rounded-xl bg-emerald-500/10 px-3 py-1.5 text-xs font-black text-emerald-700 dark:text-emerald-300">
                        {faToman(v.visitRate)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ---------- درآمد روزانه + کارکرد روز (مورد ۱۱-۱ و ۱۱-۲) ---------- */}
        <TabsContent value="daily">
          <div className="space-y-5">
            {/* نمودار ۱۴ روز اخیر */}
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-1 flex items-center gap-2 font-black">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <BarChart3 className="h-5 w-5" />
                </span>
                درآمد ثبت‌شده روزانه — ۱۴ روز اخیر
              </h3>
              <p className="mb-4 text-[11px] text-muted-foreground">
                امروز: {faToman(s?.todayRevenue ?? 0)} از {toFaDigits(s?.todayInvoiceCount ?? 0)} فاکتور — تاریخ‌ها شمسی است.
              </p>
              <div className="flex h-40 items-end gap-1.5 overflow-hidden rounded-2xl bg-secondary/40 p-3" dir="ltr">
                {(ledger?.dailyIncome ?? []).slice(-14).map((d) => {
                  const max = Math.max(...(ledger?.dailyIncome ?? [{ revenue: 1 }]).map((x) => x.revenue), 1);
                  const h = Math.max(4, Math.round((d.revenue / max) * 100));
                  const [, jm, jd] = dateKeyToJalali(d.dateKey);
                  return (
                    <div key={d.dateKey} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${jalaliLabel(d.dateKey)} — ${faToman(d.revenue)}`}>
                      <span className="pointer-events-none absolute -top-1 z-10 hidden rounded-lg bg-foreground px-2 py-1 text-[9px] font-black text-background group-hover:block">
                        {faToman(d.revenue)}
                      </span>
                      <div
                        className={cn(
                          "w-full rounded-t-md transition-all duration-500",
                          d.revenue > 0 ? "bg-gradient-to-t from-emerald-500 to-teal-400" : "bg-secondary"
                        )}
                        style={{ height: `${h}%` }}
                      />
                      <span className="text-[8.5px] font-bold text-muted-foreground">{toFaDigits(jd)}/{toFaDigits(jm)}</span>
                    </div>
                  );
                })}
                {(ledger?.dailyIncome ?? []).length === 0 && (
                  <p className="w-full py-10 text-center text-xs text-muted-foreground">داده‌ای برای نمایش نیست.</p>
                )}
              </div>
            </div>

            {/* گزارش کارکرد روز انتخاب‌شده */}
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-1 flex items-center gap-2 font-black">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Receipt className="h-5 w-5" />
                </span>
                کارکرد روز انتخاب‌شده — با ساعت دقیق
              </h3>
              <p className="mb-4 text-[11px] text-muted-foreground">
                تاریخ را به شمسی انتخاب کنید؛ همه رخدادهای همان روز (فاکتور، ویزیت، سفارش، تماس) با ساعت دقیق تهران نمایش داده می‌شود.
              </p>
              <div className="mb-5 flex flex-wrap items-end gap-3">
                <div className="min-w-56 flex-1">
                  <Label>انتخاب تاریخ شمسی</Label>
                  <JalaliDateTimePicker
                    label="تاریخ کارکرد"
                    value={`${dayKey}T12:00`}
                    onChange={(v) => setDayKey(v.split("T")[0] || dayKey)}
                    accent="teal"
                  />
                </div>
                <Button variant="outline" onClick={loadDay} disabled={dayLoading} className="h-10 rounded-xl">
                  {dayLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  گزارش این روز
                </Button>
                {dayReport && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-black text-emerald-700 dark:text-emerald-300">
                      درآمد فاکتور روز: {faToman(dayReport.totals.income)}
                    </span>
                    <span className="rounded-xl bg-teal-500/10 px-3 py-2 text-xs font-black text-teal-700 dark:text-teal-300">
                      ویزیت تمام‌شده: {toFaDigits(dayReport.totals.visitsDone)} ({faToman(dayReport.totals.visitsRevenue)})
                    </span>
                    <span className="rounded-xl bg-sky-500/10 px-3 py-2 text-xs font-black text-sky-700 dark:text-sky-300">
                      سهم بیمه: {faToman(dayReport.totals.insurance)}
                    </span>
                    <span className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-700 dark:text-rose-300">
                      تخفیف: {faToman(dayReport.totals.discount)}
                    </span>
                  </div>
                )}
              </div>

              {!dayLoading && dayReport && (
                <div className="space-y-4">
                  {/* ریز فاکتورهای آن روز */}
                  {dayReport.invoices.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11px] font-black text-muted-foreground">فاکتورهای صادرشده این روز</p>
                      <div className="max-h-56 space-y-2 overflow-y-auto pl-1">
                        {dayReport.invoices.map((r) => (
                          <div key={r.code} className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-3">
                            <span className="rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-black text-amber-700 dark:text-amber-300">فاکتور</span>
                            <span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{r.code}</span>
                            <div className="min-w-32 flex-1">
                              <p className="text-xs font-bold">{r.patientName}</p>
                              <p className="mt-0.5 text-[10px] text-muted-foreground">
                                پایه {faToman(r.totalBase)} • بیمه −{faToman(r.totalInsurance)} • تخفیف −{faToman(r.totalDiscount)} • ساعت {faHourOf(r.at)}
                              </p>
                            </div>
                            <span className="rounded-xl bg-emerald-500/10 px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">{faToman(r.totalPayable)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* ریز ویزیت‌های آن روز */}
                  {dayReport.visits.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11px] font-black text-muted-foreground">ویزیت‌های این روز</p>
                      <div className="max-h-56 space-y-2 overflow-y-auto pl-1">
                        {dayReport.visits.map((r) => (
                          <div key={r.code} className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-3">
                            <span className={cn("rounded-lg px-2 py-1 text-[10px] font-black", r.source === "online" ? "bg-sky-500/10 text-sky-700 dark:text-sky-300" : "bg-teal-500/10 text-teal-700 dark:text-teal-300")}>
                              {r.source === "online" ? "آنلاین" : "حضوری"}
                            </span>
                            <span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{r.code}</span>
                            <div className="min-w-32 flex-1">
                              <p className="text-xs font-bold">{r.doctorName ?? "بدون پزشک"}</p>
                              <p className="mt-0.5 text-[10px] text-muted-foreground">
                                {r.status === "done" ? "تمام‌شده" : "در حال ویزیت"} • ساعت {r.hour}
                              </p>
                            </div>
                            <span className="rounded-xl bg-emerald-500/10 px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">{faToman(r.visitRate)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* ریز سفارش‌ها و تماس‌های آن روز */}
                  {(dayReport.orders.length > 0 || dayReport.sessions.length > 0) && (
                    <div>
                      <p className="mb-2 text-[11px] font-black text-muted-foreground">سفارش‌های دارو و تماس‌های این روز</p>
                      <div className="max-h-56 space-y-2 overflow-y-auto pl-1">
                        {dayReport.orders.map((r) => (
                          <div key={r.code} className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-3">
                            <span className="rounded-lg bg-violet-500/10 px-2 py-1 text-[10px] font-black text-violet-700 dark:text-violet-300">
                              {r.kind === "direct" ? "سفارش مستقل" : "سفارش داروخانه"}
                            </span>
                            <span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{r.code}</span>
                            <p className="min-w-32 flex-1 text-xs">{ORDER_STATUS_LABELS[r.status] ?? r.status} • ساعت {r.hour}</p>
                            <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-black", r.paymentStatus === "paid" ? "border-emerald-300 bg-emerald-500/10 text-emerald-600" : "border-amber-300 bg-amber-500/10 text-amber-600")}>
                              {r.paymentStatus === "paid" ? "پرداخت‌شده" : "پرداخت‌نشده"}
                            </span>
                          </div>
                        ))}
                        {dayReport.sessions.map((r) => (
                          <div key={r.code} className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-3">
                            <span className="rounded-lg bg-fuchsia-500/10 px-2 py-1 text-[10px] font-black text-fuchsia-700 dark:text-fuchsia-300">
                              {r.mode === "video" ? "تماس تصویری" : "تماس صوتی"}
                            </span>
                            <span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{r.code}</span>
                            <p className="min-w-32 flex-1 text-xs">{r.doctorName ?? "—"} • ساعت {r.hour}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {dayReport.invoices.length === 0 && dayReport.visits.length === 0 && dayReport.orders.length === 0 && dayReport.sessions.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">در این روز رخدادی ثبت نشده است.</p>
                  )}
                </div>
              )}
              {dayLoading && (
                <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-amber-500" /></div>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="sessions">
          <div className="rounded-3xl border bg-card p-6">
            <h3 className="mb-1 flex items-center gap-2 font-black">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400">
                <Video className="h-5 w-5" />
              </span>
              تماس‌های تصویری و صوتی
            </h3>
            <p className="mb-4 text-[11px] text-muted-foreground">
              هر تماس ویزیت آنلاین با پزشکِ مربوطه، نوع تماس (تصویری/صوتی) و وضعیت — قابل رهگیری با کد.
            </p>
            {!ledger ? (
              <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-amber-500" /></div>
            ) : ledger.onlineSessions.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">هنوز تماسی برقرار نشده است.</p>
            ) : (
              <div className="max-h-[28rem] space-y-2.5 overflow-y-auto pl-1">
                {ledger.onlineSessions.filter((x) => matchQ(x.code, x.doctorName, x.recordCode)).map((x) => (
                  <div key={x.code} className="flex flex-wrap items-center gap-3 rounded-2xl border p-4">
                    <span className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                      x.mode === "video" ? "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400" : "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                    )}>
                      <Video className="h-5 w-5" />
                    </span>
                    <div className="min-w-40 flex-1">
                      <p className="font-bold">
                        {x.doctorName ?? "بدون پزشک"}
                        {" "}
                        <span className="text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{x.code}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {x.mode === "video" ? "تماس تصویری" : "تماس صوتی"}
                        {x.recordCode && <> • پرونده <span style={{ direction: "ltr" }}>{x.recordCode}</span></>}
                        {" • "}
                        {timeAgoFa(x.createdAt)}
                      </p>
                    </div>
                    <span className={cn(
                      "rounded-full border px-2.5 py-1 text-[10px] font-black",
                      x.status === "ended"
                        ? "border-slate-300 bg-slate-500/10 text-slate-600 dark:border-slate-500/40 dark:text-slate-300"
                        : x.status === "active"
                          ? "border-emerald-300 bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-300"
                          : "border-amber-300 bg-amber-500/10 text-amber-600 dark:border-amber-500/40 dark:text-amber-300"
                    )}>
                      {x.status === "ended" ? "پایان‌یافته" : x.status === "active" ? "در حال تماس" : x.status === "missed" ? "از دست رفته" : "در انتظار"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* ---------- پرونده پرسنل ---------- */}
        <TabsContent value="staff">
          {!ledger ? (
            <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-amber-500" /></div>
          ) : ledger.staff.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">هنوز پرسنلی در سامانه ثبت نشده است.</p>
          ) : (
            <>
              <p className="mb-3 rounded-2xl border bg-card p-3 text-[11px] font-bold leading-6 text-muted-foreground">
                همه پرسنل ثبت‌شده در سامانه — با کلیک روی هر نفر، مشخصات کامل (تعداد ویزیت‌ها، نرخ، تماس‌های آنلاین، ویزیت‌های در جریان و ریز ویزیت‌ها) نمایش داده می‌شود.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                {ledger.staff.map((d, i) => (
                  <motion.button
                    key={d.doctorId}
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => setStaffDetail(d)}
                    className="rounded-3xl border bg-card p-5 text-right transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-400/60 hover:shadow-lg hover:shadow-amber-500/10"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-emerald-500/20 text-amber-700 dark:text-amber-300">
                        <UserRound className="h-6 w-6" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 font-black">{d.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {d.specialty} • <span style={{ direction: "ltr" }}>{d.username}</span>
                          {d.isInPerson && <span className="rounded-full bg-teal-500/10 px-2 py-0.5 text-[9px] font-black text-teal-600 dark:text-teal-300">حضوری</span>}
                          {d.isOnline && <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[9px] font-black text-sky-600 dark:text-sky-300">آنلاین</span>}
                        </p>
                      </div>
                      <span className="rounded-xl bg-emerald-500/10 px-3 py-1.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
                        {faToman(d.revenue)}
                      </span>
                    </div>
                    <div className="mt-3.5 grid grid-cols-4 gap-2 text-center">
                      {[
                        { label: "ویزیت تمام‌شده", value: d.doneVisits },
                        { label: "در جریان", value: d.activeVisits },
                        { label: "تماس آنلاین", value: d.onlineVisits },
                        { label: "نرخ ویزیت", value: d.visitRate },
                      ].map((c) => (
                        <div key={c.label} className="rounded-xl bg-secondary/60 px-1.5 py-2">
                          <p className="text-xs font-black">{c.label === "نرخ ویزیت" ? faToman(c.value) : toFaDigits(c.value)}</p>
                          <p className="mt-0.5 text-[9px] font-semibold text-muted-foreground">{c.label}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2.5 text-[10px] text-muted-foreground">
                      {d.lastVisitAt ? `آخرین ویزیت: ${timeAgoFa(d.lastVisitAt)}` : "هنوز ویزیت تمام‌شده‌ای ندارد"}
                      {" • کلیک = مشخصات کامل"}
                    </p>
                  </motion.button>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {/* ---------- دارو و پیک ---------- */}
        <TabsContent value="orders">
          <div className="rounded-3xl border bg-card p-6">
            <h3 className="mb-1 flex items-center gap-2 font-black">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
                <Truck className="h-5 w-5" />
              </span>
              سفارش‌های داروخانه و پیک
            </h3>
            <p className="mb-4 text-[11px] text-muted-foreground">
              وضعیت پرداخت هر مرسوله (پرداخت در محل/آنلاین) و پرونده مرتبط — قابل پیگیری با کد.
            </p>
            {!ledger ? (
              <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-amber-500" /></div>
            ) : ledger.orders.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">هنوز سفارشی ثبت نشده است.</p>
            ) : (
              <div className="max-h-[30rem] space-y-2.5 overflow-y-auto pl-1">
                {ledger.orders.filter((o) => matchQ(o.code, o.recordCode)).map((o) => (
                  <div key={o.code} className="flex flex-wrap items-center gap-3 rounded-2xl border p-4">
                    <span className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                      o.kind === "direct" ? "bg-violet-500/15 text-violet-600 dark:text-violet-400" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    )}>
                      <Package className="h-5 w-5" />
                    </span>
                    <div className="min-w-36 flex-1">
                      <p className="font-bold">
                        {o.kind === "direct" ? "سفارش مستقل دارو" : "سفارش داروخانه"}
                        {" "}
                        <span className="text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{o.code}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {o.recordCode ? <>پرونده <span style={{ direction: "ltr" }}>{o.recordCode}</span> • </> : null}
                        {o.paymentMethod === "card" || o.paymentMethod === "online" ? "پرداخت کارت به کارت" : "پرداخت در محل با کارتخوان"} • {timeAgoFa(o.createdAt)}
                      </p>
                    </div>
                    <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", ORDER_STATUS_CLASSES[o.status] ?? "")}>
                      {ORDER_STATUS_LABELS[o.status] ?? o.status}
                    </span>
                    <span className={cn(
                      "rounded-full border px-2.5 py-1 text-[10px] font-black",
                      o.paymentStatus === "paid"
                        ? "border-emerald-300 bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-300"
                        : "border-amber-300 bg-amber-500/10 text-amber-600 dark:border-amber-500/40 dark:text-amber-300"
                    )}>
                      {o.paymentStatus === "paid" ? "پرداخت‌شده" : "پرداخت‌نشده"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* ---------- تنظیمات ---------- */}
        <TabsContent value="settings">
          <div className="mx-auto grid max-w-3xl gap-5">
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-4 font-black">تغییر اطلاعات ورود حسابدار</h3>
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
              <Button onClick={changePw} disabled={busy || current.length < 1 || next.length < 8} className="mt-4 h-11 rounded-xl bg-gradient-to-l from-amber-600 to-yellow-500 text-white hover:opacity-95">
                {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Check className="h-4.5 w-4.5" />}
                ذخیره تغییرات
              </Button>
              {defaultPw && (
                <p className="mt-3 rounded-xl border border-amber-300/60 bg-amber-500/10 px-3.5 py-2.5 text-[11px] font-semibold leading-6 text-amber-700 dark:border-amber-500/40 dark:text-amber-300">
                  اعتبارنامه حسابدار هنوز مقداردهی نشده است — از اسکریپت «set-panel-credentials» استفاده کنید و پس از اولین ورود، رمز را عوض کنید.
                </p>
              )}
            </div>
            <div className="rounded-3xl border border-dashed border-rose-300 p-6 dark:border-rose-500/40">
              <h3 className="mb-2 font-black text-rose-600 dark:text-rose-300">خروج از پنل</h3>
              <Button onClick={logout} variant="outline" className="rounded-xl border-rose-300 text-rose-600 hover:bg-rose-500/10">
                <LogOut className="h-4 w-4" />
                خروج
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* مورد ۱۱-۹: دیالوگ مشخصات کامل پرسنل */}
      <Dialog open={Boolean(staffDetail)} onOpenChange={(v) => !v && setStaffDetail(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-2xl" dir="rtl">
          {staffDetail && (
            <>
              <DialogTitle className="flex items-center gap-3 text-sm font-black">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-emerald-500/20 text-amber-700 dark:text-amber-300">
                  <UserRound className="h-5 w-5" />
                </span>
                <span>
                  {staffDetail.name}
                  <span className="mt-0.5 block text-[11px] font-semibold text-muted-foreground">
                    {staffDetail.specialty} • <span style={{ direction: "ltr" }}>{staffDetail.username}</span>
                  </span>
                </span>
              </DialogTitle>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  { label: "ویزیت تمام‌شده", value: toFaDigits(staffDetail.doneVisits), tint: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
                  { label: "ویزیت در جریان", value: toFaDigits(staffDetail.activeVisits), tint: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
                  {
                    label: "تماس آنلاین (تصویری/صوتی)",
                    value: `${toFaDigits(ledger?.onlineSessions.filter((x) => x.doctorId === staffDetail.doctorId && x.mode === "video").length ?? 0)} / ${toFaDigits(ledger?.onlineSessions.filter((x) => x.doctorId === staffDetail.doctorId && x.mode !== "video").length ?? 0)}`,
                    tint: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300",
                  },
                  { label: "نرخ ویزیت", value: faToman(staffDetail.visitRate), tint: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
                  { label: "درآمد ویزیت‌ها", value: faToman(staffDetail.revenue), tint: "bg-teal-500/10 text-teal-700 dark:text-teal-300" },
                  { label: "آخرین ویزیت", value: staffDetail.lastVisitAt ? `${faJalaliDateOf(staffDetail.lastVisitAt)} ساعت ${faHourOf(staffDetail.lastVisitAt)}` : "—", tint: "bg-secondary text-secondary-foreground" },
                ].map((c) => (
                  <div key={c.label} className={cn("rounded-2xl px-3 py-2.5", c.tint)}>
                    <p className="text-sm font-black">{c.value}</p>
                    <p className="mt-0.5 text-[9.5px] font-semibold opacity-80">{c.label}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="mb-2 text-[11px] font-black text-muted-foreground">ریز ویزیت‌های این پرسنل</p>
                <div className="max-h-64 space-y-2 overflow-y-auto pl-1">
                  {(ledger?.visits ?? [])
                    .filter((v) => v.doctorId === staffDetail.doctorId)
                    .map((v) => (
                      <div key={v.code} className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-3">
                        <span className={cn("rounded-lg px-2 py-1 text-[10px] font-black", v.source === "online" ? "bg-sky-500/10 text-sky-700 dark:text-sky-300" : "bg-teal-500/10 text-teal-700 dark:text-teal-300")}>
                          {v.source === "online" ? "آنلاین" : "حضوری"}
                        </span>
                        <span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-black text-muted-foreground" style={{ direction: "ltr" }}>{v.code}</span>
                        <p className="min-w-32 flex-1 text-[11px]">
                          {v.status === "done" ? "تمام‌شده" : "در حال ویزیت"} • {faJalaliDateOf(v.doneAt || v.createdAt)} ساعت {faHourOf(v.doneAt || v.createdAt)}
                        </p>
                        <span className="rounded-xl bg-emerald-500/10 px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">{faToman(v.visitRate)}</span>
                      </div>
                    ))}
                  {(ledger?.visits ?? []).filter((v) => v.doctorId === staffDetail.doctorId).length === 0 && (
                    <p className="py-6 text-center text-xs text-muted-foreground">ویزیتی برای این پرسنل ثبت نشده است.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
