"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bandage,
  Banknote,
  BellRing,
  Mail,
  BrainCircuit,
  Building2,
  Check,
  CircleDot,
  ClipboardList,
  Clock3,
  Copy,
  Download,
  Droplet,
  Droplets,
  Eye,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe,
  House,
  IdCard,
  KeyRound,
  Lightbulb,
  Loader2,
  LogOut,
  MessageSquareText,
  MonitorPlay,
  Package,
  Paperclip,
  Pencil,
  Phone,
  PhoneCall,
  PhoneOff,
  Pill,
  PillBottle,
  PlayCircle,
  Plus,
  Power,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  SprayCan,
  TestTube2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  StopCircle,
  Stethoscope,
  Syringe,
  UserRound,
  UserRoundCog,
  UserRoundSearch,
  Video,
  Wind,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CodeBox, DoctorPhotoAvatar, PatientAvatar, SeverityBadge, StatusBadge } from "@/components/shared";
import { PanelThemeController, PanelThemeToggle } from "@/components/panel-theme";
import { publicFetch, postJSON, postForm, authHeaders } from "@/lib/api-client";
import { DRUG_FORM_FA, searchDrugs, type DrugBankItem, type DrugFormKey } from "@/lib/drug-bank";
import { searchInstructions, suggestInstructionsForForm } from "@/lib/med-instructions";
import { ReferralSection } from "@/components/doctor/referral";
import { type VisitSessionMeta } from "@/components/visit-room";
import { unlockAudio, startRingtone, stopRingtone, playNotify } from "@/lib/sounds";
import { toast } from "sonner";

import { cn, copyText } from "@/lib/utils";
import { timeAgoFa, toFaDigits, type AttachmentMeta, type ChatEntry, type PatientListItem, type PublicDoctor, type Severity } from "@/lib/types";

/* ============================================================
   مورد ۲ — اعلان لحظه‌ای پنل پزشک (زنگوله + زنگ کوچک)
   long-poll روی /api/doctor/notifications-watch — به‌محض رخداد
   (درخواست تماس جدید، پذیرش جدید، تایید پرداخت)، زنگ کوچک پخش و
   اعلان مرورگر نشان داده می‌شود؛ فهرست اعلان‌ها با کلیک روی زنگوله.
   ============================================================ */
const DOCTOR_NOTIF_META: Record<string, { label: string; tint: string }> = {
  visit_requested: { label: "تماس آنلاین", tint: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
  record_assigned: { label: "پذیرش", tint: "bg-teal-500/15 text-teal-600 dark:text-teal-300" },
  payment_verified: { label: "پرداخت", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  call_invite: { label: "تماس پزشک", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  info: { label: "پیام", tint: "bg-primary/10 text-primary" },
};

interface DoctorNotificationRow {
  id: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

function DoctorBell() {
  const [items, setItems] = useState<DoctorNotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState<string>("default");
  const known = useRef<Set<string> | null>(null);

  const notifyBrowser = (title: string, body: string) => {
    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body, icon: "/dr247-icon-192.png" });
      }
    } catch {
      /* اعلان مرورگر در دسترس نیست */
    }
  };

  /* فهرست اولیه + پایش لحظه‌ای long-poll */
  useEffect(() => {
    let stop = false;
    let version: string | null = null;
    let first = true;
    const run = async () => {
      while (!stop) {
        try {
          const r = await publicFetch<{ version: string; notifications: DoctorNotificationRow[] }>(
            `/api/doctor/notifications-watch${version ? `?v=${encodeURIComponent(version)}` : ""}`
          );
          version = r.version;
          const rows = Array.isArray(r.notifications) ? r.notifications : [];
          if (first) {
            known.current = new Set(rows.map((n) => n.id));
            setItems(rows);
            setUnread(rows.filter((n) => !n.read).length);
            first = false;
            continue;
          }
          const fresh = rows.filter((n) => !known.current?.has(n.id));
          if (fresh.length > 0) {
            for (const n of fresh) known.current?.add(n.id);
            setItems(rows);
            setUnread((u) => u + fresh.length);
            try {
              unlockAudio();
              playNotify();
            } catch {}
            toast.success(fresh[0].title, { description: fresh[0].body, icon: "🔔" });
            notifyBrowser(fresh[0].title, fresh[0].body);
          }
        } catch {
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    };
    void run();
    try {
      setPerm(typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default");
    } catch {
      setPerm("default");
    }
    return () => {
      stop = true;
    };
  }, []);

  const markAll = async () => {
    try {
      await postJSON("/api/doctor/notifications", { all: true });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnread(0);
    } catch {
      /* بی‌صدا */
    }
  };

  const markOne = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    try {
      await postJSON("/api/doctor/notifications", { id });
    } catch {
      /* بی‌صدا */
    }
  };

  const enableBrowserNotifications = async () => {
    try {
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p === "granted") toast.success("اعلان مرورگر فعال شد");
    } catch {
      /* بی‌صدا */
    }
  };

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="icon"
        onClick={() => {
          unlockAudio();
          setOpen((v) => !v);
        }}
        className="relative h-10 w-10 rounded-full"
        aria-label="اعلان‌های پزشک"
      >
        <BellRing className={cn("h-4.5 w-4.5", unread > 0 && "text-primary")} />
        {unread > 0 && (
          <span className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-lg shadow-rose-500/40">
            {unread > 9 ? "+۹" : toFaDigits(unread)}
          </span>
        )}
      </Button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="absolute left-0 top-full z-50 mt-2 w-[21rem] max-w-[85vw] overflow-hidden rounded-2xl border bg-popover/95 shadow-2xl backdrop-blur-xl sm:w-[24rem]"
          >
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-black">
                <BellRing className="h-4 w-4 text-primary" />
                اعلان‌های من
                {unread > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">{toFaDigits(unread)} جدید</span>
                )}
              </p>
              <div className="flex items-center gap-1">
                {perm !== "granted" && (
                  <Button size="sm" variant="ghost" onClick={() => void enableBrowserNotifications()} className="h-7 rounded-full text-[10px] font-black">
                    فعال‌سازی اعلان
                  </Button>
                )}
                {unread > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => void markAll()} className="h-7 rounded-full text-[10px] font-black">
                    خواندن همه
                  </Button>
                )}
              </div>
            </div>
            <div className="max-h-[19rem] overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="py-8 text-center text-xs font-semibold text-muted-foreground">
                  فعلاً اعلانی ندارید — با ثبت پذیرش یا درخواست تماس جدید، همین‌جا خبر می‌گیرید.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {items.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => void markOne(n.id)}
                        className={cn(
                          "flex w-full items-start gap-2.5 rounded-xl p-2.5 text-right transition-colors",
                          n.read ? "bg-transparent hover:bg-muted/60" : "bg-primary/[0.07] hover:bg-primary/[0.12]"
                        )}
                      >
                        <span className={cn("mt-0.5 shrink-0 rounded-lg px-2 py-0.5 text-[9.5px] font-black", DOCTOR_NOTIF_META[n.kind]?.tint ?? DOCTOR_NOTIF_META.info.tint)}>
                          {DOCTOR_NOTIF_META[n.kind]?.label ?? "پیام"}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-black">{n.title}</span>
                          {n.body && <span className="mt-0.5 line-clamp-2 block text-[10.5px] leading-5 text-muted-foreground">{n.body}</span>}
                          <span className="mt-1 block text-[9.5px] text-muted-foreground/80">
                            {new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }).format(new Date(n.createdAt))}
                          </span>
                        </span>
                        {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-hidden />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


/* ============================================================
   Patient detail
============================================================ */

/** نشان وضعیت پرداخت حق ویزیت — روی کارت لیست و سربرگ پرونده پزشک */
function PayStatusChip({ status }: { status?: string }) {
  const s = status ?? "unpaid";
  if (s === "verified") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-black text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300"
        title="فیش واریزی این بیمار توسط مدیریت تایید شده است"
      >
        <Banknote className="h-3 w-3" />
        پرداخت تایید
      </span>
    );
  }
  if (s === "submitted") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-500/10 px-2.5 py-0.5 text-[10.5px] font-black text-amber-700 dark:border-amber-500/40 dark:text-amber-300"
        title="بیمار فیش واریز فرستاده؛ مدیریت هنوز تایید نکرده — تا تایید، شروع ویزیت ممنوع است"
      >
        <Banknote className="h-3 w-3" />
        رسید در انتظار تایید مدیر
      </span>
    );
  }
  if (s === "rejected") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-500/10 px-2.5 py-0.5 text-[10.5px] font-black text-rose-700 dark:border-rose-500/40 dark:text-rose-300"
        title="فیش واریزی بیمار رد شده؛ بیمار باید رسید درست را دوباره بفرستد"
      >
        <Banknote className="h-3 w-3" />
        رسید رد شد
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-500/10 px-2.5 py-0.5 text-[10.5px] font-black text-slate-600 dark:border-slate-500/40 dark:text-slate-300"
      title="فیش واریزی ثبت نشده — تا تایید پرداخت توسط مدیریت، شروع ویزیت ممنوع است"
    >
      <Banknote className="h-3 w-3" />
      پرداخت نشده
    </span>
  );
}

interface FullRecord extends PatientListItem {
  conversation: ChatEntry[];
  summary: string | null;
  keyFindings: string[];
  redFlags: string[];
  aiOpinion: string | null;
  specialtySuggested: string | null;
  doctorName: string | null;
  gender: string;
  phone: string | null;
  insurance: string | null;
  nationalId: string | null;
  prescription: string | null;
  prescribedAt: string | null;
  prescriptionBy: string | null;
  attachments: AttachmentMeta[];
}

function fmtFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/* مورد ۱۲ — شکل دارویی هر دارو: آیکون و رنگ اختصاصی (همه ۲۳ شکل بانک دارو) */
import type { LucideIcon } from "lucide-react";
const DRUG_FORM_ICON: Record<DrugFormKey, { Icon: LucideIcon; tint: string }> = {
  tablet: { Icon: Pill, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-300" },
  capsule: { Icon: PillBottle, tint: "bg-violet-500/15 text-violet-600 dark:text-violet-300" },
  syrup: { Icon: FlaskConical, tint: "bg-rose-500/15 text-rose-600 dark:text-rose-300" },
  ampoule: { Icon: Syringe, tint: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
  serum: { Icon: TestTube2, tint: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300" },
  irrigation: { Icon: Droplets, tint: "bg-blue-500/15 text-blue-600 dark:text-blue-300" },
  sachet: { Icon: Package, tint: "bg-orange-500/15 text-orange-600 dark:text-orange-300" },
  oraldrop: { Icon: Droplet, tint: "bg-teal-500/15 text-teal-600 dark:text-teal-300" },
  eyedrop: { Icon: Droplet, tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  eardrop: { Icon: Droplet, tint: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300" },
  nasaldrop: { Icon: Droplet, tint: "bg-lime-500/15 text-lime-600 dark:text-lime-300" },
  spray: { Icon: SprayCan, tint: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300" },
  inhaler: { Icon: Wind, tint: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
  suppository: { Icon: CircleDot, tint: "bg-purple-500/15 text-purple-600 dark:text-purple-300" },
  "vaginal-suppository": { Icon: CircleDot, tint: "bg-pink-500/15 text-pink-600 dark:text-pink-300" },
  ointment: { Icon: Bandage, tint: "bg-lime-500/15 text-lime-600 dark:text-lime-300" },
  cream: { Icon: Bandage, tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  gel: { Icon: Droplets, tint: "bg-blue-500/15 text-blue-600 dark:text-blue-300" },
  powder: { Icon: Sparkles, tint: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-300" },
  solution: { Icon: FlaskConical, tint: "bg-green-500/15 text-green-600 dark:text-green-300" },
  lotion: { Icon: Droplets, tint: "bg-pink-500/15 text-pink-600 dark:text-pink-300" },
  shampoo: { Icon: Droplets, tint: "bg-purple-500/15 text-purple-600 dark:text-purple-300" },
  insulin: { Icon: Syringe, tint: "bg-rose-500/15 text-rose-600 dark:text-rose-300" },
};

interface DoctorChatAnalysis {
  patientProfile: string;
  conversationSummary: string;
  patientCommunication: string;
  possibleDifferentials: string[];
  recommendedQuestions: string[];
  recommendedExams: string[];
  warnings: string[];
  trustNote: string;
}

function PatientDetail({
  id,
  doctorName,
  onBack,
  onStatusChange,
}: {
  id: string;
  doctorName: string;
  onBack: () => void;
  onStatusChange: () => void;
}) {
  const [record, setRecord] = useState<FullRecord | null>(null);
  const [busy, setBusy] = useState(false);
  /* مورد ۱۰: با باز شدن پروندهٔ بیمار، صفحه از ابتدا نمایش داده شود */
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    } catch {
      window.scrollTo(0, 0);
    }
  }, [id]);
  /* prescription state */
  const [rxText, setRxText] = useState("");
  const [rxEditing, setRxEditing] = useState(false);
  const [rxSaving, setRxSaving] = useState(false);
  /* افزودن مدرک توسط پزشک */
  const [docUploading, setDocUploading] = useState(false);
  const docInputRef = useRef<HTMLInputElement>(null);
  /* تحلیل هوشمند گفتگو */
  const [analysis, setAnalysis] = useState<DoctorChatAnalysis | null>(null);
  const [analysisMode, setAnalysisMode] = useState<"ai" | "local" | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  /* مورد ۱۱/۱۲: سازنده سریع نسخه — بانک دارو با دوز + دستور مصرف با سرچ و کیبورد */
  const [rxDrug, setRxDrug] = useState("");
  const [rxDose, setRxDose] = useState("");
  const [rxIns, setRxIns] = useState("");
  const [rxQty, setRxQty] = useState("1");
  const [drugOpen, setDrugOpen] = useState(false);
  const [insOpen, setInsOpen] = useState(false);
  const [drugIdx, setDrugIdx] = useState(-1);
  const [insIdx, setInsIdx] = useState(-1);
  const [pickedDrug, setPickedDrug] = useState<DrugBankItem | null>(null);
  const drugInputRef = useRef<HTMLInputElement>(null);
  const insInputRef = useRef<HTMLInputElement>(null);
  /* مورد ۱۱: از ۳ حرف پیشنهاد می‌دهد تا دقت شناسایی بالا باشد */
  const drugHits = useMemo(() => (rxDrug.trim().length >= 3 ? searchDrugs(rxDrug, 8) : []), [rxDrug]);
  /* بهبود دستورات: پیشنهاد مرتبط با شکل دارویی + اولویت‌دهی در سرچ */
  const insHits = useMemo(
    () => (rxIns.trim().length >= 3 ? searchInstructions(rxIns, 8, pickedDrug?.form) : []),
    [rxIns, pickedDrug?.form]
  );
  const formSuggestions = useMemo(
    () => (pickedDrug ? suggestInstructionsForForm(pickedDrug.form).slice(0, 5) : []),
    [pickedDrug]
  );
  const pickDrug = (d: DrugBankItem) => {
    setRxDrug(`${d.fa} (${d.en})`);
    setPickedDrug(d);
    setRxDose("");
    setDrugOpen(false);
    setDrugIdx(-1);
    setTimeout(() => insInputRef.current?.focus(), 30);
  };
  const addRxLine = () => {
    const name = rxDrug.trim();
    const ins = rxIns.trim();
    if (!name || !ins) return;
    const qty = Math.max(1, Math.min(99, Number(rxQty) || 1));
    const line = `• ${name}${rxDose ? ` — دوز ${rxDose}` : ""} — ${ins} — تعداد: ${qty.toLocaleString("fa-IR")}`;
    setRxText((t) => (t.trim() ? `${t.replace(/\s+$/, "")}\n${line}` : line));
    setRxDrug("");
    setPickedDrug(null);
    setRxDose("");
    setRxIns("");
    setDrugOpen(false);
    setInsOpen(false);
    setDrugIdx(-1);
    setInsIdx(-1);
    setTimeout(() => drugInputRef.current?.focus(), 30);
  };

  /* مورد ۱۶: ساخت روم تماس توسط پزشک از داخل پرونده بیمار */
  const [creatingRoom, setCreatingRoom] = useState<"video" | "audio" | null>(null);
  const createRoom = async (mode: "video" | "audio") => {
    if (!record || creatingRoom) return;
    setCreatingRoom(mode);
    try {
      const res = await postJSON<{ session: VisitSessionMeta }>("/api/online-visit", {
        code: record.code,
        mode,
        initiator: "doctor",
      });
      toast.success(
        `اتاق تماس ساخته شد (${res.session.code}) — بیمار با نوتیفیکیشن مطلع شد`,
        { duration: 4000 }
      );
      window.location.href = `/?view=visit-room&code=${encodeURIComponent(res.session.code)}`;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ساخت اتاق تماس");
      setCreatingRoom(null);
    }
  };

  /* مورد ۷ — گیت شروع ویزیت برای ویزیت دوم به بعد:
     پرونده‌ای که قبلاً نسخه/ویزیت ثبت‌شده دارد با ورود پزشک خودکار شروع نمی‌شود؛
     پزشک باید صریحاً «شروع ویزیت» را بزند تا تغییرات به بیمار نمایش داده شود */
  const [hadPriorVisit, setHadPriorVisit] = useState(false);
  /* مورد ۷ — یادآور ۶۰ ثانیه‌ای ثبت ویزیت برای پزشک */
  const [visitStartedAt, setVisitStartedAt] = useState<number | null>(null);
  const [remindMsg, setRemindMsg] = useState<string | null>(null);
  /* مورد ۱۶: هشدار خروج از پرونده‌ای که ویزیتش نهایی‌نشده */
  const [leaveConfirm, setLeaveConfirm] = useState(false);

  /* onStatusChange را در ref نگه می‌داریم تا اگر والد هر ۴ ثانیه رفرش شود و
     تابع جدید بسازد، effect پایین دوباره اجرا نشود و setRecord پرونده‌ی
     تازه‌ای نسازد — علت رفرش شدن پنل معرفی‌نامه در هر مرحله همین بود */
  const statusCbRef = useRef(onStatusChange);
  statusCbRef.current = onStatusChange;

  useEffect(() => {
    let cancelled = false;
    publicFetch<{ record: FullRecord }>(`/api/doctor/patients/${id}`)
      .then((r) => {
        if (cancelled) return;
        setRecord(r.record);
        setRxText(r.record.prescription ?? "");
        /* مورد ۷: ویزیت دوم به بعد — اگر این پرونده قبلاً نسخه یا ویزیت ثبت‌شده دارد،
           با ورود پزشک خودکار شروع نمی‌شود؛ باید «شروع ویزیت» را کلیک کند */
        const prior =
          Boolean(r.record.prescription?.trim()) ||
          Boolean((r.record as unknown as { prescribedAt?: string }).prescribedAt) ||
          r.record.status === "done";
        setHadPriorVisit(prior);
        /* باز شدن پرونده اول = شروع ویزیت؛ نیازی به کلیک «شروع ویزیت» نیست
           تا اگر پزشک یادش رفت، وضعیت اشتباه به بیمار نشان داده نشود */
        if (r.record.status === "waiting" && !prior && (r.record.payStatus ?? "unpaid") === "verified") {
          postJSON(`/api/doctor/patients/${id}/status`, { status: "in_visit" })
            .then(() => {
              if (cancelled) return;
              setRecord((rec) => (rec ? { ...rec, status: "in_visit" } : rec));
              statusCbRef.current();
            })
            .catch(() => {});
        }
      })
      .catch((e) => {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "خطا در بارگذاری پرونده");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  /* مورد ۷ — تایمر یادآور ۶۰ ثانیه‌ای: اگر ویزیت فعال ماند و پزشک پایان نزد،
     پیام رندوم بامزه با شکلک لبخند بالای دکمه پایان ویزیت نمایش داده می‌شود */
  useEffect(() => {
    if (record?.status !== "in_visit") {
      setVisitStartedAt(null);
      setRemindMsg(null);
      return;
    }
    setVisitStartedAt((prev) => prev ?? Date.now());
    const start = visitStartedAt ?? Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 60_000) {
        const msgs = [
          "دکترجان! هنوز ویزیت رو ثبت نکردیا، حواست هست که! 🙂",
          "دکتر مریض معطل موندا! ثبت ویزیت یادت نره! 🙂",
        ];
        setRemindMsg(msgs[Math.floor(Math.random() * msgs.length)]);
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [record?.status, visitStartedAt]);

  /* مورد ۱۶: هشدار مرورگر هنگام بستن/رفرش صفحه در حال ویزیت نهایی‌نشده */
  useEffect(() => {
    const unfinalized = record?.status === "in_visit" && !(record?.prescription ?? "").trim();
    if (!unfinalized) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
      return "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [record?.status, record?.prescription]);

  const saveRx = async () => {
    if (!rxText.trim() || rxSaving) return;
    /* مورد ۷: گیت فرانت‌اند — تغییر نسخه روی پرونده ویزیت دوم بدون شروع ویزیت ممنوع */
    if (hadPriorVisit && record?.status !== "in_visit") {
      toast.error("برای تغییر در این پرونده، اول دکمه «شروع ویزیت» را بزن");
      return;
    }
    setRxSaving(true);
    try {
      const res = await postJSON<{ record: FullRecord }>(`/api/doctor/patients/${id}/prescription`, {
        text: rxText,
      });
      setRecord(res.record);
      setRxEditing(false);
      toast.success("نسخه ثبت شد و در پرونده بیمار ذخیره گردید");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ثبت نسخه");
    } finally {
      setRxSaving(false);
    }
  };

  const runAnalysis = async () => {
    if (analyzing) return;
    setAnalyzing(true);
    try {
      const res = await postJSON<{ analysis: DoctorChatAnalysis; mode: "ai" | "local" }>(
        `/api/doctor/patients/${id}/analysis`,
        {}
      );
      setAnalysis(res.analysis);
      setAnalysisMode(res.mode);
      if (res.mode === "ai") toast.success("تحلیل هوشمند مکالمه آماده است");
      /* مورد ۱۴: پیام دوستانه‌تر + راهنمای ادامه */
      else
        toast.info(
          "الان تحلیل هوشمند در دسترس نبود؛ تحلیل دقیق قاعده‌محور از دل مکالمه آماده شد — هر وقت خواستی دکمه «تحلیل هوشمند» را دوباره بزن",
          { duration: 6000 }
        );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در تحلیل مکالمه");
    } finally {
      setAnalyzing(false);
    }
  };

  const uploadDocs = async (list: File[]) => {
    if (list.length === 0 || docUploading) return;
    /* مورد ۷: گیت فرانت‌اند — پیوست مدرک روی پرونده ویزیت دومِ شروع‌نشده ممنوع */
    if (hadPriorVisit && record?.status !== "in_visit") {
      toast.error("برای پیوست مدرک، اول دکمه «شروع ویزیت» را بزن");
      return;
    }
    setDocUploading(true);
    try {
      const form = new FormData();
      for (const f of list) form.append("files", f);
      const res = await postForm<{ uploaded: number; attachments: AttachmentMeta[] }>(
        `/api/doctor/patients/${id}/attachments`,
        form
      );
      setRecord((r) => (r ? { ...r, attachments: res.attachments } : r));
      toast.success(`${res.uploaded.toLocaleString("fa-IR")} مدرک به پرونده پیوست شد`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در بارگذاری مدارک");
    } finally {
      setDocUploading(false);
      if (docInputRef.current) docInputRef.current.value = "";
    }
  };

  const setStatus = async (status: string) => {
    setBusy(true);
    try {
      await postJSON(`/api/doctor/patients/${id}/status`, { status });
      setRecord((r) => (r ? { ...r, status } : r));
      onStatusChange();
      toast.success("وضعیت به‌روزرسانی شد");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  if (!record) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  /* مورد ۱۶: ویزیت فعال بدون نسخه ثبت‌شده ⇒ خروج باید هشدار بدهد */
  const visitUnfinalized = record.status === "in_visit" && !(record.prescription ?? "").trim();
  const requestBack = () => {
    if (visitUnfinalized) setLeaveConfirm(true);
    else onBack();
  };

  return (
    <motion.div initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <Button variant="outline" onClick={requestBack} className="rounded-full border-primary/30 hover:bg-primary/10">
        <ArrowRight className="h-4 w-4" />
        بازگشت به لیست بیماران
      </Button>

      {/* مورد ۱۶: هشدار خروج از ویزیت نهایی‌نشده — نسخه ثبت نشده؛ تا پزشک مطمئن شود */}
      <Dialog open={leaveConfirm} onOpenChange={setLeaveConfirm}>
        <DialogContent className="rounded-3xl sm:max-w-md" dir="rtl">
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <span className="text-base font-black">ویزیت این بیمار هنوز ثبت نشده!</span>
          </DialogTitle>
          <p className="text-xs leading-6 text-muted-foreground">
            ویزیت فعال است اما هیچ نسخه‌ای برای این بیمار ثبت نکرده‌ای. اگر الان برگردی،
            این نسخه ثبت نمی‌شود و بیمار منتظر می‌ماند.
          </p>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setLeaveConfirm(false);
                onBack();
              }}
              className="h-11 flex-1 rounded-xl bg-rose-600 font-black text-white hover:bg-rose-700"
            >
              باشه، بدون ثبت نسخه برگرد
            </Button>
            <Button
              variant="outline"
              onClick={() => setLeaveConfirm(false)}
              className="h-11 flex-1 rounded-xl border-emerald-400 font-black text-emerald-600 hover:bg-emerald-500/10"
            >
              نه، می‌مونم و نسخه رو ثبت می‌کنم
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* header */}
      <div className="ring-card flex flex-wrap items-center gap-4 p-6">
        <PatientAvatar name={record.fullName} className="h-14 w-14 text-xl" />
        <div className="flex-1">
          <h2 className="text-lg font-black">{record.fullName}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{record.gender} • {record.age.toLocaleString("fa-IR")} ساله</span>
            {record.insurance && (
              <span className="flex items-center gap-1 font-semibold text-teal-600 dark:text-teal-400">
                <ShieldCheck className="h-3 w-3" /> بیمه: {record.insurance}
              </span>
            )}
            {record.nationalId && (
              <span className="flex items-center gap-1" style={{ direction: "ltr" }}>
                <IdCard className="h-3 w-3" /> {record.nationalId}
              </span>
            )}
            {record.phone && (
              <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{record.phone}</span>
            )}
            <span className="flex items-center gap-1"><Clock3 className="h-3 w-3" />{timeAgoFa(record.createdAt)}</span>
            <span className="flex items-center gap-1">
              {/* مورد ۵: تفکیک واضح پیش ویزیت حضوری از ویزیت آنلاین غیرحضوری */}
              {record.visitKind === "online" ? <Video className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
              {record.visitKind === "online" ? "ویزیت آنلاین غیرحضوری" : "پیش ویزیت حضوری"}
            </span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <CodeBox code={record.code} />
          <div className="flex items-center gap-2">
            <SeverityBadge severity={record.severity} />
            <StatusBadge status={record.status} />
            <PayStatusChip status={record.payStatus} />
          </div>
        </div>
      </div>

      {/* status actions */}
      <div className="rounded-2xl border bg-card p-4 no-print">
        {/* گیت پرداخت حق ویزیت — تا تایید فیش توسط مدیریت، شروع ویزیت ممنوع است */}
        {record.status !== "in_visit" && (record.payStatus ?? "unpaid") !== "verified" && (
          <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border-2 border-rose-400/60 bg-gradient-to-l from-rose-500/[0.1] to-amber-500/[0.08] px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white">
              <Banknote className="h-4.5 w-4.5" />
            </span>
            <p className="min-w-40 flex-1 text-xs font-black leading-6 text-rose-700 dark:text-rose-300">
              {(record.payStatus ?? "unpaid") === "submitted"
                ? "بیمار فیش واریز فرستاده؛ تا مدیریت فیش را در تب «تایید پرداخت‌ها» تایید کند، شروع ویزیت ممکن نیست."
                : (record.payStatus ?? "unpaid") === "rejected"
                  ? "فیش واریزی این بیمار رد شده؛ بیمار باید از صفحه پیگیری، رسید درست را دوباره بفرستد."
                  : "فیش واریزی این بیمار هنوز ثبت/تایید نشده؛ پس از تایید پرداخت توسط مدیریت، دکمه شروع ویزیت فعال می‌شود."}
            </p>
          </div>
        )}
        {/* مورد ۷ — باکس هشدار شروع ویزیت (ویزیت دوم به بعد): بالای دکمه‌ها */}
        <AnimatePresence>
          {hadPriorVisit && record.status !== "in_visit" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border-2 border-amber-400/60 bg-gradient-to-l from-amber-500/[0.12] to-orange-500/[0.08] px-4 py-3">
                <motion.span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white"
                  animate={{ scale: [1, 1.12, 1] }}
                  transition={{ duration: 1.6, repeat: Infinity }}
                >
                  <AlertTriangle className="h-4.5 w-4.5" />
                </motion.span>
                <p className="min-w-40 flex-1 text-xs font-black leading-6 text-amber-700 dark:text-amber-300">
                  پزشک محترم، این پرونده ویزیت قبلی ثبت‌شده دارد. برای هر تغییر در دارو یا هر چیز دیگر،
                  اول باید ویزیت را شروع کنی — روی دکمه «شروع ویزیت» کلیک کن تا تغییرات برای بیمار هم نمایش داده شود.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* مورد ۷ — یادآور بامزه ۶۰ ثانیه‌ای هنگام ویزیت فعال
            مورد ۱۵: نوار یادآور بزرگ‌تر و پررنگ‌تر شد تا حتماً چشم پزشک را بگیرد */}
        <AnimatePresence>
          {record.status === "in_visit" && remindMsg && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="mb-3"
            >
              <div className="relative overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-gradient-to-l from-amber-500/[0.18] via-orange-500/[0.14] to-rose-500/[0.12] px-4 py-3.5 shadow-lg shadow-amber-500/20 sm:px-5 sm:py-4">
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-12 bg-white/15"
                  animate={{ x: ["-160%", "340%"] }}
                  transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 3 }}
                />
                {/* هاله پالس دور آیکن — جلب توجه بدون آزار */}
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute -top-6 right-8 h-24 w-24 rounded-full bg-amber-400/20 blur-2xl"
                  animate={{ opacity: [0.4, 0.9, 0.4], scale: [1, 1.25, 1] }}
                  transition={{ duration: 2.4, repeat: Infinity }}
                />
                <motion.p
                  key={remindMsg}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="relative flex items-center gap-2.5 text-[15px] font-black leading-7 text-amber-800 sm:text-base dark:text-amber-200"
                >
                  <motion.span
                    className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-xl text-white shadow-lg shadow-orange-500/40"
                    animate={{ rotate: [0, -12, 12, 0], scale: [1, 1.12, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity }}
                  >
                    🙂
                  </motion.span>
                  <span>{remindMsg}</span>
                  <motion.span
                    className="mr-auto hidden shrink-0 rounded-full bg-amber-500 px-3 py-1 text-[10px] font-black text-white shadow-md sm:inline-block"
                    animate={{ scale: [1, 1.06, 1] }}
                    transition={{ duration: 1.4, repeat: Infinity }}
                  >
                    ویزیت ثبت نشده!
                  </motion.span>
                </motion.p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-muted-foreground">اقدامات ویزیت:</span>
          <Button
            size="sm"
            disabled={busy || record.status === "in_visit" || (record.payStatus ?? "unpaid") !== "verified"}
            onClick={() => setStatus("in_visit")}
            title={(record.payStatus ?? "unpaid") !== "verified" ? "تا تایید پرداخت توسط مدیریت، شروع ویزیت ممنوع است" : undefined}
            className={cn(
              "btn-med rounded-full",
              /* مورد ۷: هنگام نیاز به شروع صریح، دکمه می‌درخشد تا چشم‌گیر باشد */
              hadPriorVisit && record.status !== "in_visit" &&
                "ring-2 ring-amber-400/70 shadow-lg shadow-amber-500/30 animate-pulse"
            )}
          >
            <PlayCircle className="h-4 w-4" />
            شروع ویزیت
          </Button>
          <Button
            size="sm"
            disabled={busy || record.status === "done"}
            onClick={() => setStatus("done")}
            className="btn-accent rounded-full"
          >
            <StopCircle className="h-4 w-4" />
            پایان ویزیت
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || record.status === "waiting"}
            onClick={() => setStatus("waiting")}
            className="rounded-full border-primary/30 hover:bg-primary/10"
          >
            <RefreshCw className="h-4 w-4" />
            بازگشت به صف
          </Button>
        </div>
      </div>

      {/* قابلیت صدور معرفی‌نامه و ارجاع بیمار — با رنگ متمایز؛ فقط پزشک */}
      <ReferralSection
        record={{
          id: record.id,
          fullName: record.fullName,
          age: record.age,
          gender: record.gender,
          nationalId: record.nationalId,
          insurance: record.insurance,
          phone: record.phone,
          complaint: record.complaint,
          summary: record.summary,
          keyFindings: record.keyFindings,
          prescription: record.prescription,
          code: record.code,
        }}
        doctorName={doctorName}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* right: clinical summary */}
        <div className="space-y-5">
          {/* AI opinion — the star */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-teal-600 to-emerald-500 p-[1.5px] shadow-lg">
            <div className="rounded-3xl bg-card p-6">
              <h3 className="mb-3 flex items-center gap-2 font-black">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white">
                  <Sparkles className="h-5 w-5" />
                </span>
                نظر کلی هوش مصنوعی برای شما
              </h3>
              {record.aiOpinion ? (
                <p className="text-sm leading-8 text-muted-foreground">{record.aiOpinion}</p>
              ) : (
                <p className="text-sm text-muted-foreground">جمع‌بندی هنوز صادر نشده است.</p>
              )}
              {record.specialtySuggested && (
                <p className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-xs font-bold text-primary">
                  تخصص پیشنهادی AI: {record.specialtySuggested}
                </p>
              )}
            </div>
          </div>

          {/* مورد ۱۶ — روم تماس صوتی/تصویری: فقط پزشک می‌سازد؛ بیمار فقط پیوستن */}
          {/* مورد ۵ — فقط برای ویزیت آنلاین غیرحضوری؛ بیمارِ پیش‌ویزیت حضوری کارت تماس نمی‌گیرد */}
          {record.visitKind === "online" && (
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-sky-600 to-indigo-500 p-[1.5px] shadow-lg">
              <div className="rounded-3xl bg-card p-6">
                <h3 className="mb-2 flex items-center gap-2 font-black">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white">
                    <PhoneCall className="h-5 w-5" />
                  </span>
                  تماس صوتی / تصویری با بیمار
                </h3>
                <p className="text-xs leading-6 text-muted-foreground">
                  با زدن دکمه، یک روم تماس برای همین پرونده ساخته می‌شود؛ بیمار با نوتیفیکیشن
                  و کارت «پیوستن به تماس» در صفحه پیگیری مطلع می‌شود. ساخت روم فقط با پزشک است.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={creatingRoom !== null}
                    onClick={() => void createRoom("video")}
                    className="h-10 rounded-full bg-gradient-to-l from-sky-600 to-indigo-500 text-white hover:opacity-95"
                  >
                    {creatingRoom === "video" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
                    روم تماس تصویری
                  </Button>
                  <Button
                    size="sm"
                    disabled={creatingRoom !== null}
                    onClick={() => void createRoom("audio")}
                    className="h-10 rounded-full bg-gradient-to-l from-teal-600 to-emerald-500 text-white hover:opacity-95"
                  >
                    {creatingRoom === "audio" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
                    روم تماس تلفنی
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* prescription — نسخه پزشک */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-amber-500 to-orange-500 p-[1.5px] shadow-lg">
            <div className="rounded-3xl bg-card p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-black">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white">
                    <Pill className="h-5 w-5" />
                  </span>
                  نسخه و توصیه پزشک
                </h3>
                {record.prescription && !rxEditing && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRxText(record.prescription ?? "");
                      setRxEditing(true);
                    }}
                    className="rounded-full border-amber-400/50 hover:bg-amber-500/10 hover:text-amber-600"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    ویرایش
                  </Button>
                )}
              </div>

              {rxEditing || !record.prescription ? (
                <div className="space-y-3">
                  {/* مورد ۵: «افزودن سریع دارو» اول می‌آید، کادر تایپ دستی بعد از آن */}
                  {/* سازنده سریع نسخه — مورد ۹: با تایپ نام دارو، دستور مصرف‌های پرکاربرد
                      پیشنهاد می‌شوند؛ پزشک فقط کلیک می‌کند و تعداد را می‌دهد */}
                  <div className="rounded-2xl border border-amber-300/50 bg-amber-500/[0.05] p-3.5">
                    <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-black text-amber-700 dark:text-amber-300">
                      <Pill className="h-3.5 w-3.5" />
                      افزودن سریع دارو به نسخه
                    </p>
                    <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                      {/* مورد ۱۱: جستجوی بانک دارو — از ۳ حرف پیشنهاد می‌دهد + ناوبری با فلش/Enter */}
                      <div className="relative">
                        <Input
                          ref={drugInputRef}
                          value={rxDrug}
                          onChange={(e) => {
                            setRxDrug(e.target.value);
                            setPickedDrug(null);
                            setRxDose("");
                            setDrugOpen(true);
                            setDrugIdx(0);
                          }}
                          onFocus={() => { if (drugHits.length > 0) setDrugOpen(true); }}
                          onBlur={() => setTimeout(() => setDrugOpen(false), 150)}
                          onKeyDown={(e) => {
                            if (e.key === "ArrowDown") {
                              e.preventDefault();
                              if (drugHits.length > 0) { setDrugOpen(true); setDrugIdx((i) => Math.min(i + 1, drugHits.length - 1)); }
                            } else if (e.key === "ArrowUp") {
                              e.preventDefault();
                              setDrugIdx((i) => Math.max(i - 1, 0));
                            } else if (e.key === "Enter") {
                              e.preventDefault();
                              if (drugOpen && drugHits.length > 0) {
                                pickDrug(drugHits[Math.max(0, Math.min(drugIdx, drugHits.length - 1))]);
                              } else if (pickedDrug) {
                                insInputRef.current?.focus();
                              }
                            } else if (e.key === "Escape") {
                              setDrugOpen(false);
                            }
                          }}
                          placeholder="نام دارو را بنویسید (حداقل ۳ حرف) — فارسی یا انگلیسی"
                          className="h-10 rounded-lg pr-9"
                          aria-label="جستجوی نام دارو"
                        />
                        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <AnimatePresence>
                          {drugOpen && drugHits.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, y: -6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border bg-popover p-1.5 shadow-2xl"
                            >
                              {drugHits.map((d, idx) => {
                                const { Icon, tint } = DRUG_FORM_ICON[d.form];
                                const active = idx === drugIdx;
                                return (
                                  <button
                                    key={`${d.en}-${d.fa}`}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      pickDrug(d);
                                    }}
                                    className={cn(
                                      "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-right transition-colors",
                                      active ? "bg-amber-500/15 ring-1 ring-amber-400/60" : "hover:bg-amber-500/10"
                                    )}
                                  >
                                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", tint)}>
                                      <Icon className="h-4.5 w-4.5" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-xs font-black">{d.fa}</span>
                                      <span className="block truncate text-[10px] font-semibold text-muted-foreground" style={{ direction: "ltr" }}>{d.en}</span>
                                      <span className="mt-0.5 block truncate text-[9px] font-bold text-muted-foreground">
                                        دوزها: {d.doses.join(" • ")}
                                      </span>
                                      {d.ddd && (
                                        <span className="block truncate text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                                          روزانه استاندارد بزرگسال: <span style={{ direction: "ltr" }}>{d.ddd}</span>
                                          {d.adm ? ` — ${d.adm}` : ""}
                                        </span>
                                      )}
                                    </span>
                                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[9px] font-black text-secondary-foreground">
                                      {DRUG_FORM_FA[d.form]}
                                    </span>
                                  </button>
                                );
                              })}
                              <p className="px-3 py-1.5 text-[9px] text-muted-foreground">
                                فلش بالا/پایین برای انتخاب، Enter برای ثبت دارو — اگر دارو در فهرست نیست، همان تایپ شما ثبت می‌شود.
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                      <div className="flex items-center gap-2">
                        <Label className="shrink-0 text-[11px]">تعداد:</Label>
                        <Input
                          type="number"
                          min={1}
                          max={99}
                          value={rxQty}
                          onChange={(e) => setRxQty(e.target.value)}
                          className="h-10 w-20 rounded-lg"
                          aria-label="تعداد دارو"
                        />
                      </div>
                    </div>
                    {/* مورد ۱۱: انتخاب دوز از دوزهای واقعی همین دارو */}
                    {pickedDrug && pickedDrug.doses.length > 0 && (
                      <div className="mt-2.5">
                        <p className="mb-1.5 text-[10px] font-black text-muted-foreground">
                          دوز {pickedDrug.fa} — یکی را انتخاب کنید:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {pickedDrug.doses.map((dz) => (
                            <button
                              key={dz}
                              type="button"
                              onClick={() => setRxDose(dz)}
                              className={cn(
                                "rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all",
                                rxDose === dz
                                  ? "border-amber-500 bg-amber-500 text-white shadow-md"
                                  : "border-amber-300/60 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:border-amber-500/40 dark:text-amber-300"
                              )}
                            >
                              {dz}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* بانک WHO: دوز روزانه استاندارد بزرگسال + مسیر مصرف + نکته ایمنی — منبع: دیتاست رسمی WHO ATC/DDD 2026 */}
                    {pickedDrug && (pickedDrug.ddd || pickedDrug.note) && (
                      <div className="mt-2.5 rounded-xl border border-emerald-300/50 bg-emerald-500/[0.07] px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-black">مرجع WHO</span>
                          {pickedDrug.ddd && (
                            <span>
                              دوز روزانه استاندارد بزرگسال: <b style={{ direction: "ltr" }}>{pickedDrug.ddd}</b>
                              {pickedDrug.adm ? ` — ${pickedDrug.adm}` : ""}
                            </span>
                          )}
                          {pickedDrug.atc && (
                            <span className="text-[9px] text-muted-foreground" style={{ direction: "ltr" }}>ATC: {pickedDrug.atc}</span>
                          )}
                        </div>
                        {pickedDrug.note && (
                          <p className="mt-1.5 text-[10px] font-semibold leading-5 text-emerald-700/90 dark:text-emerald-300/90">⚠ {pickedDrug.note}</p>
                        )}
                      </div>
                    )}
                    {/* بهبود دستورات: چیپ‌های «دستور پیشنهادی» مخصوص همین شکل دارویی */}
                    {pickedDrug && formSuggestions.length > 0 && (
                      <div className="mt-2.5">
                        <p className="mb-1.5 text-[10px] font-black text-muted-foreground">
                          دستور مصرف پیشنهادی برای {DRUG_FORM_FA[pickedDrug.form]} — با کلیک ثبت می‌شود:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {formSuggestions.map((sg) => (
                            <button
                              key={sg}
                              type="button"
                              onClick={() => { setRxIns(sg); setInsOpen(false); }}
                              className="rounded-full border border-sky-300/60 bg-sky-500/10 px-3 py-1.5 text-[11px] font-bold text-sky-700 transition-all hover:bg-sky-500/20 dark:border-sky-500/40 dark:text-sky-300"
                            >
                              {sg}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* مورد ۱۲: سرچ‌بار دستور مصرف زیر انتخاب دارو — از ۳ حرف پیشنهاد + کیبورد */}
                    <div className="relative mt-2.5">
                      <Input
                        ref={insInputRef}
                        value={rxIns}
                        onChange={(e) => {
                          setRxIns(e.target.value);
                          setInsOpen(true);
                          setInsIdx(0);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowDown") {
                            e.preventDefault();
                            if (insHits.length > 0) { setInsOpen(true); setInsIdx((i) => Math.min(i + 1, insHits.length - 1)); }
                          } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setInsIdx((i) => Math.max(i - 1, 0));
                          } else if (e.key === "Enter") {
                            e.preventDefault();
                            if (insOpen && insHits.length > 0) {
                              setRxIns(insHits[Math.max(0, Math.min(insIdx, insHits.length - 1))]);
                              setInsOpen(false);
                              setInsIdx(-1);
                            } else {
                              addRxLine();
                            }
                          } else if (e.key === "Escape") {
                            setInsOpen(false);
                          }
                        }}
                        placeholder="دستور مصرف را بنویسید (حداقل ۳ حرف) — مثلاً: هر ۸ ساعت یک عدد بعد از غذا"
                        className="h-10 rounded-lg pr-9"
                        aria-label="جستجوی دستور مصرف"
                        onBlur={() => setTimeout(() => setInsOpen(false), 150)}
                      />
                      <ClipboardList className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <AnimatePresence>
                        {insOpen && insHits.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border bg-popover p-1.5 shadow-2xl"
                          >
                            {insHits.map((s, idx) => {
                              const active = idx === insIdx;
                              return (
                                <button
                                  key={s}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setRxIns(s);
                                    setInsOpen(false);
                                    setInsIdx(-1);
                                  }}
                                  className={cn(
                                    "flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-right text-xs font-bold transition-colors",
                                    active ? "bg-sky-500/15 ring-1 ring-sky-400/60" : "hover:bg-sky-500/10"
                                  )}
                                >
                                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                  {s}
                                </button>
                              );
                            })}
                            <p className="px-3 py-1.5 text-[9px] text-muted-foreground">
                              فلش بالا/پایین برای انتخاب — Enter بدون انتخاب، دارو را به نسخه اضافه می‌کند.
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {/* مورد ۱۲: دکمه «افزودن به نسخه» — با Enter هم فعال می‌شود */}
                      <Button
                        size="sm"
                        disabled={!rxDrug.trim() || !rxIns.trim()}
                        onClick={addRxLine}
                        className="group relative h-10 overflow-hidden rounded-full bg-gradient-to-l from-amber-600 via-orange-500 to-rose-500 px-5 text-[13px] font-black text-white shadow-lg shadow-orange-500/40 transition-all hover:scale-[1.04] hover:shadow-xl hover:shadow-orange-500/50 active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
                      >
                        {/* درخشش متحرک روی دکمه */}
                        <span
                          aria-hidden
                          className="absolute inset-0 -translate-x-[150%] bg-gradient-to-l from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-[150%]"
                        />
                        <Plus className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:rotate-90" />
                        <span className="relative z-10">افزودن به نسخه</span>
                      </Button>
                      <span className="text-[10px] leading-5 text-muted-foreground">
                        هر دارو یک خط جداگانه با دوز و دستور مصرف ثبت می‌شود؛ همان خط در سفارش آنلاین دارو هم دیده می‌شود.
                      </span>
                    </div>
                  </div>

                  {/* مورد ۵: کادر دستی زیر افزودن سریع — با عنوان واضح «توصیه‌های پزشک به بیمار» */}
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1.5 text-[11px] font-black text-amber-700 dark:text-amber-300">
                      <Pencil className="h-3.5 w-3.5" />
                      توصیه‌های پزشک به بیمار (اختیاری)
                    </Label>
                    <Textarea
                      rows={6}
                      value={rxText}
                      onChange={(e) => setRxText(e.target.value)}
                      placeholder={"اینجا توصیه‌ها و توضیحات تکمیلی برای بیمار بنویسید؛ مثلاً:\n• استراحت کافی و مایعات فراوان\n• مراجعه مجدد در صورت تشدید علائم\n\nداروها را با «افزودن سریع دارو به نسخه» بالا اضافه کنید تا مرتب و جدا از توصیه‌ها ثبت شوند."}
                      className="rounded-xl bg-amber-50/50 dark:bg-amber-500/[0.06]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      onClick={saveRx}
                      disabled={rxSaving || !rxText.trim()}
                      className="btn-accent rounded-full"
                    >
                      {rxSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {record.prescription ? "به‌روزرسانی نسخه" : "ثبت نسخه"}
                    </Button>
                    {record.prescription && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setRxText(record.prescription ?? "");
                          setRxEditing(false);
                        }}
                        className="rounded-full"
                      >
                        انصراف
                      </Button>
                    )}
                    <span className="text-xs text-muted-foreground">
                      پس از ثبت، نسخه در پرونده بیمار و حساب کاربری او ذخیره می‌شود.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="whitespace-pre-wrap rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-sm leading-8 dark:border-amber-500/30 dark:bg-amber-500/[0.07]">
                    {record.prescription}
                  </div>
                  {record.prescribedAt && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock3 className="h-3 w-3" />
                      ثبت‌شده {timeAgoFa(record.prescribedAt)}
                      {record.prescriptionBy ? ` توسط ${record.prescriptionBy}` : ""}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {record.summary && (
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <ClipboardList className="h-5 w-5 text-primary" />
                خلاصه شرح‌حال
              </h3>
              <p className="text-sm leading-8 text-muted-foreground">{record.summary}</p>
            </div>
          )}

          {/* attachments — مدارک و فایل‌های بیمار */}
          <div className="rounded-3xl border bg-card p-6">
            <input
              ref={docInputRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.txt"
              className="sr-only"
              onChange={(e) => uploadDocs(Array.from(e.target.files ?? []))}
              aria-label="افزودن مدرک به پرونده"
            />
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-bold">
                <Paperclip className="h-5 w-5 text-primary" />
                مدارک و فایل‌های بیمار
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-black text-primary">
                  {(record.attachments ?? []).length.toLocaleString("fa-IR")}
                </span>
              </h3>
              <Button
                size="sm"
                variant="outline"
                disabled={docUploading}
                onClick={() => docInputRef.current?.click()}
                className="rounded-full border-primary/30 hover:bg-primary/10"
              >
                {docUploading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    در حال بارگذاری…
                  </>
                ) : (
                  <>
                    <Paperclip className="h-3.5 w-3.5" />
                    افزودن مدرک
                  </>
                )}
              </Button>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">
              آزمایش‌ها، عکس‌های رادیولوژی و مدارکی که بیمار هنگام پذیرش بارگذاری کرده است.
            </p>
            {(record.attachments ?? []).length === 0 ? (
              <p className="rounded-xl border border-dashed border-primary/25 bg-primary/[0.04] p-4 text-center text-xs text-muted-foreground">
                هیچ مدرکی پیوست نشده است.
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pl-1">
                {(record.attachments ?? []).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-2.5 rounded-xl border bg-secondary/50 px-3 py-2.5 transition-colors hover:border-primary/40"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">{a.fileName}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {fmtFileSize(a.size)} • {timeAgoFa(a.createdAt)}
                      </p>
                    </div>
                    <a
                      href={`/api/files/${a.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-8 items-center gap-1 rounded-lg bg-primary/10 px-2.5 text-[11px] font-bold text-primary transition-all hover:bg-primary hover:text-white"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      مشاهده
                    </a>
                    <a
                      href={`/api/files/${a.id}?download=1`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                      title="دانلود"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="sr-only">دانلود {a.fileName}</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {record.keyFindings.length > 0 && (
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="mb-3 font-bold">یافته‌های کلیدی</h3>
              <div className="flex flex-wrap gap-2">
                {record.keyFindings.map((k, i) => (
                  <span key={i} className="rounded-full border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs font-semibold">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          )}

          {record.redFlags.length > 0 && (
            <div className="rounded-3xl border-2 border-rose-400 bg-rose-50 p-6 dark:border-rose-500/40 dark:bg-rose-500/10">
              <h3 className="mb-2 flex items-center gap-2 font-bold text-rose-600 dark:text-rose-400">
                <ShieldAlert className="h-5 w-5" />
                علائم خطر (Red Flags)
              </h3>
              <ul className="list-inside list-disc space-y-1 text-sm leading-7 text-rose-700 dark:text-rose-300">
                {record.redFlags.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* left: conversation + AI analysis */}
        <div className="rounded-3xl border bg-card p-6">
          <h3 className="mb-4 flex items-center gap-2 font-bold">
            <MessageSquareText className="h-5 w-5 text-primary" />
            مکالمه پذیرش هوشمند
          </h3>

          {/* ===== تحلیل هوشمند گفتگو ===== */}
          <div className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-l from-violet-600 to-fuchsia-500 p-[1.5px] shadow-lg">
            <div className="rounded-3xl bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 font-black">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
                    <BrainCircuit className="h-5 w-5" />
                  </span>
                  تحلیل هوشمند گفتگو
                </h4>
                <div className="flex items-center gap-2">
                  {analysisMode && (
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-black",
                        analysisMode === "ai"
                          ? "bg-violet-500/10 text-violet-600 dark:text-violet-300"
                          : "bg-slate-500/10 text-slate-500 dark:text-slate-300"
                      )}
                    >
                      {analysisMode === "ai" ? "تحلیل با هوش مصنوعی" : "تحلیل قاعده‌محور"}
                    </span>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={runAnalysis}
                    disabled={analyzing}
                    className="rounded-full border-violet-400/50 hover:bg-violet-500/10 hover:text-violet-600"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        در حال تحلیل…
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        {analysis ? "تحلیل مجدد" : "تحلیل کن"}
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {!analysis && !analyzing && (
                <p className="mt-3 text-xs leading-6 text-muted-foreground">
                  با یک کلیک، هوش مصنوعی کل مکالمه پذیرش را تحلیل می‌کند: خلاصه گفتگو، احتمال‌های تشخیصی
                  برای بررسی، سؤالات پیشنهادی برای ویزیت، معاینه‌های پیشنهادی و نکات هشدار.
                </p>
              )}

              {analyzing && !analysis && (
                <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-violet-600 dark:text-violet-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  در حال خواندن مکالمه و آماده‌سازی تحلیل برای شما…
                </p>
              )}

              {analysis && (
                <div className="mt-3 space-y-4">
                  {/* پروفایل بالینی — سن/جنسیت/بیمه در تحلیل لحاظ شده */}
                  {analysis.patientProfile && (
                    <div>
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-black text-violet-600 dark:text-violet-300">
                        <UserRoundSearch className="h-3.5 w-3.5" />
                        پروفایل بالینی بیمار
                      </p>
                      <p className="rounded-xl border border-violet-300/50 bg-violet-500/[0.06] px-3.5 py-2.5 text-[13px] font-semibold leading-7 text-foreground">{analysis.patientProfile}</p>
                    </div>
                  )}

                  {/* خلاصه گفتگو */}
                  <div>
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-black text-violet-600 dark:text-violet-300">
                      <MessageSquareText className="h-3.5 w-3.5" />
                      خلاصه گفتگو
                    </p>
                    <p className="text-[13px] leading-7 text-muted-foreground">{analysis.conversationSummary}</p>
                  </div>

                  {analysis.patientCommunication && (
                    <p className="rounded-xl bg-secondary/70 px-3.5 py-2.5 text-xs leading-6 text-secondary-foreground">
                      <b>ارتباط با بیمار:</b> {analysis.patientCommunication}
                    </p>
                  )}

                  {/* احتمال‌های تشخیصی */}
                  {analysis.possibleDifferentials.length > 0 && (
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-violet-600 dark:text-violet-300">
                        <Lightbulb className="h-3.5 w-3.5" />
                        احتمال‌های تشخیصی برای بررسی (قطعی نیست)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.possibleDifferentials.map((d, i) => (
                          <span
                            key={i}
                            className="rounded-full border border-violet-300/60 bg-violet-500/[0.07] px-3 py-1 text-[11px] font-bold text-violet-700 dark:border-violet-500/40 dark:text-violet-200"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* سؤالات پیشنهادی ویزیت */}
                  {analysis.recommendedQuestions.length > 0 && (
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-violet-600 dark:text-violet-300">
                        <Stethoscope className="h-3.5 w-3.5" />
                        سؤالات پیشنهادی برای ویزیت
                      </p>
                      <ul className="space-y-1.5 text-[13px] leading-7 text-muted-foreground">
                        {analysis.recommendedQuestions.map((q, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-[9px] font-black text-violet-600 dark:text-violet-300">
                              {toFaDigits(i + 1)}
                            </span>
                            {q}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* معاینه/آزمایش پیشنهادی */}
                  {analysis.recommendedExams.length > 0 && (
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-violet-600 dark:text-violet-300">
                        <ClipboardList className="h-3.5 w-3.5" />
                        معاینه و آزمایش پیشنهادی برای شروع
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.recommendedExams.map((e, i) => (
                          <span
                            key={i}
                            className="rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-[11px] font-bold"
                          >
                            {e}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* هشدارها */}
                  {analysis.warnings.length > 0 && (
                    <div className="rounded-2xl border border-rose-300 bg-rose-50 p-3.5 dark:border-rose-500/40 dark:bg-rose-500/10">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-black text-rose-600 dark:text-rose-300">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        هشدارها
                      </p>
                      <ul className="list-inside list-disc space-y-1 text-xs leading-6 text-rose-700 dark:text-rose-300">
                        {analysis.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {analysis.trustNote && (
                    <p className="text-[11px] font-semibold leading-6 text-muted-foreground">
                      {analysis.trustNote}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="max-h-[60vh] space-y-3 overflow-y-auto pl-2" role="log">
            {record.conversation.map((m, i) => (
              <div key={i} className={cn("flex gap-2.5", m.role === "user" && "flex-row-reverse")}>
                {m.role === "assistant" ? (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-emerald-500 text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <PatientAvatar name={record.fullName} className="h-7 w-7 text-xs" />
                )}
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-7 whitespace-pre-wrap",
                    m.role === "user"
                      ? "rounded-br-md bg-primary/10 border border-primary/20"
                      : "rounded-bl-md bg-secondary border"
                  )}
                >
                  {m.content}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/* ============================================================
   Dashboard main
============================================================ */

/* ============================================================
   GuestGate
============================================================ */

/** صفحه نمایش داده‌شده وقتی بدون ورود به داشبورد مراجعه شود؛
 *  پس از چند ثانیه به‌طور خودکار به درگاه ورود پزشکان برمی‌گردد (نه سایت اصلی).
 *  مورد ۲: خروج/دسترسی بدون ورود باید به پنل ورود برگردد، نه سایت بیماران. */
function GuestGate() {
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const t = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(t);
          window.location.href = "/?view=doctor";
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <span className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 text-primary">
        <KeyRound className="h-10 w-10" />
      </span>
      <h1 className="text-xl font-black">ورود به داشبورد فقط با لینک اختصاصی</h1>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">
        این بخش مخصوص پزشکان است و از منوی سایت قابل دسترسی نیست.
        برای ورود از لینک اختصاصی درمانگاه استفاده کنید.
      </p>
      <p className="mt-4 text-xs font-bold text-muted-foreground">
        تا {toFaDigits(countdown)} ثانیه دیگر به درگاه ورود پزشکان منتقل می‌شوید…
      </p>
      <Button
        onClick={() => {
          window.location.href = "/?view=doctor";
        }}
        variant="outline"
        className="mt-5 rounded-full border-primary/30 px-6 hover:bg-primary/10 hover:text-primary"
      >
        <House className="h-4 w-4" />
        رفتن به درگاه ورود پزشکان
      </Button>
    </div>
  );
}

export function DoctorDashboardView() {
  const [doctor, setDoctor] = useState<PublicDoctor | null>(null);
  const [authState, setAuthState] = useState<"loading" | "guest" | "doctor">("loading");
  const [tab, setTab] = useState("patients");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  /* با اولین تعامل پزشک با داشبورد، زمینه صدا آماده می‌شود تا
     زنگ تماس ورودی (مورد ۴) حتی وقتی صفحه در پس‌زمینه است پخش شود */
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      /* خروج از داشبورد = توقف زنگ */
      stopRingtone();
    };
  }, []);

  useEffect(() => {
    publicFetch<{ doctor: PublicDoctor }>("/api/doctor/me")
      .then((d) => {
        setDoctor(d.doctor);
        setAuthState("doctor");
      })
      .catch(() => setAuthState("guest"));
  }, []);

  if (authState === "loading") {
    return (
      <div className="flex justify-center py-28">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (authState === "guest") {
    /* اگر بدون ورود روی داشبورد باز شده، بعد از چند ثانیه به‌طور خودکار به صفحه اصلی برمی‌گردیم */
    return <GuestGate />;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 lg:py-10">
      {/* مورد ۱۲: تم مستقل پنل پزشک — هنگام خروج از پنل، تم سایت برمی‌گردد */}
      <PanelThemeController panel="doctor" />
      {selectedPatientId && doctor ? (
        <PatientDetail
          id={selectedPatientId}
          doctorName={doctor.name}
          onBack={() => setSelectedPatientId(null)}
          onStatusChange={() => {}}
        />
      ) : (
        doctor && (
          <>
            {/* doctor header — مورد ۴/۵: عکس پزشک + مورد ۶: وضعیت شیفت از زمان‌بندی واقعی */}
            <div className="ring-card mb-6 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <DoctorPhotoAvatar doctorId={doctor.id} name={doctor.name} hasPhoto={doctor.hasPhoto} size={64} className="shadow-lg shadow-teal-500/20" />
                <div>
                  <h1 className="text-lg font-black">{doctor.name}</h1>
                  <p className="text-xs font-semibold text-primary">{doctor.specialty}</p>
                  {(doctor.todayShiftRanges?.length ?? 0) > 0 && (
                    <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground">
                      شیفت امروز: {doctor.todayShiftRanges!.join(" و ")}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold",
                    (doctor.onShiftNow ?? doctor.isOnShift)
                      ? "border-emerald-300 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-slate-300 text-muted-foreground dark:border-slate-600"
                  )}
                >
                  <span className={cn("h-2 w-2 rounded-full", (doctor.onShiftNow ?? doctor.isOnShift) ? "animate-pulse bg-emerald-500" : "bg-slate-400")} />
                  {(doctor.onShiftNow ?? doctor.isOnShift) ? "در شیفت درمانگاه" : "خارج از شیفت"}
                </span>
                {/* مورد ۲: زنگوله اعلان لحظه‌ای پزشک — با هر رخداد، زنگ کوچک + نوتیف */}
                <DoctorBell />
                {/* مورد ۱۲: تغییر تم مخصوص این پنل — مستقل از سایت و سایر پنل‌ها */}
                <PanelThemeToggle panel="doctor" />
              </div>
            </div>

            <Tabs
              value={tab}
              onValueChange={(v) => {
                unlockAudio();
                setTab(v);
                /* خواست مدیر: با هر کلیک، صفحه به ابتدای بخش بارگذاری‌شده برود */
                try {
                  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
                } catch {
                  window.scrollTo(0, 0);
                }
              }}
              dir="rtl"
            >
              {/* مورد ۱: منوی پنل پزشک در موبایل دیگر به‌هم نمی‌ریزد — در موبایل شبکهٔ ۲×۲
                  منظم با فاصله استاندارد و متنِ هم‌اندازه؛ در دسکتاپ هر ۴ گزینه یک ردیف */}
              <TabsList className="mb-6 grid h-auto w-full max-w-xl grid-cols-2 gap-1.5 rounded-2xl p-1.5 sm:grid-cols-4">
                <TabsTrigger value="patients" className="h-11 whitespace-nowrap rounded-xl px-2 text-[12.5px] sm:h-auto sm:text-[13px]">
                  <UserRound className="h-4 w-4 shrink-0" />
                  بیماران
                </TabsTrigger>
                <TabsTrigger value="online" className="h-11 whitespace-nowrap rounded-xl px-2 text-[12.5px] sm:h-auto sm:text-[13px]">
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  تماس صوتی/تصویری
                </TabsTrigger>
                <TabsTrigger value="links" className="h-11 whitespace-nowrap rounded-xl px-2 text-[12.5px] sm:h-auto sm:text-[13px]">
                  <Globe className="h-4 w-4 shrink-0" />
                  لینک‌ها و شیفت
                </TabsTrigger>
                <TabsTrigger value="settings" className="h-11 whitespace-nowrap rounded-xl px-2 text-[12.5px] sm:h-auto sm:text-[13px]">
                  <Settings2 className="h-4 w-4 shrink-0" />
                  تنظیمات
                </TabsTrigger>
              </TabsList>

              <TabsContent value="patients">
                <PatientsPanel doctor={doctor} onSelectPatient={setSelectedPatientId} onDoctorUpdate={setDoctor} />
              </TabsContent>
              <TabsContent value="online">
                {/* مورد ۴: بخش اختصاصی تماس‌های صوتی و تصویری + زنگ تماس ورودی */}
                <OnlineVisitsPanel />
              </TabsContent>
              <TabsContent value="links">
                <LinksPanel doctor={doctor} onDoctorUpdate={setDoctor} />
              </TabsContent>
              <TabsContent value="settings">
                <SettingsPanel doctorUsername={doctor.username} />
              </TabsContent>
            </Tabs>
          </>
        )
      )}
    </div>
  );
}

/* ---------- patients panel ---------- */
function PatientsPanel({
  doctor,
  onSelectPatient,
  onDoctorUpdate,
}: {
  doctor: PublicDoctor;
  onSelectPatient: (id: string) => void;
  onDoctorUpdate: (d: PublicDoctor) => void;
}) {
  const [patients, setPatients] = useState<PatientListItem[] | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const knownIds = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true);
  /* مورد ۱: شروع خودکار ویزیت — فقط یک بار پس از ورود پزشک */
  const autoStartFired = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await publicFetch<{ patients: PatientListItem[] }>("/api/doctor/patients");
      /* refresh doctor shift state */
      publicFetch<{ doctor: PublicDoctor }>("/api/doctor/me").then((d) => onDoctorUpdate(d.doctor)).catch(() => {});
      if (!firstLoad.current) {
        const fresh = res.patients.find((p) => !knownIds.current.has(p.id));
        if (fresh) toast.info(`بیمار جدید: ${fresh.fullName} (${fresh.code})`);
      }
      knownIds.current = new Set(res.patients.map((p) => p.id));
      firstLoad.current = false;
      setPatients(res.patients);
    } catch {
      setPatients([]);
    }
  }, [onDoctorUpdate]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const t = setInterval(() => void load(), 7000);
    return () => clearInterval(t);
  }, [load]);

  /* مورد ۱ خواسته کاربر: به‌محض ورود پزشک به داشبورد، ویزیتِ پرونده‌های «در انتظار»
     به‌صورت خودکار آغاز می‌شود؛ بیمار همان لحظه با اعلان مطلع می‌شود و نیازی به
     کلیک دستی «شروع ویزیت» نیست. */
  useEffect(() => {
    if (autoStartFired.current) return;
    autoStartFired.current = true;
    postJSON<{ started: number }>("/api/doctor/visits/auto-start", {})
      .then((r) => {
        if (r.started > 0) {
          toast.success(
            `${r.started.toLocaleString("fa-IR")} ویزیت به‌صورت خودکار شروع شد؛ بیماران مطلع شدند`,
            { duration: 5000 }
          );
          void load();
        }
      })
      .catch(() => {});
     
  }, []);

  const filtered = useMemo(() => {
    let list = patients ?? [];
    if (filter !== "all") list = list.filter((p) => p.severity === filter);
    if (query.trim()) {
      const q = query.trim();
      list = list.filter((p) => p.fullName.includes(q) || p.code.includes(q.toUpperCase()));
    }
    return list;
  }, [patients, filter, query]);

  const counts = useMemo(() => {
    const c = { all: patients?.length ?? 0, critical: 0, urgent: 0, waiting: 0 };
    for (const p of patients ?? []) {
      if (p.severity === "critical") c.critical++;
      if (p.severity === "urgent") c.urgent++;
      if (p.status === "waiting") c.waiting++;
    }
    return c;
  }, [patients]);

  const FILTERS: { key: string; label: string }[] = [
    { key: "all", label: `همه (${counts.all.toLocaleString("fa-IR")})` },
    { key: "critical", label: `🔴 بحرانی (${counts.critical.toLocaleString("fa-IR")})` },
    { key: "urgent", label: `🟠 فوری (${counts.urgent.toLocaleString("fa-IR")})` },
    { key: "pending", label: "در حال ارزیابی" },
  ];

  return (
    <div className="space-y-5">
      {/* stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: UserRound, label: "کل بیماران", value: counts.all, tint: "bg-primary/10 text-primary" },
          { icon: Activity, label: "بحرانی", value: counts.critical, tint: "bg-rose-500/10 text-rose-500" },
          { icon: Activity, label: "فوری", value: counts.urgent, tint: "bg-orange-500/10 text-orange-500" },
          { icon: Clock3, label: "در انتظار ویزیت", value: counts.waiting, tint: "bg-emerald-500/10 text-emerald-500" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-card p-4 card-hover">
            <span className={cn("mb-2 flex h-9 w-9 items-center justify-center rounded-xl", s.tint)}>
              <s.icon className="h-4.5 w-4.5" />
            </span>
            <p className="text-2xl font-black">{s.value.toLocaleString("fa-IR")}</p>
            <p className="text-xs font-semibold text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* controls */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "seg-btn rounded-full border px-4 py-1.5 text-xs font-bold",
              filter === f.key
                ? "border-primary bg-primary text-white shadow-md shadow-teal-500/25"
                : "border-border bg-card hover:border-primary hover:text-primary"
            )}
          >
            {f.label}
          </button>
        ))}
        <div className="relative ms-auto w-44 sm:w-56">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی نام یا کد…"
            className="h-9 rounded-full pr-9"
          />
        </div>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-full border-primary/30 hover:bg-primary/10"
          aria-label="به‌روزرسانی لیست"
          onClick={() => {
            setRefreshing(true);
            void load().finally(() => setRefreshing(false));
          }}
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>
      </div>

      {/* list */}
      {patients === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary/30 bg-primary/5 p-12 text-center">
          <Stethoscope className="mx-auto mb-3 h-10 w-10 text-primary/50" />
          <p className="font-bold">هنوز بیماری در لیست نیست</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-7 text-muted-foreground">
            {doctor.isOnShift
              ? "بیماران درمانگاه و ویزیت‌های آنلاین شما به‌محض تکمیل پذیرش هوشمند، همین‌جا ظاهر می‌شوند."
              : "ویزیت‌های آنلاینِ انتخاب‌شده توسط بیماران به‌محض تکمیل پذیرش هوشمند اینجا می‌آیند. برای دیدن بیماران درمانگاه، شیفت را آغاز کنید."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {filtered.map((p) => (
              <motion.button
                key={p.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                onClick={() => onSelectPatient(p.id)}
                className="card-hover flex w-full flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 text-right"
              >
                <PatientAvatar name={p.fullName} />
                <div className="min-w-40 flex-1">
                  {/* مورد ۵: پزشک باید بلافاصله بفهمد این بیمار حضوری می‌آید یا آنلاین بوده */}
                  <p className="flex flex-wrap items-center gap-2 font-bold">
                    {p.fullName}
                    {p.visitKind === "online" ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border border-violet-300 bg-violet-500/10 px-2.5 py-1 text-[10.5px] font-black text-violet-700 shadow-sm shadow-violet-500/10 dark:border-violet-500/40 dark:text-violet-300"
                        title="این بیمار از منوی «ویزیت آنلاین» سایت آمده است — ویزیت کاملاً غیرحضوری است"
                      >
                        <Video className="h-3.5 w-3.5" />
                        ویزیت آنلاین غیرحضوری
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-500/10 px-2.5 py-1 text-[10.5px] font-black text-emerald-700 shadow-sm shadow-emerald-500/10 dark:border-emerald-500/40 dark:text-emerald-300"
                        title="این بیمار از لیست پزشکان یا دکمه شروع پذیرش هوشمند آمده — برای ویزیت حضوری به درمانگاه می‌آید"
                      >
                        <Building2 className="h-3.5 w-3.5" />
                        پیش ویزیت حضوری
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{p.complaint}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-primary" style={{ direction: "ltr" }}>{p.code}</span>
                  <SeverityBadge severity={p.severity} />
                  <StatusBadge status={p.status} />
                  <PayStatusChip status={p.payStatus} />
                  {(p.attachmentCount ?? 0) > 0 && (
                    <span
                      className="flex items-center gap-1 rounded-full border border-primary/25 bg-primary/5 px-2.5 py-0.5 text-[11px] font-bold text-primary"
                      title="بیمار مدارک پیوست کرده است"
                    >
                      <Paperclip className="h-3 w-3" />
                      {(p.attachmentCount ?? 0).toLocaleString("fa-IR")}
                    </span>
                  )}
                  {p.hasPrescription && (
                    <span
                      className="flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-600 dark:border-amber-500/40 dark:text-amber-400"
                      title="نسخه ثبت شده است"
                    >
                      <Pill className="h-3 w-3" />
                      نسخه ✓
                    </span>
                  )}
                  <span className="flex items-center gap-1 rounded-full border bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                    {p.visitKind === "online" ? <Globe className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
                    {p.visitKind === "online" ? "آنلاین" : "حضوری"}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{timeAgoFa(p.createdAt)}</span>
                  <span className="rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-white">مشاهده پرونده</span>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
          <p className="pt-2 text-center text-xs text-muted-foreground">
            لیست هر ۷ ثانیه خودکار به‌روزرسانی می‌شود • {patients.length.toLocaleString("fa-IR")} پرونده
          </p>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   مرکز تماس — مورد ۴: بخش اختصاصی تماس‌های صوتی و تصویری پزشک
   - درخواست جدید بیمار → زنگ تماس ورودی + کارت متحرک پاسخ
   - تماس فعال → «پیوستن مجدد» به اتاق جداگانه (مورد ۵)
   - تاریخچه تماس‌های اخیر
   ============================================================ */
function OnlineVisitsPanel() {
  const [sessions, setSessions] = useState<VisitSessionMeta[] | null>(null);
  const [busyId, setBusyId] = useState("");
  /* زنگ تماس ورودی — مورد ۴ */
  const knownRequestedIds = useRef<Set<string> | null>(null);
  const [ringingSession, setRingingSession] = useState<VisitSessionMeta | null>(null);
  const [ringMuted, setRingMuted] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await publicFetch<{ sessions: VisitSessionMeta[] }>("/api/online-visit");
      const list = res.sessions ?? [];
      setSessions(list);

      /* تشخیص تماس ورودی جدید → زنگ + کارت پاسخ */
      const requested = list.filter((s) => s.status === "requested");
      if (knownRequestedIds.current) {
        const fresh = requested.find((s) => !knownRequestedIds.current!.has(s.id));
        if (fresh) {
          setRingingSession(fresh);
          if (!ringMuted) startRingtone();
          toast.info(`درخواست تماس ${fresh.mode === "audio" ? "تلفنی" : "تصویری"} از ${fresh.record?.fullName ?? "بیمار"}`, {
            duration: 12000,
            description: "از بخش «تماس صوتی/تصویری» پاسخ دهید",
          });
        }
      }
      knownRequestedIds.current = new Set(requested.map((s) => s.id));

      /* اگر تماسِ در حال زنگ، دیگر در لیست نیست (لغو/تمام شده) → قطع زنگ */
      setRingingSession((ring) => {
        if (ring && !list.some((s) => s.id === ring.id && s.status === "requested")) {
          stopRingtone();
          return null;
        }
        return ring;
      });
    } catch {
      setSessions([]);
    }
  }, [ringMuted]);

  useEffect(() => {
    void load();
    /* مورد ۴: هر ۴ ثانیه بررسی تماس ورودی — پاسخ سریع‌تر به بیمار */
    const t = setInterval(() => void load(), 4000);
    return () => {
      clearInterval(t);
      stopRingtone();
    };
  }, [load]);

  /* مورد ۵: پزشک با «پیوستن» مستقیم به اتاق تماس جداگانه هدایت می‌شود */
  const gotoRoom = (s: VisitSessionMeta) => {
    stopRingtone();
    setRingingSession(null);
    window.location.href = `/?view=visit-room&code=${encodeURIComponent(s.code)}`;
  };

  const accept = async (s: VisitSessionMeta) => {
    if (busyId) return;
    setBusyId(s.id);
    stopRingtone();
    try {
      await postJSON("/api/doctor/visits/auto-start", {});
      const res = await fetch("/api/online-visit", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders("/api/online-visit") },
        body: JSON.stringify({ id: s.id, action: "accept" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "خطا در پیوستن به نشست");
      gotoRoom(data.session);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در پیوستن به نشست");
      setBusyId("");
    }
  };

  const decline = (s: VisitSessionMeta) => {
    stopRingtone();
    setRingingSession(null);
    toast.info("زنگ تماس قطع شد؛ درخواست در لیست باقی می‌ماند");
  };

  const incoming = sessions?.filter((s) => s.status === "requested") ?? [];
  const activeCalls = sessions?.filter((s) => s.status === "active") ?? [];
  const pastCalls = sessions?.filter((s) => s.status === "ended") ?? [];

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-sky-400/30 bg-sky-500/[0.05] p-4">
        <p className="flex items-center gap-2 text-xs font-bold leading-6 text-sky-700 dark:text-sky-200">
          <PhoneCall className="h-4 w-4" />
          این بخش فقط برای تماس‌های صوتی و تصویری است: درخواست تماس بیماران با زنگ اعلان به شما خبر می‌دهد؛
          با «پاسخ» مستقیم به اتاق تماس جداگانه می‌روید و صدا/تصویر مستقیم بین شما و بیمار جریان دارد.
        </p>
      </div>

      {/* ---------- کارت تماس ورودی با زنگ (مورد ۴) ---------- */}
      <AnimatePresence>
        {ringingSession && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            className="relative overflow-hidden rounded-3xl border-2 border-sky-400 bg-gradient-to-l from-sky-600 to-indigo-600 p-5 text-white shadow-2xl shadow-sky-500/40"
          >
            {/* حلقه‌های ضربان‌دار دور آیکون */}
            <motion.div
              className="pointer-events-none absolute -top-8 -left-8 h-36 w-36 rounded-full border-4 border-white/20"
              animate={{ scale: [1, 1.5], opacity: [0.7, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
              aria-hidden
            />
            <div className="relative flex flex-wrap items-center gap-4">
              <motion.span
                animate={{ rotate: [0, -12, 12, -12, 0] }}
                transition={{ duration: 1.2, repeat: Infinity }}
                className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 ring-2 ring-white/40 backdrop-blur"
              >
                {ringingSession.mode === "audio" ? <Phone className="h-7 w-7" /> : <Video className="h-7 w-7" />}
              </motion.span>
              <div className="min-w-40 flex-1">
                <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-white/80">
                  <BellRing className="h-3.5 w-3.5" />
                  تماس {ringingSession.mode === "audio" ? "تلفنی" : "تصویری"} ورودی
                </p>
                <p className="text-lg font-black">{ringingSession.record?.fullName ?? "بیمار"}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-white/80">{ringingSession.record?.complaint ?? "—"}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={busyId === ringingSession.id}
                  onClick={() => void accept(ringingSession)}
                  className="h-11 rounded-full bg-emerald-500 px-6 text-white shadow-lg shadow-emerald-900/40 hover:bg-emerald-400"
                >
                  {busyId === ringingSession.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4.5 w-4.5" />}
                  پاسخ به تماس
                </Button>
                <Button
                  size="sm"
                  onClick={() => decline(ringingSession)}
                  className="h-11 rounded-full bg-white/15 px-4 text-white ring-1 ring-white/30 hover:bg-white/25"
                >
                  <PhoneOff className="h-4.5 w-4.5" />
                  قطع زنگ
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- دکمه بی‌صدا کردن زنگ ---------- */}
      <div className="flex justify-end">
        <button
          onClick={() => setRingMuted((v) => !v)}
          className="flex items-center gap-1.5 rounded-full border border-dashed border-sky-400/50 bg-sky-500/[0.06] px-3 py-1.5 text-[11px] font-bold text-sky-600 transition-colors hover:bg-sky-500/10 dark:text-sky-300"
          aria-pressed={ringMuted}
        >
          {ringMuted ? <PhoneOff className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
          {ringMuted ? "زنگ تماس ورودی: بی‌صدا" : "زنگ تماس ورودی: فعال"}
        </button>
      </div>

      {/* ---------- تماس‌های فعال ---------- */}
      {activeCalls.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-black text-emerald-600 dark:text-emerald-300">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            تماس‌های در جریان
          </h3>
          {activeCalls.map((s) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-400/50 bg-emerald-500/[0.06] p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
                {s.mode === "audio" ? <Phone className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </span>
              <div className="min-w-40 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-bold">
                  {s.record?.fullName ?? "بیمار"}
                  <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white">در حال تماس</span>
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground" style={{ direction: "ltr" }}>{s.code}</p>
              </div>
              <Button size="sm" onClick={() => gotoRoom(s)} className="btn-med rounded-full">
                <Phone className="h-3.5 w-3.5" />
                پیوستن مجدد به اتاق
              </Button>
            </motion.div>
          ))}
        </div>
      )}

      {/* ---------- درخواست‌های در انتظار پاسخ (بدون زنگ — همان‌های بی‌پاسخ قبلی) ---------- */}
      {sessions === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : incoming.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-sm font-black">در انتظار پاسخ شما</h3>
          {incoming.map((s) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4",
                s.id !== ringingSession?.id && "border-sky-400/50 shadow-md shadow-sky-500/10"
              )}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-md">
                {s.mode === "audio" ? <Phone className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </span>
              <div className="min-w-40 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-bold">
                  {s.record?.fullName ?? "بیمار"}
                  <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-black text-sky-600 dark:text-sky-300">
                    {s.mode === "audio" ? "تلفنی" : "تصویری"}
                  </span>
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {s.record?.complaint ?? "—"} • موبایل: <span style={{ direction: "ltr" }}>{s.phone}</span>
                </p>
              </div>
              <span className="text-[11px] font-black text-sky-600 dark:text-sky-300" style={{ direction: "ltr" }}>
                {s.code}
              </span>
              <span className="text-[11px] text-muted-foreground">{timeAgoFa(s.createdAt ?? "")}</span>
              <Button size="sm" onClick={() => void accept(s)} disabled={busyId === s.id} className="btn-med rounded-full">
                {busyId === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Phone className="h-3.5 w-3.5" />}
                پاسخ و ورود به اتاق تماس
              </Button>
            </motion.div>
          ))}
        </div>
      ) : activeCalls.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-sky-400/40 bg-sky-500/[0.04] p-12 text-center">
          <PhoneCall className="mx-auto mb-3 h-10 w-10 text-sky-400/60" />
          <p className="font-bold">درخواست تماسی وجود ندارد</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-7 text-muted-foreground">
            وقتی بیمار از صفحه پیگیری، درخواست تماس تلفنی یا تصویری ثبت کند، همین‌جا با زنگ اعلان ظاهر می‌شود.
            برای شنیدن زنگ، یک بار هر جای صفحه کلیک کنید تا صدا فعال شود.
          </p>
        </div>
      ) : null}

      {/* ---------- تاریخچه تماس‌های اخیر ---------- */}
      {pastCalls.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <h3 className="flex items-center gap-2 text-sm font-black text-muted-foreground">
            <Clock3 className="h-4 w-4" />
            تماس‌های اخیر
          </h3>
          {pastCalls.slice(0, 6).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed bg-secondary/40 p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-500/15 text-slate-500 dark:text-slate-400">
                {s.mode === "audio" ? <Phone className="h-4 w-4" /> : <Video className="h-4 w-4" />}
              </span>
              <div className="min-w-32 flex-1">
                <p className="text-sm font-bold">{s.record?.fullName ?? "بیمار"}</p>
                <p className="text-[11px] text-muted-foreground">{timeAgoFa(s.createdAt ?? "")} • <span style={{ direction: "ltr" }}>{s.code}</span></p>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-black text-muted-foreground">
                {s.endedAt ? `تمام‌شده ${timeAgoFa(s.endedAt)}` : "تمام‌شده"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- links & shift panel ---------- */
function LinksPanel({
  doctor,
  onDoctorUpdate,
}: {
  doctor: PublicDoctor;
  onDoctorUpdate: (d: PublicDoctor) => void;
}) {
  const [shifting, setShifting] = useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const personalUrl = `${origin}/?view=triage&doctor=${doctor.slug}`;
  const clinicUrl = `${origin}/?view=triage&clinic=${doctor.clinicCode}`;

  const copy = async (url: string, label: string) => {
    try {
      const ok = await copyText(url);
      if (ok) toast.success(`${label} کپی شد`);
      else toast.error("کپی نشد");
    } catch {
      toast.error("کپی نشد");
    }
  };

  const toggleShift = async (val: boolean) => {
    setShifting(true);
    try {
      const res = await postJSON<{ doctor: PublicDoctor; message: string }>("/api/doctor/shift", { isOnShift: val });
      onDoctorUpdate(res.doctor);
      toast.success(res.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا");
    } finally {
      setShifting(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* shift control */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <Power className="h-5 w-5 text-primary" />
          شیفت درمانگاه
        </h3>
        <p className="mb-5 text-xs leading-6 text-muted-foreground">
          وقتی شیفت فعال باشد، بیمارانی که با کد درمانگاه «{doctor.clinicCode}» پذیرش می‌شوند فقط برای شما
          (و سایر پزشکانِ در شیفتِ همین درمانگاه) قابل مشاهده‌اند؛ نه هیچ پزشک دیگری.
        </p>
        <div className="flex items-center justify-between rounded-2xl border border-dashed border-primary/30 bg-primary/5 p-4">
          <div>
            <p className="font-bold">{doctor.isOnShift ? "شیفت شما فعال است ✅" : "شیفت غیرفعال"}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{doctor.clinicName} — کد: {doctor.clinicCode}</p>
          </div>
          <Switch
            checked={doctor.isOnShift}
            disabled={shifting}
            onCheckedChange={toggleShift}
            aria-label="فعال/غیرفعال کردن شیفت درمانگاه"
            className="data-[state=checked]:bg-emerald-500"
          />
        </div>
        <p className="mt-4 rounded-xl bg-secondary p-3 text-xs leading-6 text-muted-foreground">
          پایان شیفت را فراموش نکنید؛ پس از پایان شیفت، بیماران جدید درمانگاه به لیست شما اضافه نمی‌شوند.
        </p>
      </div>

      {/* personal link */}
      <LinkCard
        title="لینک اختصاصی ویزیت آنلاین"
        desc="این لینک را در کانال‌های خود قرار دهید؛ پذیرش هوشمندِ بیمار مستقیم به داشبورد شما ارسال می‌شود."
        url={personalUrl}
        qrValue={personalUrl}
        onCopy={() => copy(personalUrl, "لینک اختصاصی")}
        badge="آنلاین"
      />

      {/* clinic kiosk link */}
      <LinkCard
        title="لینک کیوسک درمانگاه"
        desc="این لینک را روی تبلت پذیرش درمانگاه قرار دهید؛ بیمارانِ درمانگاه فقط توسط پزشکِ در شیفت دیده می‌شوند."
        url={clinicUrl}
        qrValue={clinicUrl}
        onCopy={() => copy(clinicUrl, "لینک کیوسک درمانگاه")}
        badge="درمانگاه"
        accent="amber"
      />

      <div className="rounded-3xl border border-dashed border-primary/40 bg-primary/5 p-6 lg:col-span-2">
        <h3 className="mb-2 font-bold">چطور کار می‌کند؟</h3>
        <ol className="list-inside list-decimal space-y-1.5 text-sm leading-8 text-muted-foreground">
          <li>بیمار با لینک شما (یا لینک درمانگاه) پذیرش هوشمند را کامل می‌کند و کد یکتا می‌گیرد.</li>
          <li>پرونده به‌صورت خودکار در لیست «بیماران» همین داشبورد ثبت می‌شود؛ با سطح فوریت رنگ‌بندی‌شده.</li>
          <li>با کلیک روی نام بیمار، شرح‌حال کامل + نظر جمع‌بندی هوش مصنوعی را می‌بینید.</li>
          <li>در اتاق ویزیت فقط معاینه و درمان! دیگر نیازی به پرسیدن سؤال‌های تکراری نیست.</li>
        </ol>
      </div>
    </div>
  );
}

function LinkCard({
  title,
  desc,
  url,
  qrValue,
  onCopy,
  badge,
  accent = "teal",
}: {
  title: string;
  desc: string;
  url: string;
  qrValue: string;
  onCopy: () => void;
  badge: string;
  accent?: "teal" | "amber";
}) {
  return (
    <div className="rounded-3xl border bg-card p-6">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-black">
          <Globe className="h-5 w-5 text-primary" />
          {title}
        </h3>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
            accent === "teal" ? "bg-primary/10 text-primary" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
          )}
        >
          {badge}
        </span>
      </div>
      <p className="mb-4 text-xs leading-6 text-muted-foreground">{desc}</p>
      <div className="flex items-center gap-4">
        <div className="flex-1 space-y-2">
          {/* نمایش کامل آدرس با شکستن خط — نه بریدن آن */}
          <div
            className="break-all rounded-xl border bg-secondary px-3 py-2.5 text-[11px] font-semibold leading-5 text-muted-foreground selection:bg-primary/20"
            style={{ direction: "ltr", textAlign: "left" }}
          >
            {url}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCopy} size="sm" className="btn-med flex-1 rounded-xl">
              <Copy className="h-4 w-4" />
              کپی لینک
            </Button>
            <a href={url} target="_blank" rel="noreferrer" className="flex-1">
              <Button variant="outline" size="sm" className="w-full rounded-xl border-primary/30 hover:bg-primary/10 hover:text-primary">
                <ExternalLink className="h-4 w-4" />
                باز کردن
              </Button>
            </a>
          </div>
        </div>
        <div className="rounded-xl border bg-white p-2" title={qrValue}>
          <QRCodeSVG value={qrValue} size={96} fgColor="#0d9488" level="M" />
        </div>
      </div>
    </div>
  );
}

/* ---------- settings panel ---------- */
function SettingsPanel({ doctorUsername }: { doctorUsername?: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  /* تغییر نام کاربری — خواسته صاحب سایت: پزشک خودش یوزرش را عوض می‌کند؛
     گزارش تغییر در پنل ادمین (تب لاگ ورود) ثبت می‌شود */
  const [username, setUsername] = useState("");
  const [userPass, setUserPass] = useState("");
  const [userBusy, setUserBusy] = useState(false);

  const changePassword = async () => {
    if (next !== confirm) {
      toast.error("تکرار رمز جدید مطابقت ندارد");
      return;
    }
    setBusy(true);
    try {
      await postJSON<{ message: string }>("/api/doctor/password", {
        currentPassword: current,
        newPassword: next,
      });
      toast.success("رمز عبور با موفقیت تغییر کرد");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در تغییر رمز");
    } finally {
      setBusy(false);
    }
  };

  const changeUsername = async () => {
    if (!username.trim() || !userPass) return;
    setUserBusy(true);
    try {
      await postJSON<{ message: string; username: string }>("/api/doctor/account", {
        currentPassword: userPass,
        newUsername: username.trim().toLowerCase(),
      });
      toast.success("نام کاربری با موفقیت تغییر کرد؛ مدیریت هم همین لحظه گزارش آن را می‌بیند");
      setUsername("");
      setUserPass("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در تغییر نام کاربری");
    } finally {
      setUserBusy(false);
    }
  };

  const logout = async () => {
    try {
      await postJSON("/api/doctor/logout", {});
      toast.success("خارج شدید؛ تا لحظه دیگر به درگاه ورود پزشکان برمی‌گردیم");
      /* مورد ۲: پس از خروج باید به پنل ورود پزشکان برگردیم، نه سایت اصلی */
      setTimeout(() => {
        window.location.href = "/?view=doctor";
      }, 700);
    } catch {
      toast.error("خطا در خروج");
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <UserRoundCog className="h-5 w-5 text-primary" />
          تغییر نام کاربری
        </h3>
        <p className="mb-5 text-xs leading-6 text-muted-foreground">
          نام کاربری فعلی شما: <b style={{ direction: "ltr" }} className="text-foreground">{doctorUsername ?? "—"}</b> — می‌توانید آن را عوض کنید؛ مدیریت به‌صورت خودکار گزارش این تغییر را دریافت می‌کند و نام کاربری جدید در همه‌جا (لینک اختصاصی، پنل مدیریت و ورود) اعمال می‌شود.
        </p>
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="new-username">نام کاربری جدید</Label>
            <Input
              id="new-username"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))}
              placeholder="مثلاً: dr.rezaei"
              className="h-11 rounded-xl"
              style={{ direction: "ltr" }}
              maxLength={20}
            />
            {username && !/^[a-z0-9._]{3,20}$/.test(username) && (
              <p className="text-xs font-semibold text-rose-500">۳ تا ۲۰ کاراکتر — فقط حروف لاتین کوچک، رقم، نقطه یا زیرخط</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="user-pass">رمز فعلی (برای تایید تغییر)</Label>
            <Input
              id="user-pass"
              type="password"
              value={userPass}
              onChange={(e) => setUserPass(e.target.value)}
              className="h-11 rounded-xl"
              style={{ direction: "ltr" }}
            />
          </div>
          <Button
            onClick={changeUsername}
            disabled={userBusy || !/^[a-z0-9._]{3,20}$/.test(username) || !userPass}
            className="btn-med h-11 w-full rounded-xl"
          >
            {userBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            ذخیره نام کاربری جدید
          </Button>
        </div>
      </div>

      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <KeyRound className="h-5 w-5 text-primary" />
          تغییر رمز عبور
        </h3>
        <p className="mb-5 text-xs leading-6 text-muted-foreground">
          رمز اولیه هنگام ثبت‌نام تعیین شده؛ از این‌جا می‌توانید هر زمان آن را عوض کنید.
        </p>
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="cur-pass">رمز فعلی</Label>
            <Input id="cur-pass" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className="h-11 rounded-xl" style={{ direction: "ltr" }} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-pass">رمز جدید</Label>
            <Input id="new-pass" type="password" value={next} onChange={(e) => setNext(e.target.value)} className="h-11 rounded-xl" style={{ direction: "ltr" }} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="conf-pass">تکرار رمز جدید</Label>
            <Input
              id="conf-pass"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={cn("h-11 rounded-xl", confirm && next !== confirm && "border-rose-400")}
              style={{ direction: "ltr" }}
            />
            {confirm && next !== confirm && (
              <p className="text-xs font-semibold text-rose-500">تکرار رمز مطابقت ندارد</p>
            )}
          </div>
          <Button
            onClick={changePassword}
            disabled={busy || !current || next.length < 6 || next !== confirm}
            className="btn-med h-11 w-full rounded-xl"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            ذخیره رمز جدید
          </Button>
        </div>
      </div>

      {/* اعلان شخصی بله/تلگرام پزشک — مورد ۱ کاربر */}
      <DoctorBotsPanel />

      <div className="rounded-3xl border bg-card p-6">
        <h3 className="mb-1 flex items-center gap-2 font-black">
          <Settings2 className="h-5 w-5 text-primary" />
          حساب کاربری
        </h3>
        <p className="mb-5 text-xs leading-6 text-muted-foreground">مدیریت نشست فعلی شما در پنل پزشکان.</p>
        <div className="rounded-2xl border border-dashed border-rose-300 bg-rose-50 p-5 dark:border-rose-500/30 dark:bg-rose-500/10">
          <p className="text-sm font-bold text-rose-600 dark:text-rose-400">خروج از حساب</p>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            با خروج، دسترسی داشبورد تا ورود بعدی قطع می‌شود.
          </p>
          <Button onClick={logout} variant="outline" className="mt-4 w-full rounded-xl border-rose-300 text-rose-600 hover:bg-rose-500 hover:text-white dark:border-rose-500/40 dark:text-rose-400">
            <LogOut className="h-4 w-4" />
            خروج از حساب کاربری
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   اعلان شخصی بله/تلگرام + ایمیل پزشک — مورد ۱ و ۲ کاربر
   پزشک خودش ربات بله/تلگرامش و ایمیلش را وارد و فعال می‌کند؛ از آن
   لحظه «هر ویزیتی که برایش ثبت شود» پیام جداگانه در ربات خودش
   می‌گیرد و ایمیل هم به آدرسش می‌رود.
   ادمین هم می‌تواند همین تنظیمات را از پنل مدیریت انجام دهد.
   ============================================================ */
interface DoctorBotsConfigView {
  enabled: boolean;
  baleToken: string;
  baleChat: string;
  tgToken: string;
  tgChat: string;
  email: string;
}

interface DoctorChannelResultView {
  attempted: boolean;
  ok: boolean;
  error?: string;
}

function DoctorBotsPanel() {
  const [cfg, setCfg] = useState<DoctorBotsConfigView | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [baleToken, setBaleToken] = useState("");
  const [baleChat, setBaleChat] = useState("");
  const [tgToken, setTgToken] = useState("");
  const [tgChat, setTgChat] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRes, setTestRes] = useState<{ bale: DoctorChannelResultView; telegram: DoctorChannelResultView } | null>(null);

  const load = useCallback(() => {
    publicFetch<DoctorBotsConfigView>("/api/doctor/notify-config")
      .then((r) => {
        setCfg(r);
        setEnabled(r.enabled);
        setBaleToken(r.baleToken);
        setBaleChat(r.baleChat);
        setTgToken(r.tgToken);
        setTgChat(r.tgChat);
        setEmail(r.email ?? "");
      })
      .catch(() => setCfg(null));
  }, []);

  useEffect(load, [load]);

  const save = async (alsoTest: boolean) => {
    (alsoTest ? setTesting : setBusy)(true);
    setTestRes(null);
    try {
      if (!alsoTest) {
        const r = await postJSON<{ message: string }>("/api/doctor/notify-config", {
          enabled,
          baleToken: baleToken.trim(),
          baleChat: baleChat.trim(),
          tgToken: tgToken.trim(),
          tgChat: tgChat.trim(),
          email: email.trim(),
        });
        toast.success(r.message);
        load();
      } else {
        /* تست: اول ذخیرهٔ بی‌صدا، بعد پیام آزمایشی واقعی */
        await postJSON("/api/doctor/notify-config", {
          enabled,
          baleToken: baleToken.trim(),
          baleChat: baleChat.trim(),
          tgToken: tgToken.trim(),
          tgChat: tgChat.trim(),
          email: email.trim(),
        });
        const r = await postJSON<{ bale: DoctorChannelResultView; telegram: DoctorChannelResultView }>("/api/doctor/notify-config", { test: true });
        setTestRes(r);
        toast.info("پیام آزمایشی ارسال شد — نتیجهٔ هر کانال زیر نشان داده شده است");
        load();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ذخیرهٔ تنظیمات اعلان");
    } finally {
      setBusy(false);
      setTesting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-sky-400/25 bg-card p-6 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-300">
            <BellRing className="h-5.5 w-5.5" />
          </span>
          <div>
            <h3 className="font-black">اعلان بله، تلگرام و ایمیل — پیام هر ویزیت جدید</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              ربات خودتان را وصل کنید یا ایمیلتان را بگذارید تا هر ویزیتی که برای شما ثبت شود، همان لحظه اطلاع بگیرید
            </p>
          </div>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="فعال بودن اعلان پیام‌رسان" />
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {/* بله */}
        <div className="rounded-2xl border p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Send className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-black">بله (Bale)</p>
              <p className="text-[10px] text-muted-foreground">از سرور ایران مستقیم و بدون فیلتر کار می‌کند — پیشنهاد اصلی</p>
            </div>
          </div>
          <div className="space-y-2.5">
            <div className="space-y-1">
              <Label>توکن ربات بله شما</Label>
              <Input value={baleToken} onChange={(e) => setBaleToken(e.target.value)} placeholder="123456:AA..." className="h-11 rounded-xl" style={{ direction: "ltr" }} />
            </div>
            <div className="space-y-1">
              <Label>شناسهٔ چت (Chat ID)</Label>
              <Input value={baleChat} onChange={(e) => setBaleChat(e.target.value)} placeholder="مثلاً 123456789" className="h-11 rounded-xl" style={{ direction: "ltr" }} />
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
              <p className="text-[10px] text-muted-foreground">اختیاری — API تلگرام از سرور ایران فیلتر است</p>
            </div>
          </div>
          <div className="space-y-2.5">
            <div className="space-y-1">
              <Label>توکن ربات تلگرام شما</Label>
              <Input value={tgToken} onChange={(e) => setTgToken(e.target.value)} placeholder="123456:AA..." className="h-11 rounded-xl" style={{ direction: "ltr" }} />
            </div>
            <div className="space-y-1">
              <Label>شناسهٔ چت (Chat ID)</Label>
              <Input value={tgChat} onChange={(e) => setTgChat(e.target.value)} placeholder="مثلاً 123456789" className="h-11 rounded-xl" style={{ direction: "ltr" }} />
            </div>
          </div>
        </div>
      </div>

      {/* ایمیل پزشک — مورد ۲ کاربر */}
      <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.04] p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
            <Mail className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-black">ایمیل شما</p>
            <p className="text-[10px] text-muted-foreground">هر درخواستِ ثبت‌شده برای شما با یک ایمیل فارسی هم اطلاع داده می‌شود</p>
          </div>
        </div>
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="doctor@example.com" className="h-11 rounded-xl" style={{ direction: "ltr" }} />
        <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
          ارسال ایمیل وقتی کار می‌کند که مدیریت سامانه SMTP را فعال کرده باشد؛ در صورت مشکل با پشتیبانی در تماس باشید.
        </p>
      </div>

      {/* نتیجهٔ پیام آزمایشی */}
      {testRes && (
        <div className="mt-3 flex flex-wrap gap-2">
          <span className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black",
            !testRes.bale.attempted
              ? "border-border bg-secondary/60 text-muted-foreground"
              : testRes.bale.ok
                ? "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300"
                : "border-red-300/60 bg-red-500/10 text-red-700 dark:border-red-500/40 dark:text-red-300"
          )}>
            بله: {!testRes.bale.attempted ? "تنظیم نشده" : testRes.bale.ok ? "رسید ✅" : testRes.bale.error ?? "ناموفق"}
          </span>
          <span className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black",
            !testRes.telegram.attempted
              ? "border-border bg-secondary/60 text-muted-foreground"
              : testRes.telegram.ok
                ? "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300"
                : "border-red-300/60 bg-red-500/10 text-red-700 dark:border-red-500/40 dark:text-red-300"
          )}>
            تلگرام: {!testRes.telegram.attempted ? "تنظیم نشده" : testRes.telegram.ok ? "رسید ✅" : testRes.telegram.error ?? "ناموفق"}
          </span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => save(false)} disabled={busy} className="btn-med h-10 flex-1 rounded-xl text-xs font-black sm:flex-none sm:px-6">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          ذخیره تنظیمات
        </Button>
        <Button onClick={() => save(true)} disabled={testing} variant="outline" className="h-10 flex-1 rounded-xl text-xs font-black sm:flex-none sm:px-6">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          ذخیره و ارسال پیام آزمایشی
        </Button>
      </div>
      <p className="mt-3 rounded-xl border border-dashed border-border bg-secondary/40 px-3.5 py-2.5 text-[10.5px] leading-6 text-muted-foreground">
        راه‌اندازی سریع: در بله، ربات BotFather را باز کنید → دستور /newbot → نام و نام‌کاربری بدهید → توکن را کپی کنید؛
        بعد داخل ربات خودتان یک پیام بفرستید و آدرس <span dir="ltr">tapi.bale.ai/bot&lt;توکن&gt;/getUpdates</span> را در مرورگر باز کنید —
        همان‌جا Chat ID شما دیده می‌شود. توکن و Chat ID را همین‌جا وارد و فعال کنید. راهنمای کامل با تصویر، در PDF راه‌اندازی نوتیف آمده است.
      </p>
    </div>
  );
}
