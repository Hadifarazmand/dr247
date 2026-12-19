"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  Bell,
  CheckCheck,
  ClipboardList,
  Download,
  Eye,
  FileText,
  FolderPlus,
  Loader2,
  LogIn,
  LogOut,
  Package,
  Paperclip,
  Phone,
  PhoneCall,
  Pill,
  ShieldCheck,
  Stethoscope,
  Truck,
  UserPlus,
  UserRound,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PatientAvatar, SeverityBadge, StatusBadge } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { publicFetch, postForm, postJSON } from "@/lib/api-client";
import { playDone, playNotify, unlockAudio } from "@/lib/sounds";
import { sanitizePhoneInput } from "@/lib/phone";
import { NOTIFICATION_KIND_META } from "@/lib/notification-meta";
import { ORDER_STATUS_CLASSES, ORDER_STATUS_LABELS } from "@/lib/pharmacy";
import { InvoiceSection, ReferralsSection } from "@/components/patient/invoice-referrals";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { timeAgoFa, toFaDigits, type AttachmentMeta, type ChatEntry, type PatientMe } from "@/lib/types";

interface ArchiveRecord {
  id: string;
  code: string;
  fullName: string;
  complaint: string;
  conversation: ChatEntry[];
  summary: string | null;
  keyFindings: string[];
  redFlags: string[];
  severity: string;
  aiOpinion: string | null;
  specialtySuggested: string | null;
  status: string;
  doctorName: string | null;
  prescription: string | null;
  prescribedAt: string | null;
  prescriptionBy: string | null;
  attachments: AttachmentMeta[];
  createdAt: string;
}

/* مورد ۱۷ — اعلان‌های زنگوله بیمار */
interface PatientNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

/* مورد ۱۰ — سفارش دارو (MR) در داشبورد بیمار */
interface MedRequestRow {
  id: string;
  code: string;
  status: string;
  statusNote: string | null;
  fullName: string;
  hasPrescription: boolean;
  prescriptionType: string | null;
  items: { name: string; type: string; qty: number }[];
  insuranceName: string | null;
  createdAt: string;
}

/* مورد ۱۰ — سفارش داروخانه متصل به پرونده */
interface MedicineOrderRow {
  id: string;
  code: string;
  recordCode: string | null;
  status: string;
  statusNote: string | null;
  paymentStatus: string;
  createdAt: string;
}

/* مورد ۱۰ — نشست تماس صوتی/تصویری */
interface OnlineSessionRow {
  id: string;
  code: string;
  mode: string;
  status: string;
  phone: string;
  recordCode: string | null;
  doctorName: string | null;
  createdAt: string;
  endedAt: string | null;
}

/* مورد ۱۰: جزئیات کامل سفارش — از API رهگیری خوانده می‌شود؛ فقط خواندنی */
interface OrderDetail {
  code: string;
  kind?: string;
  status: string;
  statusNote: string | null;
  items: { name: string; type?: string; qty: number }[];
  otcItems?: { name: string; type?: string; qty: number }[];
  deliveryAddress?: string;
  phone?: string;
  note?: string | null;
  paymentMethod?: string;
  paymentStatus?: string;
  fullName?: string;
  insuranceName?: string | null;
  hasPrescription?: boolean;
  prescriptionType?: string | null;
  prescriptionCode?: string | null;
  prescriptionFileName?: string | null;
  recipient?: {
    name: string | null;
    nationalId: string | null;
    phone: string | null;
    insurance: string | null;
  } | null;
  record?: { code: string; fullName: string } | null;
  createdAt: string;
}

/* مورد ۱۰: مودال فقط‌خواندنی جزئیات سفارش — امکان ویرایش وجود ندارد.
   داده از قبل توسط رویداد کلیک والد خوانده شده؛ بدون fetch داخل effect */
function OrderDetailDialog({
  open,
  onClose,
  code,
  detail,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  code: string | null;
  detail: OrderDetail | null;
  loading: boolean;
}) {
  const items = detail ? [...(detail.items ?? []), ...(detail.otcItems ?? [])] : [];
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto rounded-3xl sm:max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            جزئیات سفارش
            {code && (
              <span className="rounded-lg bg-secondary px-2 py-0.5 text-xs font-black" style={{ direction: "ltr" }}>
                {code}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : detail ? (
          <div className="space-y-3.5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", ORDER_STATUS_CLASSES[detail.status] ?? "")}>
                {ORDER_STATUS_LABELS[detail.status] ?? detail.status}
              </span>
              {detail.paymentStatus && (
                <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-600 dark:border-slate-500/40 dark:bg-slate-500/15 dark:text-slate-300">
                  پرداخت: {detail.paymentStatus === "paid" ? "پرداخت‌شده" : "پرداخت‌نشده"}
                </span>
              )}
              {detail.kind === "direct" && (
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-black text-primary">
                  سفارش مستقل دارو
                </span>
              )}
            </div>

            {detail.fullName && (
              <p className="text-[12px] text-muted-foreground">
                سفارش‌دهنده: <b className="text-foreground">{detail.fullName}</b>
              </p>
            )}
            {detail.record && (
              <p className="text-[12px] text-muted-foreground">
                پرونده مرتبط: <b style={{ direction: "ltr" }}>{detail.record.code}</b> — {detail.record.fullName}
              </p>
            )}
            {detail.insuranceName && (
              <p className="text-[12px] text-muted-foreground">بیمه: {detail.insuranceName}</p>
            )}
            {detail.hasPrescription && (
              <div className="rounded-xl border border-amber-300/50 bg-amber-500/[0.07] p-3 text-[12px] leading-6">
                {detail.prescriptionType === "electronic"
                  ? <>نسخه الکترونیک — کد نسخه: <span style={{ direction: "ltr" }}>{detail.prescriptionCode}</span></>
                  : <>نسخه کاغذی — فایل: {detail.prescriptionFileName ?? "بارگذاری‌شده"}</>}
              </div>
            )}

            <div>
              <p className="mb-1.5 text-[11px] font-black text-muted-foreground">
                اقلام ({toFaDigits(items.length)} قلم)
              </p>
              {items.length === 0 ? (
                <p className="rounded-xl bg-secondary/60 px-3 py-2 text-[12px] text-muted-foreground">قلمی ثبت نشده است.</p>
              ) : (
                <ul className="space-y-1.5">
                  {items.map((it, i) => (
                    <li key={i} className="flex items-center gap-2 rounded-xl bg-secondary/50 px-3 py-2 text-[12px]">
                      <Pill className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                      <span className="min-w-0 flex-1 font-bold">{it.name}</span>
                      {it.type && <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-black text-primary">{it.type}</span>}
                      <span className="shrink-0 text-[10px] font-black">× {toFaDigits(it.qty)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {detail.deliveryAddress && (
              <p className="text-[12px] leading-6 text-muted-foreground">
                آدرس تحویل: <span className="text-foreground">{detail.deliveryAddress}</span>
              </p>
            )}
            {detail.phone && (
              <p className="text-[12px] text-muted-foreground">
                موبایل: <span style={{ direction: "ltr" }}>{toFaDigits(detail.phone)}</span>
              </p>
            )}
            {detail.recipient?.name && (
              <p className="text-[12px] text-muted-foreground">
                گیرنده: <span className="text-foreground">{detail.recipient.name}</span>
                {detail.recipient.phone ? ` — ${toFaDigits(detail.recipient.phone)}` : ""}
              </p>
            )}
            {detail.note && (
              <p className="rounded-xl bg-secondary/60 px-3 py-2 text-[12px] leading-6 text-muted-foreground">
                یادداشت: {detail.note}
              </p>
            )}
            {detail.statusNote && (
              <p className="rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-2 text-[12px] leading-6 text-foreground">
                آخرین وضعیت از داروخانه: {detail.statusNote}
              </p>
            )}
            <p className="text-[10px] text-muted-foreground">ثبت‌شده {timeAgoFa(detail.createdAt)}</p>
            <p className="rounded-xl bg-secondary/50 px-3 py-2 text-center text-[10px] font-bold text-muted-foreground">
              این پنجره فقط برای مشاهده است؛ تغییر سفارش فقط توسط داروخانه انجام می‌شود.
            </p>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">جزئیاتی پیدا نشد.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function fmtSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/* ============================================================
   Account view
============================================================ */

export function AccountView() {
  const [me, setMe] = useState<PatientMe | null>(null);
  const [state, setState] = useState<"loading" | "guest" | "user">("loading");
  const [records, setRecords] = useState<ArchiveRecord[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  /* مورد ۱۰: همه چیزهای حساب — سفارش دارو، خرید داروخانه و تماس‌های آنلاین */
  const [medRequests, setMedRequests] = useState<MedRequestRow[]>([]);
  const [medicineOrders, setMedicineOrders] = useState<MedicineOrderRow[]>([]);
  const [onlineSessions, setOnlineSessions] = useState<OnlineSessionRow[]>([]);
  /* مورد ۱۰: مشاهده جزئیات سفارش (فقط‌خواندنی) — fetch در رویداد کلیک، نه در effect */
  const [orderDetail, setOrderDetail] = useState<OrderDetail | null>(null);
  const [orderDetailCode, setOrderDetailCode] = useState<string | null>(null);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [orderDetailOpen, setOrderDetailOpen] = useState(false);

  const openOrder = async (code: string) => {
    setOrderDetailOpen(true);
    setOrderDetailCode(code);
    setOrderDetailLoading(true);
    setOrderDetail(null);
    try {
      const r = await publicFetch<{ order: OrderDetail }>(`/api/pharmacy/track?code=${encodeURIComponent(code)}`);
      setOrderDetail(r.order);
    } catch {
      toast.error("خواندن جزئیات سفارش ناموفق بود");
      setOrderDetailOpen(false);
    } finally {
      setOrderDetailLoading(false);
    }
  };
  /* مورد ۱۷: زنگوله اعلان‌ها */
  const [notifications, setNotifications] = useState<PatientNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const knownNotifIds = useRef<Set<string> | null>(null);
  /* وضعیت قبلی پرونده‌ها برای تشخیص «باز شدن پرونده توسط پزشک» و اطلاع‌رسانی زنده به بیمار */
  const prevStatuses = useRef<Map<string, { status: string; hasRx: boolean }>>(new Map());

  const loadNotifications = useCallback(() => {
    publicFetch<{ notifications: PatientNotification[]; unread: number }>("/api/patient/notifications")
      .then((r) => {
        /* اعلان تازه → صدای ملایم زنگ */
        if (knownNotifIds.current && r.notifications.some((n) => !knownNotifIds.current!.has(n.id))) {
          unlockAudio();
          playNotify();
        }
        knownNotifIds.current = new Set(r.notifications.map((n) => n.id));
        setNotifications(r.notifications);
        setUnread(r.unread);
      })
      .catch(() => {});
  }, []);

  const applyRecords = useCallback((incoming: ArchiveRecord[]) => {
    const prev = prevStatuses.current;
    for (const rec of incoming) {
      const before = prev.get(rec.id);
      if (before) {
        if (before.status === "waiting" && rec.status === "in_visit") {
          unlockAudio();
          playNotify();
          toast.success(`پرونده شما توسط پزشک باز شد — ویزیت شما در جریان است`, { duration: 6000 });
        } else if (!before.hasRx && rec.prescription) {
          unlockAudio();
          playDone();
          toast.success(`نسخه جدید برای پرونده شما ثبت شد — از بخش «حساب من» ببینید`, { duration: 6000 });
        } else if (before.status !== "done" && rec.status === "done") {
          toast.success(`ویزیت این پرونده کامل شد`, { duration: 5000 });
        }
      }
    }
    prevStatuses.current = new Map(
      incoming.map((rec) => [rec.id, { status: rec.status, hasRx: Boolean(rec.prescription) }])
    );
    setRecords(incoming);
  }, []);

  const loadRecords = useCallback(() => {
    publicFetch<{
      records: ArchiveRecord[];
      medRequests?: MedRequestRow[];
      medicineOrders?: MedicineOrderRow[];
      onlineSessions?: OnlineSessionRow[];
    }>("/api/patient/records")
      .then((r) => {
        applyRecords(r.records);
        setMedRequests(r.medRequests ?? []);
        setMedicineOrders(r.medicineOrders ?? []);
        setOnlineSessions(r.onlineSessions ?? []);
      })
      .catch(() => setRecords([]));
  }, [applyRecords]);

  useEffect(() => {
    publicFetch<{ patient: PatientMe }>("/api/patient/me")
      .then((r) => {
        setMe(r.patient);
        setState("user");
      })
      .catch(() => setState("guest"));
  }, []);

  useEffect(() => {
    if (state === "user") {
      loadRecords();
      loadNotifications();
    }
  }, [state, loadRecords, loadNotifications]);

  /* نظرسنجی سبک هر ۱۲ ثانیه — وقتی پزشک پرونده را باز کند بیمار همان لحظه با
     اعلان + صدا مطلع می‌شود؛ بدون لگ: فقط یک درخواست سبک و بدون رفرش صفحه */
  useEffect(() => {
    if (state !== "user") return;
    const t = setInterval(() => {
      publicFetch<{
        records: ArchiveRecord[];
        medRequests?: MedRequestRow[];
        medicineOrders?: MedicineOrderRow[];
        onlineSessions?: OnlineSessionRow[];
      }>("/api/patient/records")
        .then((r) => {
          applyRecords(r.records);
          setMedRequests(r.medRequests ?? []);
          setMedicineOrders(r.medicineOrders ?? []);
          setOnlineSessions(r.onlineSessions ?? []);
        })
        .catch(() => {});
      loadNotifications();
    }, 12_000);
    return () => clearInterval(t);
  }, [state, applyRecords, loadNotifications]);

  /* باز کردن زنگوله = علامت‌گذاری همه به‌عنوان خوانده‌شده */
  const openBell = () => {
    setBellOpen((v) => !v);
    if (!bellOpen && unread > 0) {
      postJSON("/api/patient/notifications", {})
        .then((r) => setUnread((r as { unread: number }).unread))
        .catch(() => {});
    }
  };

  const logout = async () => {
    try {
      await postJSON("/api/patient/logout", {});
      setMe(null);
      setState("guest");
      setRecords(null);
      prevStatuses.current = new Map();
      window.dispatchEvent(new CustomEvent("dr247:patient-auth"));
      toast.success("از حساب خود خارج شدید");
    } catch {
      toast.error("خطا در خروج");
    }
  };

  if (state === "loading") {
    return (
      <div className="flex justify-center py-28">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (state === "guest" || !me) {
    return <AuthCard onAuthed={(p) => { setMe(p); setState("user"); }} />;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 lg:py-10">
      {/* profile header */}
      <div className="ring-card mb-6 flex flex-wrap items-center gap-4 p-6">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-lg shadow-teal-500/30">
          <UserRound className="h-7 w-7" />
        </span>
        <div className="flex-1">
          <h1 className="text-lg font-black">{me.fullName}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Phone className="h-3 w-3" />
            <span style={{ direction: "ltr" }}>{toFaDigits(me.phone)}</span>
            <span>• حساب کاربری شما در دکتر ۲۴۷</span>
          </p>
        </div>

        {/* زنگوله اعلان‌ها — مورد ۱۷: با هر رخداد جدید (پرونده، نسخه، داروخانه، پیک) */}
        <div className="relative">
          <button
            onClick={openBell}
            aria-label="اعلان‌های من"
            className={cn(
              "relative flex h-12 w-12 items-center justify-center rounded-2xl border transition-all duration-300",
              bellOpen
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary"
            )}
          >
            <motion.span
              animate={unread > 0 ? { rotate: [0, -14, 12, -8, 0] } : { rotate: 0 }}
              transition={{ duration: 0.7, repeat: unread > 0 ? Infinity : 0, repeatDelay: 2.4 }}
            >
              <Bell className="h-5 w-5" />
            </motion.span>
            {unread > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-md shadow-rose-500/40 ring-2 ring-background">
                {toFaDigits(unread)}
              </span>
            )}
          </button>

          <AnimatePresence>
            {bellOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97 }}
                transition={{ duration: 0.22 }}
                className="absolute left-0 top-full z-40 mt-2 w-80 max-w-[85vw] overflow-hidden rounded-2xl border bg-popover/95 shadow-2xl backdrop-blur-xl sm:w-96"
              >
                <div className="flex items-center justify-between border-b px-4 py-3">
                  <p className="flex items-center gap-1.5 text-sm font-black">
                    <Bell className="h-4 w-4 text-primary" />
                    اعلان‌های من
                  </p>
                  {notifications.length > 0 && (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                      <CheckCheck className="h-3.5 w-3.5" />
                      {toFaDigits(notifications.length)} اعلان
                    </span>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs leading-6 text-muted-foreground">
                      هنوز اعلانی ندارید؛ با هر رخداد جدید (باز شدن پرونده، ثبت نسخه،
                      تایید داروخانه، ارسال پیک و…) همین‌جا با اعلان مطلع می‌شوید.
                    </p>
                  ) : (
                    notifications.map((n) => {
                      const meta = NOTIFICATION_KIND_META[n.kind] ?? NOTIFICATION_KIND_META.info;
                      return (
                        <div
                          key={n.id}
                          className={cn(
                            "flex gap-3 border-b px-4 py-3 last:border-b-0 transition-colors",
                            !n.read && "bg-primary/[0.05]"
                          )}
                        >
                          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", meta.tint)}>
                            {n.kind.startsWith("order") ? <Package className="h-4 w-4" /> : <Stethoscope className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-1.5 text-xs font-black">
                              {n.title}
                              {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                            </p>
                            {n.body && <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{n.body}</p>}
                            <p className="mt-1 text-[10px] text-muted-foreground">{timeAgoFa(n.createdAt)}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Button
          variant="outline"
          onClick={logout}
          className="rounded-full border-rose-300 text-rose-600 hover:bg-rose-500 hover:text-white dark:border-rose-500/40 dark:text-rose-400"
        >
          <LogOut className="h-4 w-4" />
          خروج
        </Button>
      </div>

      {/* quick stats — مورد ۱۰: همه چیزهای حساب در یک نگاه */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: Archive, label: "پرونده ثبت‌شده", value: records?.length ?? 0, tint: "bg-primary/10 text-primary" },
          {
            icon: Pill,
            label: "نسخه پزشک",
            value: records?.filter((r) => r.prescription).length ?? 0,
            tint: "bg-amber-500/10 text-amber-500",
          },
          {
            icon: Truck,
            label: "سفارش دارو",
            value: medRequests.length + medicineOrders.length,
            tint: "bg-emerald-500/10 text-emerald-500",
          },
          {
            icon: Paperclip,
            label: "مدرک پیوست",
            value: records?.reduce((s, r) => s + (r.attachments?.length ?? 0), 0) ?? 0,
            tint: "bg-sky-500/10 text-sky-500",
          },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-card p-4 text-center card-hover">
            <span className={`mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl ${s.tint}`}>
              <s.icon className="h-4.5 w-4.5" />
            </span>
            <p className="text-2xl font-black">{toFaDigits(s.value)}</p>
            <p className="mt-0.5 text-xs font-semibold text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* link by code */}
      <LinkByCode onLinked={() => loadRecords()} />

      {/* records archive */}
      <h2 className="mb-3 mt-8 flex items-center gap-2 text-base font-black">
        <Archive className="h-5 w-5 text-primary" />
        آرشیو پرونده‌های من
      </h2>

      {records === null ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary/30 bg-primary/5 p-10 text-center">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 text-primary/50" />
          <p className="font-bold">هنوز پرونده‌ای در حساب شما نیست</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-7 text-muted-foreground">
            هر بار که پذیرش هوشمند را انجام دهید (با ورود به حساب)، پرونده و مدارک شما همین‌جا ذخیره می‌شود.
            پرونده‌های قبلی با شماره موبایل یکسان هم به‌صورت خودکار به حساب شما متصل می‌شوند.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((r) => {
            const open = expanded === r.id;
            return (
              <motion.div key={r.id} layout className="overflow-hidden rounded-2xl border bg-card">
                <button
                  onClick={() => setExpanded(open ? null : r.id)}
                  className="flex w-full flex-wrap items-center gap-3 p-4 text-right transition-colors hover:bg-primary/5"
                  aria-expanded={open}
                >
                  <PatientAvatar name={r.fullName} className="h-10 w-10 text-sm" />
                  <div className="min-w-40 flex-1">
                    <p className="text-sm font-bold">{r.complaint}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {timeAgoFa(r.createdAt)}
                      {r.doctorName ? ` • ${r.doctorName}` : ""}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-primary" style={{ direction: "ltr" }}>{r.code}</span>
                  <SeverityBadge severity={r.severity} />
                  <StatusBadge status={r.status} />
                  {r.prescription && (
                    <span className="flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:border-amber-500/40 dark:text-amber-400">
                      <Pill className="h-3 w-3" /> نسخه
                    </span>
                  )}
                  {(r.attachments?.length ?? 0) > 0 && (
                    <span className="flex items-center gap-1 rounded-full border border-primary/25 bg-primary/5 px-2 py-0.5 text-[10px] font-bold text-primary">
                      <Paperclip className="h-3 w-3" /> {toFaDigits(r.attachments.length)}
                    </span>
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className="space-y-4 border-t p-4 sm:p-5">
                        {/* AI opinion */}
                        {r.aiOpinion && (
                          <div className="rounded-2xl bg-primary/5 p-4">
                            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-primary">
                              <Stethoscope className="h-3.5 w-3.5" />
                              جمع‌بندی هوشمند پذیرش
                            </p>
                            <p className="text-sm leading-8 text-muted-foreground">{r.aiOpinion}</p>
                          </div>
                        )}

                        {/* summary */}
                        {r.summary && (
                          <div>
                            <p className="mb-1 text-xs font-black">خلاصه شرح‌حال</p>
                            <p className="text-sm leading-8 text-muted-foreground">{r.summary}</p>
                          </div>
                        )}

                        {/* prescription */}
                        {r.prescription ? (
                          <div className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/[0.07]">
                            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-400">
                              <Pill className="h-3.5 w-3.5" />
                              نسخه پزشک
                              {r.prescriptionBy ? ` — ${r.prescriptionBy}` : ""}
                            </p>
                            <p className="whitespace-pre-wrap text-sm leading-8 text-foreground">{r.prescription}</p>
                            {r.prescribedAt && (
                              <p className="mt-2 text-[10px] text-muted-foreground">
                                ثبت‌شده {timeAgoFa(r.prescribedAt)}
                              </p>
                            )}
                          </div>
                        ) : (
                          r.status === "done" && (
                            <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
                              نسخه‌ای برای این پرونده ثبت نشده است.
                            </p>
                          )
                        )}

                        {/* attachments */}
                        {(r.attachments?.length ?? 0) > 0 && (
                          <div>
                            <p className="mb-2 flex items-center gap-1.5 text-xs font-black">
                              <Paperclip className="h-3.5 w-3.5 text-primary" />
                              مدارک پیوست‌شده
                            </p>
                            <div className="space-y-1.5">
                              {r.attachments.map((a) => (
                                <div
                                  key={a.id}
                                  className="flex items-center gap-2.5 rounded-xl border bg-secondary/50 px-3 py-2"
                                >
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <FileText className="h-4 w-4" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-bold">{a.fileName}</p>
                                    <p className="text-[10px] text-muted-foreground">{fmtSize(a.size)}</p>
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
                          </div>
                        )}

                        {/* conversation */}
                        {r.conversation.length > 0 && (
                          <details className="group">
                            <summary className="cursor-pointer text-xs font-bold text-primary hover:underline">
                              مشاهده کامل گفتگوی پذیرش هوشمند
                            </summary>
                            <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pl-1" role="log">
                              {r.conversation.map((m, i) => (
                                <div key={i} className={m.role === "user" ? "flex justify-start" : "flex justify-end"}>
                                  <div
                                    className={
                                      m.role === "user"
                                        ? "max-w-[85%] rounded-2xl rounded-br-md border border-primary/20 bg-primary/10 px-3.5 py-2.5 text-[13px] leading-7 whitespace-pre-wrap"
                                        : "max-w-[85%] rounded-2xl rounded-bl-md border bg-secondary px-3.5 py-2.5 text-[13px] leading-7 whitespace-pre-wrap"
                                    }
                                  >
                                    {m.content}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* ============ مورد ۱۰: تماس‌های صوتی/تصویری من ============ */}
      <h2 className="mb-3 mt-8 flex items-center gap-2 text-base font-black">
        <PhoneCall className="h-5 w-5 text-sky-500" />
        تماس‌های آنلاین من
      </h2>
      {onlineSessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-sky-400/40 bg-sky-500/[0.05] p-6 text-center text-sm text-muted-foreground">
          هنوز تماس آنلاینی نداشته‌اید؛ پس از درخواست تماس تلفنی/تصویری، همین‌جا قابل پیگیری است.
        </div>
      ) : (
        <div className="space-y-2.5">
          {onlineSessions.slice(0, 8).map((s) => {
            const live = s.status === "requested" || s.status === "active";
            return (
              <div
                key={s.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4",
                  live && "border-sky-400/50 shadow-md shadow-sky-500/10"
                )}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-sm">
                  {s.mode === "audio" ? <Phone className="h-4.5 w-4.5" /> : <Video className="h-4.5 w-4.5" />}
                </span>
                <div className="min-w-36 flex-1">
                  <p className="text-sm font-bold">
                    تماس {s.mode === "audio" ? "تلفنی" : "تصویری"}
                    {s.doctorName ? ` با ${s.doctorName}` : ""}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {timeAgoFa(s.createdAt)} • <span style={{ direction: "ltr" }}>{s.code}</span>
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10px] font-black",
                    s.status === "requested" && "bg-amber-500/15 text-amber-600 dark:text-amber-300",
                    s.status === "active" && "bg-emerald-500 px-2.5 text-white",
                    s.status === "ended" && "bg-secondary text-muted-foreground",
                    s.status === "missed" && "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                  )}
                >
                  {s.status === "requested" ? "در انتظار پزشک" : s.status === "active" ? "در حال تماس" : s.status === "missed" ? "از دست رفته" : "تمام‌شده"}
                </span>
                {live && (
                  <a
                    href={`/?view=visit-room&code=${encodeURIComponent(s.code)}`}
                    className="flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-l from-sky-600 to-indigo-500 px-4 text-xs font-black text-white transition-opacity hover:opacity-95"
                  >
                    <Video className="h-4 w-4" />
                    ورود به اتاق تماس
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ============ مورد ۱۰: سفارش‌های دارو من — کلیک روی هر کدام = جزئیات فقط‌خواندنی ============ */}
      <h2 className="mb-3 mt-8 flex items-center gap-2 text-base font-black">
        <Truck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
        سفارش‌های دارو من
      </h2>
      <p className="mb-3 text-[11px] text-muted-foreground">روی هر سفارش کلیک کنید تا جزئیات کاملش را ببینید (فقط مشاهده).</p>
      {medRequests.length === 0 && medicineOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-emerald-400/40 bg-emerald-500/[0.05] p-6 text-center text-sm text-muted-foreground">
          هنوز سفارش داری ثبت نکرده‌اید؛ از بخش «سفارش دارو» بدون مراجعه به داروخانه، داروها را درب منزل تحویل بگیرید.
        </div>
      ) : (
        <div className="space-y-2.5">
          {medRequests.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => void openOrder(m.code)}
              className="w-full rounded-2xl border bg-card p-4 text-right transition-all duration-200 hover:border-primary/50 hover:bg-primary/[0.03] hover:shadow-md"
              aria-label={`مشاهده جزئیات سفارش ${m.code}`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Truck className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-36 flex-1">
                  <p className="text-sm font-bold">
                    سفارش دارو {m.hasPrescription ? (m.prescriptionType === "electronic" ? "با نسخه الکترونیک" : "با نسخه کاغذی") : "بدون نسخه"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {timeAgoFa(m.createdAt)} • <span style={{ direction: "ltr" }}>{m.code}</span>
                    {m.items.length > 0 && ` • ${toFaDigits(m.items.length)} قلم دارو`}
                  </p>
                </div>
                <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", ORDER_STATUS_CLASSES[m.status] ?? "")}>
                  {ORDER_STATUS_LABELS[m.status] ?? m.status}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
                  <Eye className="h-4 w-4" />
                </span>
              </div>
              {m.items.length > 0 && (
                <p className="mt-2 line-clamp-2 rounded-xl bg-secondary/60 px-3 py-2 text-[11px] leading-6 text-muted-foreground">
                  {m.items.map((it) => `${it.name}${it.qty > 1 ? ` ×${toFaDigits(it.qty)}` : ""}`).join("، ")}
                </p>
              )}
            </button>
          ))}
          {medicineOrders.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => void openOrder(o.code)}
              className="w-full rounded-2xl border bg-card p-4 text-right transition-all duration-200 hover:border-primary/50 hover:bg-primary/[0.03] hover:shadow-md"
              aria-label={`مشاهده جزئیات سفارش ${o.code}`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Package className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-36 flex-1">
                  <p className="text-sm font-bold">
                    سفارش داروخانه {o.recordCode ? `پرونده ${o.recordCode}` : ""}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {timeAgoFa(o.createdAt)} • <span style={{ direction: "ltr" }}>{o.code}</span>
                  </p>
                </div>
                <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-black", ORDER_STATUS_CLASSES[o.status] ?? "")}>
                  {ORDER_STATUS_LABELS[o.status] ?? o.status}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
                  <Eye className="h-4 w-4" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* مورد ۱۰: مودال جزئیات سفارش — فقط خواندنی */}
      <OrderDetailDialog
        open={orderDetailOpen}
        onClose={() => setOrderDetailOpen(false)}
        code={orderDetailCode}
        detail={orderDetail}
        loading={orderDetailLoading}
      />

      {/* ============ معرفی‌نامه‌ها و ارجاعات — سند رسمی پزشک در پرونده بیمار ============ */}
      <ReferralsSection />

      {/* ============ فاکتور دیجیتال خدمات — صدور پس از تایید بیمار ============ */}
      <InvoiceSection />

    {/* ================= سوالات متداول ================= */}
    <FaqSection view="account" />
    </div>
  );
}

/* ============================================================
   Link existing record by code
============================================================ */

function LinkByCode({ onLinked }: { onLinked: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const link = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    try {
      await postJSON("/api/patient/link", { code });
      toast.success("پرونده به حساب شما متصل شد");
      setCode("");
      onLinked();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در اتصال پرونده");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-bold">
        <FolderPlus className="h-4 w-4 text-primary" />
        پرونده قدیمی دارید؟ کد ویزیت را وارد کنید
      </p>
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && void link()}
          placeholder="مثلاً DR247-8K2M4P"
          className="h-11 flex-1 rounded-xl"
          style={{ direction: "ltr" }}
        />
        <Button onClick={link} disabled={busy || !code.trim()} className="btn-med h-11 rounded-xl px-6">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderPlus className="h-4 w-4" />}
          اتصال به حساب
        </Button>
      </div>
    </div>
  );
}

/* ============================================================
   Auth card (login / register)
============================================================ */

function AuthCard({ onAuthed }: { onAuthed: (p: PatientMe) => void }) {
  /* login */
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [logging, setLogging] = useState(false);

  /* register */
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPass, setRegPass] = useState("");
  const [registering, setRegistering] = useState(false);

  const login = async () => {
    if (!loginPhone.trim() || !loginPass) return;
    setLogging(true);
    try {
      const res = await postJSON<{ patient: PatientMe }>("/api/patient/login", {
        phone: loginPhone,
        password: loginPass,
      });
      toast.success(`خوش آمدید، ${res.patient.fullName}!`);
      window.dispatchEvent(new CustomEvent("dr247:patient-auth"));
      onAuthed(res.patient);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ورود");
    } finally {
      setLogging(false);
    }
  };

  const register = async () => {
    if (!regName.trim() || !regPhone.trim() || regPass.length < 6) return;
    setRegistering(true);
    try {
      const res = await postJSON<{ patient: PatientMe }>("/api/patient/register", {
        fullName: regName,
        phone: regPhone,
        password: regPass,
      });
      toast.success("حساب شما ساخته شد؛ به دکتر ۲۴۷ خوش آمدید");
      window.dispatchEvent(new CustomEvent("dr247:patient-auth"));
      onAuthed(res.patient);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ثبت‌نام");
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="ring-card p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-xl shadow-teal-500/30">
            <ShieldCheck className="h-8 w-8" />
          </span>
          <h1 className="text-xl font-black">حساب کاربری من</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-muted-foreground">
            با ورود به حساب، همه پرونده‌ها، نسخه‌ها و مدارک پزشکی شما این‌جا ذخیره می‌شود و هر زمان
            می‌توانید به آن‌ها دسترسی داشته باشید.
          </p>
        </div>

        <Tabs defaultValue="login" dir="rtl">
          <TabsList className="mb-5 grid w-full grid-cols-2 rounded-2xl">
            <TabsTrigger value="login" className="gap-1.5 rounded-xl">
              <LogIn className="h-4 w-4" />
              ورود
            </TabsTrigger>
            <TabsTrigger value="register" className="gap-1.5 rounded-xl">
              <UserPlus className="h-4 w-4" />
              ساخت حساب
            </TabsTrigger>
          </TabsList>

          <TabsContent value="login" className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="acc-phone">شماره موبایل</Label>
              <Input
                id="acc-phone"
                inputMode="tel"
                value={loginPhone}
                onChange={(e) => setLoginPhone(sanitizePhoneInput(e.target.value))}
                onKeyDown={(e) => e.key === "Enter" && void login()}
                placeholder="09xxxxxxxxx"
                className="h-11 rounded-xl"
                style={{ direction: "ltr" }}
                maxLength={11}
              />
              {loginPhone.length > 0 && !/^09\d{9}$/.test(loginPhone) && (
                <p className="text-[10px] font-bold text-rose-500">شماره موبایل باید دقیقاً ۱۱ رقم و با ۰۹ شروع شود</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acc-pass">رمز عبور</Label>
              <Input
                id="acc-pass"
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void login()}
                placeholder="••••••"
                className="h-11 rounded-xl"
                style={{ direction: "ltr" }}
              />
            </div>
            <Button onClick={login} disabled={logging || !loginPhone.trim() || !loginPass} className="btn-med h-12 w-full rounded-xl text-base">
              {logging ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
              ورود به حساب کاربری
            </Button>
          </TabsContent>

          <TabsContent value="register" className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reg-acc-name">نام و نام خانوادگی *</Label>
              <Input
                id="reg-acc-name"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="مثلاً: زهرا محمدی"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reg-acc-phone">شماره موبایل *</Label>
              <Input
                id="reg-acc-phone"
                inputMode="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(sanitizePhoneInput(e.target.value))}
                placeholder="09xxxxxxxxx"
                className="h-11 rounded-xl"
                style={{ direction: "ltr" }}
                maxLength={11}
              />
              {regPhone.length > 0 && !/^09\d{9}$/.test(regPhone) && (
                <p className="text-[10px] font-bold text-rose-500">شماره موبایل باید دقیقاً ۱۱ رقم و با ۰۹ شروع شود</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reg-acc-pass">رمز عبور (حداقل ۶ کاراکتر) *</Label>
              <Input
                id="reg-acc-pass"
                type="password"
                value={regPass}
                onChange={(e) => setRegPass(e.target.value)}
                placeholder="••••••"
                className="h-11 rounded-xl"
                style={{ direction: "ltr" }}
              />
            </div>
            <Button
              onClick={register}
              disabled={registering || !regName.trim() || !/^09\d{9}$/.test(regPhone) || regPass.length < 6}
              className="btn-accent h-12 w-full rounded-xl text-base"
            >
              {registering ? <Loader2 className="h-5 w-5 animate-spin" /> : <UserPlus className="h-5 w-5" />}
              ساخت حساب کاربری
            </Button>
            <p className="text-center text-xs leading-6 text-muted-foreground">
              اگر قبلاً با این شماره پذیرش انجام داده‌اید، پرونده‌های شما به‌صورت خودکار به حساب جدید وصل می‌شود.
            </p>
          </TabsContent>
        </Tabs>
      </motion.div>

    </div>
  );
}
