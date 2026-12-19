"use client";

/* ============================================================
   پنل روانشناس/مشاور — مستقل از پزشک، ادمین و حسابدار
   - ورود با یوزرنیم و پسوردی که ادمین از پنل مدیریت تعریف می‌کند
   - رنگ‌بندی اختصاصی (ارکیده/سرخابی) + لودینگ و تم مستقل مثل بقیه پنل‌ها
   - منوی «مراجعین»: فقط مراجعینی که ادمین با «ارسال برای مشاور»
     برای «این» مشاور فرستاده — نه همهٔ درخواست‌ها
   - کلیک روی هر مراجع → تمام اطلاعات فرم + اقدام‌ها:
       • تماس صوتی درون‌سایتی (ساخت روم CR-XXXXXX)
       • ساخت لینک گوگل‌میت و اشتراک‌گذاری با مراجع
       • شروع مشاوره / انجام شد / لغو
   - اطلاع‌رسانی مراجع جدید: اعلان مرورگر (گوگل کروم) + زنگ + بله/تلگرام
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BellOff,
  Brain,
  Check,
  Clock3,
  ExternalLink,
  Eye,
  EyeOff,
  Fingerprint,
  Hash,
  Loader2,
  LogOut,
  MessageCircleMore,
  Phone,
  PhoneCall,
  Send,
  Settings2,
  ShieldCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PanelThemeController, PanelThemeToggle } from "@/components/panel-theme";
import { clearRoleToken, postJSON, publicFetch } from "@/lib/api-client";
import { unlockAudio, playChime } from "@/lib/sounds";
import { toFaDigits, timeAgoFa } from "@/lib/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/* ---------- انواع ---------- */
interface PsychProfile {
  id: string;
  name: string;
  title: string;
  bio: string;
  username: string;
  hasPhoto: boolean;
  notify: { enabled: boolean; baleToken: string; baleChat: string; tgToken: string; tgChat: string };
}

interface ClientRow {
  id: string;
  trackCode: string;
  name: string;
  phone: string;
  age: number | null;
  topic: string;
  preferredTime: string | null;
  description: string;
  status: string;
  meetLink: string | null;
  callStatus: string;
  callRoomCode: string;
  createdAt: string;
  sentAt: string | null;
}

const CLIENT_STATUS: Record<string, { label: string; cls: string }> = {
  sent: { label: "ارسال‌شده", cls: "border-fuchsia-400/60 bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300" },
  in_progress: { label: "در حال مشاوره", cls: "border-amber-400/60 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  done: { label: "انجام شد", cls: "border-emerald-400/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  cancelled: { label: "لغو شده", cls: "border-slate-400/60 bg-slate-500/10 text-muted-foreground" },
};

/* لینک گوگل‌میت تصادفی — xxx-xxxx-xxx */
function makeMeetLink(): string {
  const chars = "abcdefghijkmnopqrstuvwxyz";
  const part = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `https://meet.google.com/${part(3)}-${part(4)}-${part(3)}`;
}

export function PsychDashboardView() {
  const [logged, setLogged] = useState<"checking" | "out" | "in">("checking");

  useEffect(() => {
    publicFetch("/api/psych/me")
      .then(() => setLogged("in"))
      .catch(() => setLogged("out"));
  }, []);

  return (
    <div className="relative min-h-screen">
      <PanelThemeController panel="psychologist" />
      {logged === "checking" && (
        <div className="flex min-h-screen items-center justify-center">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-fuchsia-500 border-t-transparent" aria-label="در حال بارگذاری" />
        </div>
      )}
      {logged === "out" && <PsychLogin onLogin={() => setLogged("in")} />}
      {logged === "in" && <PsychDashboard onLogout={() => setLogged("out")} />}
    </div>
  );
}

/* ============================================================
   ورود — قاب گرادیانی ارکیده‌ای، هم‌خانوادهٔ بقیهٔ درگاه‌ها
   ============================================================ */
function PsychLogin({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);

  const login = async () => {
    if (busy) return;
    setBusy(true);
    unlockAudio();
    try {
      await postJSON("/api/psych/login", { username, password });
      toast.success("خوش آمدید!");
      onLogin();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ورود");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      {/* هاله‌های نور متحرک */}
      <motion.span aria-hidden className="pointer-events-none absolute top-1/4 right-1/5 h-72 w-72 rounded-full bg-fuchsia-500/15 blur-3xl" animate={{ x: [0, 30, 0], opacity: [0.5, 0.8, 0.5] }} transition={{ duration: 8, repeat: Infinity }} />
      <motion.span aria-hidden className="pointer-events-none absolute bottom-1/4 left-1/5 h-64 w-64 rounded-full bg-purple-500/15 blur-3xl" animate={{ x: [0, -25, 0], opacity: [0.4, 0.7, 0.4] }} transition={{ duration: 9, repeat: Infinity }} />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative w-full max-w-md rounded-[2rem] border border-fuchsia-400/30 bg-card/90 p-7 shadow-2xl shadow-fuchsia-500/10 backdrop-blur sm:p-9"
      >
        <div className="mb-6 text-center">
          <motion.span
            animate={{ rotate: [0, -6, 6, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            className="mx-auto mb-4 flex h-18 w-18 items-center justify-center rounded-[1.6rem] bg-gradient-to-br from-fuchsia-600 via-purple-500 to-violet-600 p-4 text-white shadow-xl shadow-fuchsia-500/30"
          >
            <Brain className="h-9 w-9" />
          </motion.span>
          <h1 className="text-xl font-black">ورود مشاور و روانشناس</h1>
          <p className="mt-1.5 text-xs font-semibold leading-6 text-muted-foreground">
            یوزرنیم و پسورد شما را مدیر سامانه از پنل مدیریت تعریف می‌کند
          </p>
        </div>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="psy-user" className="text-xs font-black">نام کاربری</Label>
            <div className="relative">
              <Fingerprint className="pointer-events-none absolute right-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="psy-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="نام کاربری شما"
                className="h-12 rounded-xl pr-10 text-left"
                style={{ direction: "ltr" }}
                autoComplete="username"
                onKeyDown={(e) => e.key === "Enter" && void login()}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="psy-pass" className="text-xs font-black">رمز عبور</Label>
            <div className="relative">
              <Hash className="pointer-events-none absolute right-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="psy-pass"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-12 rounded-xl pl-10 pr-10 text-left"
                style={{ direction: "ltr" }}
                autoComplete="current-password"
                onKeyDown={(e) => e.key === "Enter" && void login()}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? "پنهان کردن رمز" : "نمایش رمز"}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPass ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
              </button>
            </div>
          </div>
          <Button
            onClick={login}
            disabled={busy || !username || !password}
            className="h-12 w-full rounded-xl bg-gradient-to-l from-fuchsia-600 via-purple-500 to-violet-600 text-base text-white hover:opacity-95"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Brain className="h-5 w-5" />}
            ورود به پنل مشاور
          </Button>
        </div>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-[10.5px] font-bold text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          گفت‌وگوها و اطلاعات مراجعین کاملاً محرمانه باقی می‌ماند
        </p>
      </motion.div>
    </div>
  );
}

/* ============================================================
   داشبورد مشاور
   ============================================================ */
function PsychDashboard({ onLogout }: { onLogout: () => void }) {
  const [profile, setProfile] = useState<PsychProfile | null>(null);
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [counts, setCounts] = useState<{ all: number; new: number; in_progress: number; done: number; cancelled: number } | null>(null);
  const [filter, setFilter] = useState<"all" | "sent" | "in_progress" | "done" | "cancelled">("all");
  const [detail, setDetail] = useState<ClientRow | null>(null);
  const [busyId, setBusyId] = useState("");
  const [tab, setTab] = useState<"clients" | "settings">("clients");
  const [perm, setPerm] = useState<string>("default");
  const [photoVer, setPhotoVer] = useState(0);
  const knownRef = useRef<Set<string> | null>(null);
  const firstLoadRef = useRef(true);

  const notifyBrowser = useCallback((title: string, body: string) => {
    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body, icon: "/dr247-icon-192.png" });
      }
    } catch {
      /* اعلان حیاتی نیست */
    }
  }, []);

  const loadClients = useCallback(
    (announce: boolean) => {
      publicFetch<{ requests: ClientRow[]; counts: { all: number; new: number; in_progress: number; done: number; cancelled: number } }>(
        "/api/psych/clients"
      )
        .then((r) => {
          setClients(r.requests);
          setCounts(r.counts);
          /* اعلان مراجع جدید — فقط بعد از اولین بارگذاری */
          if (!firstLoadRef.current && announce) {
            const fresh = r.requests.filter((x) => x.status === "sent" && !knownRef.current?.has(x.id));
            if (fresh.length > 0) {
              unlockAudio();
              playChime();
              notifyBrowser(
                "مراجع جدید",
                `${fresh.length.toLocaleString("fa-IR")} مراجع جدید برای مشاوره ارسال شده است`
              );
            }
          }
          knownRef.current = new Set(r.requests.map((x) => x.id));
          firstLoadRef.current = false;
        })
        .catch(() => setClients([]));
    },
    [notifyBrowser]
  );

  useEffect(() => {
    publicFetch<{ psychologist: PsychProfile }>("/api/psych/me")
      .then((r) => setProfile(r.psychologist))
      .catch(() => {});
    loadClients(false);
    setPerm(typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default");
  }, [loadClients]);

  /* polling سبک — مراجع جدید سریع دیده می‌شوند */
  useEffect(() => {
    const t = setInterval(() => loadClients(true), 15_000);
    return () => clearInterval(t);
  }, [loadClients]);

  const enableBrowserNotifications = async () => {
    try {
      if (!("Notification" in window)) {
        toast.error("مرورگر شما از اعلان پشتیبانی نمی‌کند");
        return;
      }
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p === "granted") toast.success("اعلان مرورگر فعال شد");
      else if (p === "denied") toast.error("اجازه اعلان داده نشد؛ از تنظیمات مرورگر فعال کنید");
    } catch {
      toast.error("فعال‌سازی اعلان ممکن نشد");
    }
  };

  const logout = async () => {
    try {
      await publicFetch("/api/psych/logout", { method: "DELETE" });
    } catch {
      /* ignore */
    }
    clearRoleToken("psychologist");
    toast.success("از پنل خارج شدید");
    onLogout();
  };

  const patchClient = async (id: string, action: "start" | "done" | "cancelled") => {
    if (busyId) return;
    setBusyId(id);
    try {
      await publicFetch("/api/psych/clients", { method: "PATCH", body: JSON.stringify({ id, action }) });
      toast.success(action === "done" ? "مشاوره «انجام شد» ثبت گردید" : action === "cancelled" ? "مشاوره لغو شد" : "وضعیت به «در حال مشاوره» تغییر کرد");
      setDetail((d) => (d && d.id === id ? { ...d, status: action === "start" ? "in_progress" : action } : d));
      loadClients(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyId("");
    }
  };

  const saveMeetLink = async (id: string, link: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      /* meetLink از همان API clients با اکشن اختصاصی ذخیره می‌شود */
      await publicFetch("/api/psych/clients", { method: "PATCH", body: JSON.stringify({ id, action: "meet", meetLink: link }) });
      toast.success("لینک گوگل‌میت ذخیره شد؛ مراجع در صفحهٔ پیگیری می‌بیند");
      setDetail((d) => (d && d.id === id ? { ...d, meetLink: link } : d));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ذخیره لینک");
    } finally {
      setBusyId("");
    }
  };

  const callAction = async (id: string, action: "create" | "end") => {
    if (busyId) return;
    setBusyId(id);
    try {
      const r = await postJSON<{ roomCode?: string }>("/api/psych/call", { id, action });
      if (action === "create" && r.roomCode) {
        toast.success("اتاق تماس صوتی باز شد؛ مراجع از صفحهٔ پیگیری می‌تواند بپیوندد", { duration: 5000 });
        /* همین لحظه مشاور وارد اتاق می‌شود */
        window.location.href = `/?view=psych-room&code=${encodeURIComponent(r.roomCode)}&side=psych`;
      } else {
        toast.success("اتاق تماس بسته شد؛ تماس دیگر جریان ندارد");
        setDetail((d) => (d && d.id === id ? { ...d, callStatus: "ended" } : d));
        loadClients(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در اتاق تماس");
    } finally {
      setBusyId("");
    }
  };

  const visible = (clients ?? []).filter((r) => filter === "all" || r.status === filter);
  const newCount = counts?.new ?? 0;

  return (
    <div className="relative min-h-screen pb-14">
      {/* ============ سربرگ پنل — تصویر و نام مشاور ============ */}
      <header className="sticky top-0 z-30 border-b border-fuchsia-400/20 bg-card/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <span className="relative shrink-0">
            {profile?.hasPhoto ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={`/api/psych/photo?v=${photoVer}`}
                alt={profile.name}
                className="h-11 w-11 rounded-full border-2 border-fuchsia-400/60 object-cover shadow-md"
              />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
                <Brain className="h-5.5 w-5.5" />
              </span>
            )}
            <span className="absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-black">{profile?.name ?? "مشاور"}</p>
            <p className="truncate text-[11px] font-semibold text-fuchsia-600 dark:text-fuchsia-300">
              {profile?.title ?? "روانشناس"} • پنل مشاوره دکتر۲۴۷
            </p>
          </div>

          {/* اعلان مرورگر — مورد خواستهٔ مشاور */}
          <button
            type="button"
            onClick={() => void enableBrowserNotifications()}
            title={perm === "granted" ? "اعلان مرورگر فعال است" : "فعال‌کردن اعلان مرورگر"}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full border transition-all active:scale-90",
              perm === "granted"
                ? "border-emerald-400/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                : "border-border bg-card text-muted-foreground hover:border-fuchsia-400/60 hover:text-fuchsia-600"
            )}
          >
            {perm === "granted" ? <Bell className="h-4.5 w-4.5" /> : <BellOff className="h-4.5 w-4.5" />}
          </button>
          <PanelThemeToggle panel="psychologist" />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void logout()}
            className="h-9 rounded-xl border-rose-300/60 text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            <span className="whitespace-nowrap">خروج</span>
          </Button>
        </div>

        {/* زبانه‌ها — مراجعین / تنظیمات */}
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 pb-2 sm:px-6">
          {([
            { k: "clients", label: "مراجعین", icon: Users, badge: newCount },
            { k: "settings", label: "تنظیمات", icon: Settings2, badge: 0 },
          ] as const).map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => {
                setTab(t.k);
                /* خواست مدیر: با هر کلیک، صفحه به ابتدای بخش بارگذاری‌شده برود */
                try {
                  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
                } catch {
                  window.scrollTo(0, 0);
                }
              }}
              className={cn(
                "relative flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition-all",
                tab === t.k
                  ? "bg-gradient-to-l from-fuchsia-600 to-purple-500 text-white shadow-md shadow-fuchsia-500/25"
                  : "bg-card text-muted-foreground hover:border-fuchsia-400/50 hover:text-fuchsia-600 border border-transparent hover:border-current/30"
              )}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {t.badge > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-black text-amber-950">
                  {toFaDigits(t.badge)}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        {tab === "clients" && (
          <ClientsSection
            clients={clients}
            counts={counts}
            filter={filter}
            setFilter={setFilter}
            visible={visible}
            onOpen={setDetail}
            busyId={busyId}
          />
        )}
        {tab === "settings" && profile && (
          <SettingsSection
            profile={profile}
            onSaved={(p) => setProfile(p)}
            perm={perm}
            onEnableNotifications={() => void enableBrowserNotifications()}
          />
        )}
      </main>

      {/* ============ جزئیات مراجع ============ */}
      <Dialog open={Boolean(detail)} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto rounded-[1.75rem]">
          {detail && (
            <ClientDetail
              row={detail}
              busy={busyId === detail.id}
              onClose={() => setDetail(null)}
              onStatus={(a) => void patchClient(detail.id, a)}
              onSaveMeet={(link) => void saveMeetLink(detail.id, link)}
              onCall={(a) => void callAction(detail.id, a)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   فهرست مراجعین
   ============================================================ */
function ClientsSection({
  clients,
  counts,
  filter,
  setFilter,
  visible,
  onOpen,
}: {
  clients: ClientRow[] | null;
  counts: { all: number; new: number; in_progress: number; done: number; cancelled: number } | null;
  filter: "all" | "sent" | "in_progress" | "done" | "cancelled";
  setFilter: (f: "all" | "sent" | "in_progress" | "done" | "cancelled") => void;
  visible: ClientRow[];
  onOpen: (r: ClientRow) => void;
  busyId: string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-fuchsia-400/25 bg-gradient-to-l from-fuchsia-500/[0.07] to-purple-500/[0.05] p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
            <Users className="h-5.5 w-5.5" />
          </span>
          <div>
            <p className="text-sm font-black">مراجعین شما</p>
            <p className="text-[10.5px] text-muted-foreground">مراجعینی که مدیریت برای مشاوره به شما ارسال کرده است</p>
          </div>
        </div>
        {counts && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black">
            <span className="rounded-full bg-fuchsia-500/15 px-3 py-1 text-fuchsia-600 dark:text-fuchsia-300">جدید: {toFaDigits(counts.new)}</span>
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
          { k: "sent", label: "جدید" },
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
                ? "border-fuchsia-500 bg-fuchsia-600 text-white shadow-md shadow-fuchsia-500/25"
                : "bg-background text-muted-foreground hover:border-fuchsia-400/60 hover:text-fuchsia-600"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {clients === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-fuchsia-500" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-fuchsia-400/40 bg-fuchsia-500/[0.04] p-10 text-center">
          <span className="mx-auto mb-3 flex h-13 w-13 items-center justify-center rounded-2xl bg-fuchsia-500/15 p-3 text-fuchsia-600 dark:text-fuchsia-300">
            <Users className="h-6 w-6" />
          </span>
          <p className="text-sm font-black">هنوز مراجعی برای شما ارسال نشده است</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-muted-foreground">
            وقتی مدیریت درخواستی را با دکمهٔ «ارسال برای مشاور» به شما بفرستد، همین‌جا با اعلان نمایش داده می‌شود.
          </p>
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
              onClick={() => onOpen(r)}
              className="group flex flex-col gap-2 rounded-2xl border bg-card p-3.5 text-right transition-all duration-300 hover:border-fuchsia-400/60 hover:shadow-lg hover:shadow-fuchsia-500/10"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
                    <Brain className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-black">{r.name}</p>
                    <p className="text-[10px] text-muted-foreground" style={{ direction: "ltr", textAlign: "right" }}>
                      {toFaDigits(r.phone)}
                    </p>
                  </div>
                </div>
                <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-black", CLIENT_STATUS[r.status]?.cls)}>
                  {CLIENT_STATUS[r.status]?.label ?? r.status}
                </span>
              </div>
              <p className="line-clamp-1 rounded-lg bg-muted/40 px-2 py-1.5 text-[10.5px] font-bold text-muted-foreground">
                موضوع: {r.topic}
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] text-muted-foreground/80">{timeAgoFa(r.sentAt ?? r.createdAt)}</span>
                {r.callStatus === "open" && (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-black text-emerald-600 dark:text-emerald-300">
                    <PhoneCall className="h-3 w-3" />
                    روم تماس باز است
                  </span>
                )}
              </div>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   جزئیات یک مراجع + اقدام‌ها
   ============================================================ */
function ClientDetail({
  row,
  busy,
  onClose,
  onStatus,
  onSaveMeet,
  onCall,
}: {
  row: ClientRow;
  busy: boolean;
  onClose: () => void;
  onStatus: (a: "start" | "done" | "cancelled") => void;
  onSaveMeet: (link: string) => void;
  onCall: (a: "create" | "end") => void;
}) {
  const [meet, setMeet] = useState(row.meetLink ?? "");

  return (
    <div className="space-y-3 text-xs">
      <DialogTitle className="flex items-center gap-2 text-base font-black">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
          <Brain className="h-4.5 w-4.5" />
        </span>
        پروندهٔ مراجع — {row.name}
      </DialogTitle>

      <div className="space-y-2">
        {[
          { label: "کد پیگیری", value: row.trackCode, ltr: true },
          { label: "موبایل", value: toFaDigits(row.phone), ltr: true },
          ...(row.age ? [{ label: "سن", value: toFaDigits(row.age) }] : []),
          { label: "موضوع مشاوره", value: row.topic },
          ...(row.preferredTime ? [{ label: "زمان مناسب تماس", value: row.preferredTime }] : []),
          { label: "زمان ثبت", value: new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(row.createdAt)) },
        ].map((r) => (
          <div key={r.label} className="flex items-start justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2">
            <span className="shrink-0 font-bold text-muted-foreground">{r.label}</span>
            <span className="text-left font-black" style={r.ltr ? { direction: "ltr" } : undefined}>{r.value}</span>
          </div>
        ))}
        <div className="rounded-xl bg-muted/40 px-3 py-2">
          <p className="mb-1 font-bold text-muted-foreground">توضیح مراجع در فرم</p>
          <p className="whitespace-pre-wrap font-semibold leading-6">{row.description}</p>
        </div>
      </div>

      {/* ============ تماس صوتی درون‌سایتی ============ */}
      <div className="rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/[0.05] p-3.5">
        <p className="mb-2.5 flex items-center gap-1.5 text-[12px] font-black">
          <PhoneCall className="h-4 w-4 text-fuchsia-500" />
          تماس صوتی درون‌سایتی
        </p>
        {row.callStatus === "open" ? (
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              اتاق تماس باز است — کد <span style={{ direction: "ltr" }}>{row.callRoomCode}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => { window.location.href = `/?view=psych-room&code=${encodeURIComponent(row.callRoomCode)}&side=psych`; }}
                className="h-9 rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 text-white"
              >
                <Phone className="h-4 w-4" />
                ورود به اتاق تماس
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => onCall("end")}
                className="h-9 rounded-xl border-rose-300 text-rose-600 hover:bg-rose-500/10"
              >
                <X className="h-4 w-4" />
                بستن اتاق تماس
              </Button>
            </div>
          </div>
        ) : (
          <Button
            onClick={() => onCall("create")}
            disabled={busy}
            className="h-10 w-full rounded-xl bg-gradient-to-l from-fuchsia-600 to-purple-500 text-white hover:opacity-95"
          >
            {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <PhoneCall className="h-4.5 w-4.5" />}
            ساخت اتاق تماس صوتی و ورود به آن
          </Button>
        )}
      </div>

      {/* ============ گوگل‌میت — اگر تماس درون‌سایتی را نخواستند ============ */}
      <div className="rounded-2xl border border-sky-400/30 bg-sky-500/[0.05] p-3.5">
        <p className="mb-2 flex items-center gap-1.5 text-[12px] font-black">
          <Video className="h-4 w-4 text-sky-500" />
          گفت‌وگو با گوگل‌میت (اختیاری)
        </p>
        <p className="mb-2 text-[10.5px] leading-5 text-muted-foreground">
          اگر تمایل به گفت‌وگو در بستر سایت نداشتید، لینک بسازید و ذخیره کنید؛ مراجع همان را در صفحهٔ پیگیری می‌بیند.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={meet}
            onChange={(e) => setMeet(e.target.value)}
            placeholder="https://meet.google.com/xxx-xxxx-xxx"
            className="h-9 flex-1 rounded-xl text-left text-[11px]"
            style={{ direction: "ltr" }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => setMeet(makeMeetLink())}
            className="h-9 rounded-xl border-sky-400/60 text-sky-600 hover:bg-sky-500/10"
          >
            <Settings2 className="h-3.5 w-3.5" />
            ساخت لینک
          </Button>
          <Button
            onClick={() => meet.trim().startsWith("http") && onSaveMeet(meet.trim())}
            disabled={busy || !meet.trim().startsWith("http")}
            className="h-9 rounded-xl bg-sky-600 text-white hover:bg-sky-500"
          >
            <Send className="h-3.5 w-3.5" />
            ذخیره
          </Button>
        </div>
        {row.meetLink && (
          <a
            href={row.meetLink}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex items-center gap-1 text-[10.5px] font-bold text-sky-600 hover:underline dark:text-sky-300"
          >
            <ExternalLink className="h-3 w-3" />
            باز کردن لینک ذخیره‌شده
          </a>
        )}
      </div>

      {/* ============ تغییر وضعیت ============ */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {row.status === "sent" && (
            <Button size="sm" disabled={busy} onClick={() => onStatus("start")} className="h-8 rounded-lg border border-amber-400/60 bg-transparent text-amber-600 hover:bg-amber-500/10 dark:text-amber-300">
              <Clock3 className="h-3.5 w-3.5" />
              شروع مشاوره
            </Button>
          )}
          {row.status !== "done" && row.status !== "cancelled" && (
            <Button size="sm" disabled={busy} onClick={() => onStatus("done")} className="h-8 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500">
              <Check className="h-3.5 w-3.5" />
              انجام شد
            </Button>
          )}
          {row.status !== "cancelled" && row.status !== "done" && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus("cancelled")} className="h-8 rounded-lg border-rose-300 text-rose-600 hover:bg-rose-500/10">
              <X className="h-3.5 w-3.5" />
              لغو
            </Button>
          )}
        </div>
        <Button size="sm" variant="outline" onClick={onClose} className="h-8 rounded-lg">
          بستن
        </Button>
      </div>
    </div>
  );
}

/* ============================================================
   تنظیمات — اعلان بله/تلگرام شخصی + اعلان مرورگر + رمز
   ============================================================ */
function SettingsSection({
  profile,
  onSaved,
  perm,
  onEnableNotifications,
}: {
  profile: PsychProfile;
  onSaved: (p: PsychProfile) => void;
  perm: string;
  onEnableNotifications: () => void;
}) {
  const [enabled, setEnabled] = useState(profile.notify.enabled);
  const [baleToken, setBaleToken] = useState(profile.notify.baleToken);
  const [baleChat, setBaleChat] = useState(profile.notify.baleChat);
  const [tgToken, setTgToken] = useState(profile.notify.tgToken);
  const [tgChat, setTgChat] = useState(profile.notify.tgChat);
  const [newPass, setNewPass] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await publicFetch("/api/psych/me", {
        method: "PATCH",
        body: JSON.stringify({
          enabled,
          baleToken,
          baleChat,
          tgToken,
          tgChat,
          ...(newPass.trim().length >= 6 ? { newPassword: newPass.trim() } : {}),
        }),
      });
      toast.success(newPass.trim() ? "تنظیمات و رمز عبور ذخیره شد" : "تنظیمات اعلان ذخیره شد");
      setNewPass("");
      onSaved({
        ...profile,
        notify: { enabled, baleToken, baleChat, tgToken, tgChat },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ذخیره");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10">
      {/* اعلان مرورگر */}
      <div className="rounded-3xl border bg-card p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
            <Bell className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black">اعلان مرورگر (گوگل کروم)</p>
            <p className="text-[10.5px] text-muted-foreground">با ارسال هر مراجع جدید، اعلان روی دسکتاپ/موبایل شما می‌آید</p>
          </div>
        </div>
        {perm === "granted" ? (
          <p className="flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            اعلان مرورگر فعال است — با بستن پنل هم اعلان می‌گیرید (تا وقتی تب باز باشد)
          </p>
        ) : (
          <Button onClick={onEnableNotifications} className="h-10 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500">
            <Bell className="h-4.5 w-4.5" />
            فعال‌سازی اعلان مرورگر
          </Button>
        )}
      </div>

      {/* بله/تلگرام شخصی */}
      <div className="rounded-3xl border bg-card p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
              <MessageCircleMore className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-black">پیام در بله و تلگرام</p>
              <p className="text-[10.5px] text-muted-foreground">هر مراجع جدید، در رباتِ خودتان پیام می‌شود</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black">{enabled ? "فعال" : "خاموش"}</span>
            <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="فعال‌سازی اعلان پیام‌رسان" />
          </div>
        </div>
        <AnimatePresence initial={false}>
          {enabled && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black">توکن ربات بله</Label>
                  <Input value={baleToken} onChange={(e) => setBaleToken(e.target.value)} placeholder="از @BotFather در بله" className="h-10 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black">شناسه چت بله</Label>
                  <Input value={baleChat} onChange={(e) => setBaleChat(e.target.value)} placeholder="chat_id شما" className="h-10 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black">توکن ربات تلگرام</Label>
                  <Input value={tgToken} onChange={(e) => setTgToken(e.target.value)} placeholder="از @BotFather تلگرام" className="h-10 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black">شناسه چت تلگرام</Label>
                  <Input value={tgChat} onChange={(e) => setTgChat(e.target.value)} placeholder="chat_id شما" className="h-10 rounded-xl text-left text-[11px]" style={{ direction: "ltr" }} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* رمز جدید */}
      <div className="rounded-3xl border bg-card p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Settings2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black">تغییر رمز عبور</p>
            <p className="text-[10.5px] text-muted-foreground">حداقل ۶ کاراکتر — خالی بگذارید تا تغییر نکند</p>
          </div>
        </div>
        <Input
          type="password"
          value={newPass}
          onChange={(e) => setNewPass(e.target.value)}
          placeholder="رمز عبور جدید (اختیاری)"
          className="h-11 rounded-xl text-left"
          style={{ direction: "ltr" }}
          autoComplete="new-password"
        />
      </div>

      <Button onClick={() => void save()} disabled={busy} className="h-12 w-full rounded-xl bg-gradient-to-l from-fuchsia-600 via-purple-500 to-violet-600 text-white hover:opacity-95">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
        ذخیره تنظیمات
      </Button>
    </div>
  );
}
