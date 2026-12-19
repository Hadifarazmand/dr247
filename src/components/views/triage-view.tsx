"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CornerDownLeft,
  ExternalLink,
  FileSignature,
  FileText,
  FileUp,
  IdCard,
  Info,
  Loader2,
  Paperclip,
  Printer,
  ScanLine,
  Send,
  ShieldCheck,
  Sparkles,
  SquareArrowLeft,
  Stethoscope,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CodeBox, DoctorPhotoAvatar, FadeIn, SeverityBadge } from "@/components/shared";
import { FaqSection } from "@/components/faq-section";
import { PaymentGateStep } from "@/components/payment-gate-step";
import { PaymentStatusWatcher } from "@/components/payment-status-watcher";
import { useAppNav } from "@/components/app-nav";
import { resolveSuggestions } from "@/lib/question-matcher";
import { postJSON, postForm, publicFetch } from "@/lib/api-client";
import { playChime, playDone, unlockAudio } from "@/lib/sounds";
import { sanitizePhoneInput } from "@/lib/phone";
import { CONSENT_ACCEPT_LABEL, CONSENT_VERSION } from "@/lib/consent";
import { cn, copyText } from "@/lib/utils";
import { toFaDigits as toFa, toLatinDigits } from "@/lib/types";
import type { ChatEntry } from "@/lib/types";

interface FinalRecord {
  id: string;
  code: string;
  fullName: string;
  summary: string | null;
  keyFindings: string[];
  redFlags: string[];
  severity: string;
  aiOpinion: string | null;
  specialtySuggested: string | null;
  doctorName: string | null;
  source: string;
}

type Step = "intro" | "chat" | "result";

/* ---------- guided intake steps (chat-style) ---------- */
const INSURANCE_OPTIONS = [
  "تامین اجتماعی",
  "خدمات درمانی (کارمندان)",
  "نیروهای مسلح",
  "فاقد بیمه",
] as const;

type IntroStep = "payment" | "consent" | "doctor" | "insurance" | "nationalId" | "name" | "age" | "gender" | "phone" | "complaint";

/* گیت پرداخت حق ویزیت: گام نخست ویزیت — تا ثبت فیش و شماره رسید، ادامه پذیرش ممکن نیست */
const INTRO_ORDER: IntroStep[] = ["payment", "consent", "doctor", "insurance", "nationalId", "name", "age", "gender", "phone", "complaint"];

/* مورد ۱۳: گام اول پذیرش هوشمند — انتخاب پزشک (الزامی) */
interface DoctorOption {
  id: string;
  slug: string;
  name: string;
  specialty: string;
  bio: string;
  isOnShift: boolean;
  clinicName: string;
  clinicCode: string;
  /* مورد ۱۸: پزشک فقط-آنلاین — همیشه در دسترس */
  isOnlineOnly?: boolean;
  /* عکس پروفایل پزشک — اگر ادمین ثبت کرده باشد در همین کارت نمایش داده می‌شود */
  hasPhoto?: boolean;
}

const INTRO_QUESTIONS: Record<IntroStep, string> = {
  payment: "قبل از شروع ویزیت، هزینه ویزیت را کارت‌به‌کارت کنید و عکس رسید + شماره واریز را بفرستید؛ پس از تایید مدیریت، ویزیت‌تان شروع می‌شود. 💳",
  consent: "قبل از شروع ویزیت، باید رضایت‌نامه آگاهانه را بخوانی و بپذیری؛ این کار برای حفظ حقوق تو است. ✅",
  doctor: "اول، پزشک خودت را انتخاب کن؛ پرونده‌ات مستقیم روی میز همین پزشک می‌رود. 👨‍⚕️",
  insurance: "سلام! 👋 من دستیار پذیرش هوشمند دکتر ۲۴۷ هستم. قبل از هر چیز، بیمه‌تان چیست؟",
  nationalId: "خوبه. حالا لطفاً کد ملی ۱۰ رقمی خودت را وارد کن.",
  name: "ممنون. نام و نام خانوادگی شما چیست؟",
  age: "خوش‌آمدی. چند سالت است؟",
  gender: "جنسیت شما چیست؟",
  phone: "شماره تماس‌ات را بده تا در صورت نیاز باهات تماس بگیریم؛ بدون شماره نمی‌توانیم پرونده را تکمیل کنیم.",
  complaint: "حالا بگو چه مشکل یا علامتی داری؟ هرچه دقیق‌تر بنویسی، شرح‌حال بهتری برای پزشک آماده می‌شود.",
};

/* ---------- file attachment limits ---------- */
const MAX_FILE_MB = 8;
const MAX_FILES = 8;
const FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.txt";
const ACCEPTED_MIME = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

function fmtSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/* ---------- پاسخ‌های پیشنهادی ----------
   طبقه‌بند مرکزی سؤال (مشترک با سرور) تضمین می‌کند پیشنهادها دقیقاً
   جوابِ همان سؤال آخر باشند: سؤال شدت → فقط نوار لغزنده، پایان شرح‌حال →
   هیچ پیشنهادی، و هر سؤال دیگری فقط با گزینه‌های هم‌موضوع خودش. */

/* نوار لغزنده زیبای ۱ تا ۱۰ برای سنجش شدت — با رنگ گرادیان و عدد فارسی */
function SeveritySlider({ onSend, disabled }: { onSend: (value: number) => void; disabled: boolean }) {
  const [val, setVal] = useState(5);
  const color =
    val <= 3
      ? "from-emerald-500 to-teal-400"
      : val <= 6
        ? "from-amber-500 to-orange-400"
        : "from-rose-500 to-red-400";
  const label = val <= 3 ? "خفیف" : val <= 6 ? "متوسط" : val <= 8 ? "شدید" : "بسیار شدید";
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border-2 border-primary/30 bg-primary/[0.04] p-4"
    >
      <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-primary">
        <Sparkles className="h-4 w-4" />
        با این نوار، شدت را خودت بسنج و بفرست:
      </p>
      <div className="relative">
        <input
          type="range"
          min={1}
          max={10}
          step={1}
          value={val}
          onChange={(e) => setVal(Number(e.target.value))}
          className="severity-range w-full cursor-pointer"
          style={{ direction: "ltr" }}
          aria-label="شدت از ۱ تا ۱۰"
          disabled={disabled}
        />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-l from-emerald-400 via-amber-400 to-rose-500 opacity-40" />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-baseline gap-1.5">
          <motion.span
            key={val}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className={cn("text-2xl font-black bg-gradient-to-br bg-clip-text text-transparent", color)}
          >
            {toFa(val)}
          </motion.span>
          <span className="text-xs font-bold text-muted-foreground">از ۱۰ — {label}</span>
        </div>
        <Button
          size="sm"
          onClick={() => onSend(val)}
          disabled={disabled}
          className="btn-med h-9 rounded-full px-5"
        >
          ارسال {toFa(val)} از ۱۰
        </Button>
      </div>
    </motion.div>
  );
}

export function TriageView({
  doctorSlug,
  clinicCode,
  /* مورد ۵: مسیر ورود بیمار — "online" از منوی ویزیت آنلاین، "inperson" از لیست پزشکان/صفحه اصلی */
  visitKind: visitKindProp,
}: {
  doctorSlug?: string;
  clinicCode?: string;
  visitKind?: "inperson" | "online";
}) {
  const nav = useAppNav();
  const [step, setStep] = useState<Step>("intro");
  const [contextName, setContextName] = useState<string | null>(null);

  /* مورد ۶ کاربر: ورود مستقیم به پذیرش هوشمند بدون انتخاب پزشک —
     بعد از چند ثانیه خودکار به صفحهٔ «ویزیت آنلاین» منتقل می‌شود */
  useEffect(() => {
    if (!doctorSlug && !clinicCode) {
      const t = setTimeout(() => nav.navigate("online-visit"), 3500);
      return () => clearTimeout(t);
    }
  }, [doctorSlug, clinicCode, nav]);

  /* مورد ۱۰: با هر تغییر گام پذیرش، صفحه از ابتدا نمایش داده شود —
     کاربر مجبور نیست خودش اسکرول کند رو به بالا */
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    } catch {
      window.scrollTo(0, 0);
    }
  }, [step]);

  /* رضایت‌نامه آگاهانه — بعد از گیت پرداخت */
  const [consentAccepted, setConsentAccepted] = useState(false);

  /* گیت پرداخت حق ویزیت — توکن رسید ثبت‌شده در گام نخست */
  const [payReceiptId, setPayReceiptId] = useState<string | null>(null);

  /* مورد ۱۳: گام اول — انتخاب پزشک از لیست (وقتی از لینک اختصاصی پزشک نیامده) */
  const [doctorOptions, setDoctorOptions] = useState<DoctorOption[] | null>(doctorSlug ? [] : null);
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorOption | null>(null);
  /* مورد ۱۴: فیلتر تخصص در گام انتخاب پزشک — بیمار سریع‌تر پزشک مورد نظرش را پیدا می‌کند */
  const [doctorSpecialty, setDoctorSpecialty] = useState("");

  /* guided intake — گام نخست گیت پرداخت حق ویزیت است، سپس رضایت‌نامه آگاهانه */
  const [introStep, setIntroStep] = useState<IntroStep>("payment");
  const [insurance, setInsurance] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [phone, setPhone] = useState("");
  const [complaint, setComplaint] = useState("");
  const [starting, setStarting] = useState(false);

  /* attachments (آزمایش و مدارک پزشکی) */
  const [files, setFiles] = useState<File[]>([]);
  const [fileErr, setFileErr] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadedCount, setUploadedCount] = useState(0);

  /* chat */
  const [code, setCode] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  /* پیشنهادهای سرور (RAG + مدل) برای آخرین سؤال — با طبقه‌بند مرکزی اعتبارسنجی می‌شوند */
  const [serverSuggestions, setServerSuggestions] = useState<string[]>([]);
  /* وضعیت سرویس هوش مصنوعی — local یعنی موتور راهنمای محلی فعال است */
  const [aiMode, setAiMode] = useState<"ai" | "local">("ai");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const userMsgCount = messages.filter((m) => m.role === "user").length;

  /* گزینه‌های پیشنهادی آخرین سؤال دستیار — با طبقه‌بند مرکزی:
     سؤال شدت → فقط نوار لغزنده، پایان شرح‌حال → بدون پیشنهاد،
     بقیه سؤال‌ها فقط گزینه‌های هم‌موضوع خودشان (هرگز بله/خیر بی‌ربط) */
  const lastAi = useMemo(() => [...messages].reverse().find((m) => m.role === "assistant"), [messages]);
  const questionInfo = useMemo(
    () => resolveSuggestions(lastAi?.content ?? "", serverSuggestions),
    [lastAi, serverSuggestions]
  );
  const suggestions = questionInfo.suggestions;
  const isSeverityChat = questionInfo.kind === "severity";
  const intakeFinished = questionInfo.finished;

  /* result */
  const [record, setRecord] = useState<FinalRecord | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (doctorSlug) {
      publicFetch<{ doctors: { slug: string; name: string }[] }>("/api/doctors")
        .then((d) => {
          const doc = d.doctors.find((x) => x.slug === doctorSlug);
          setContextName(doc ? doc.name : null);
        })
        .catch(() => {});
    } else if (clinicCode) {
      setContextName(`درمانگاه ${clinicCode}`);
    }
    return () => {
      /* پشته صوتی حذف شد؛ هیچ پاکسازی لازم نیست */
    };
  }, [doctorSlug, clinicCode]);

  /* مورد ۱۳ + مورد ۹: بارگذاری لیست پزشکان — و هر بار که به گام انتخاب پزشک می‌رسیم
     دوباره از سرور می‌خوانیم تا اگر ادمین تازه پزشک ثبت کرده، همان لحظه دیده شود */
  const loadDoctors = useCallback(() => {
    if (doctorSlug) return; /* پزشک از لینک اختصاصی مشخص است */
    publicFetch<{ doctors: DoctorOption[] }>("/api/doctors")
      .then((r) => {
        /* اگر از لینک درمانگاه آمده، فقط پزشکان همان درمانگاه */
        const list = clinicCode ? r.doctors.filter((d) => d.clinicCode === clinicCode) : r.doctors;
        setDoctorOptions(list);
      })
      .catch(() => setDoctorOptions([]));
  }, [doctorSlug, clinicCode]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  /* مورد ۹: هنگام ورود به گام انتخاب پزشک، لیست تازه می‌شود */
  useEffect(() => {
    if (introStep === "doctor") loadDoctors();
     
  }, [introStep]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  /* ---------- attachments: pick / remove / upload ---------- */
  const addFiles = (incoming: FileList | File[]) => {
    setFileErr("");
    const list = Array.from(incoming);
    const next: File[] = [];
    for (const f of list) {
      if (files.length + next.length >= MAX_FILES) {
        setFileErr(`حداکثر ${toFa(MAX_FILES)} فایل می‌توانید پیوست کنید`);
        break;
      }
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        setFileErr(`حجم «${f.name}» بیشتر از ${toFa(MAX_FILE_MB)} مگابایت است`);
        continue;
      }
      if (f.type && !ACCEPTED_MIME.includes(f.type)) {
        setFileErr(`فرمت «${f.name}» پشتیبانی نمی‌شود؛ فقط PDF، عکس یا Word`);
        continue;
      }
      next.push(f);
    }
    if (next.length) setFiles((prev) => [...prev, ...next]);
  };

  const removeFile = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx));

  const uploadFiles = async (visitCode: string, list: File[]) => {
    if (list.length === 0) return;
    setUploadingFiles(true);
    try {
      const form = new FormData();
      form.set("code", visitCode);
      for (const f of list) form.append("files", f);
      const res = await postForm<{ uploaded: number }>("/api/triage/upload", form);
      setUploadedCount(res.uploaded);
      setFiles([]);
      setFileErr("");
    } catch (err) {
      setFileErr(err instanceof Error ? err.message : "خطا در بارگذاری مدارک");
    } finally {
      setUploadingFiles(false);
    }
  };

  /* ---------- guided intake validations ---------- */
  const nidLatin = toLatinDigits(nationalId);
  const nidValid = /^\d{10}$/.test(nidLatin);
  const canNext: Record<IntroStep, boolean> = {
    /* گیت پرداخت حق ویزیت — بدون ثبت فیش و شماره رسید ادامه نمی‌دهد (الزام سرور هم دارد) */
    payment: Boolean(payReceiptId),
    /* رضایت‌نامه آگاهانه — بدون تیک ادامه نمی‌دهد */
    consent: consentAccepted,
    /* مورد ۱۳: انتخاب پزشک الزامی است — بدون انتخاب ادامه نمی‌دهد.
       اگر از لینک اختصاصی پزشک آمده باشد، پزشک از قبل مشخص است. */
    doctor: doctorSlug ? true : Boolean(selectedDoctor),
    insurance: insurance.length > 0,
    nationalId: nidValid,
    name: fullName.trim().length >= 3,
    age: /^\d{1,3}$/.test(age) && Number(age) >= 0 && Number(age) <= 120,
    gender: gender === "مرد" || gender === "زن",
    /* مورد ۱: شماره تماس برای همه ویزیت‌ها (آنلاین و حضوری) الزامی است — دکمه رد کردن حذف شد */
    phone: /^09\d{9}$/.test(phone),
    complaint: complaint.trim().length >= 3,
  };

  /* مورد ۲۱: اگر بیمار از لیست/لینک پزشک آمده و پزشکش مشخص است،
     گام انتخاب پزشک کلاً از مسیر پذیرش حذف می‌شود — دیگر دوباره پرسیده نمی‌شود */
  const effectiveIntroOrder = useMemo(
    () => (doctorSlug ? INTRO_ORDER.filter((s) => s !== "doctor") : INTRO_ORDER),
    [doctorSlug]
  );
  const nextStep = () => {
    const idx = effectiveIntroOrder.indexOf(introStep);
    if (idx < effectiveIntroOrder.length - 1) setIntroStep(effectiveIntroOrder[idx + 1]);
  };
  const prevStep = () => {
    const idx = effectiveIntroOrder.indexOf(introStep);
    if (idx > 0) setIntroStep(effectiveIntroOrder[idx - 1]);
  };
  const stepIndex = effectiveIntroOrder.indexOf(introStep);

  /* ---------- start triage ---------- */
  const startTriage = async () => {
    if (!canNext.complaint || starting) return;
    if (!consentAccepted) return; /* بدون رضایت آگاهانه، شروع ممنوع */
    if (!payReceiptId) return; /* بدون فیش واریز ثبت‌شده، شروع ممنوع (گیت پرداخت) */
    unlockAudio(); // آماده‌سازی صدا روی همان کلیک کاربر
    setStarting(true);
    try {
      const res = await postJSON<{ code: string; messages: ChatEntry[]; mode?: "ai" | "local"; suggestions?: string[] }>("/api/triage/start", {
        fullName,
        age: Number(age),
        gender,
        phone,
        insurance,
        nationalId: nidLatin,
        complaint,
        /* رضایت‌نامه آگاهانه — سرور بدون این فیلد پرونده نمی‌سازد */
        consentAccepted: true,
        consentVersion: CONSENT_VERSION,
        /* گیت پرداخت — توکن رسید ثبت‌شده در گام نخست؛ سرور بدون رسید پرونده نمی‌سازد */
        paymentReceiptId: payReceiptId,
        /* مورد ۱۳: پزشک انتخابی گام اول یا پزشک لینک اختصاصی */
        doctorSlug: doctorSlug || selectedDoctor?.slug || undefined,
        clinicCode: clinicCode || undefined,
        /* مورد ۵: تفکیک پیش ویزیت حضوری از ویزیت آنلاین غیرحضوری.
           اگر بیمار در گام انتخاب، یک پزشکِ فقط-آنلاین را بردارد، ویزیتش حتماً غیرحضوری است. */
        visitKind: visitKindProp === "online" || selectedDoctor?.isOnlineOnly ? "online" : "inperson",
      });
      setCode(res.code);
      setMessages(res.messages);
      setAiMode(res.mode === "local" ? "local" : "ai");
      setServerSuggestions(Array.isArray(res.suggestions) ? res.suggestions : []);
      setStep("chat");
      playChime(); // چلیک کوچک شروع گفت‌وگو
      /* upload attached lab files in the background */
      if (files.length > 0) void uploadFiles(res.code, files);
    } catch (err) {
      import("sonner").then(({ toast }) => toast.error(err instanceof Error ? err.message : "خطا در شروع پذیرش"));
    } finally {
      setStarting(false);
    }
  };

  /* ---------- send message ---------- */
  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setInput("");
    const userMsg: ChatEntry = { role: "user", content, ts: Date.now() };
    setMessages((m) => [...m, userMsg]);
    setSending(true);
    try {
      const res = await postJSON<{ reply: string; mode?: "ai" | "local"; suggestions?: string[] }>("/api/triage/message", { code, content });
      const aiMsg: ChatEntry = { role: "assistant", content: res.reply, ts: Date.now() };
      setMessages((m) => [...m, aiMsg]);
      if (res.mode === "local") setAiMode("local");
      setServerSuggestions(Array.isArray(res.suggestions) ? res.suggestions : []);
    } catch (err) {
      import("sonner").then(({ toast }) =>
        toast.error(err instanceof Error ? err.message : "خطا در ارسال پیام")
      );
      setMessages((m) => m.filter((x) => x !== userMsg));
      setInput(content);
    } finally {
      setSending(false);
    }
  };

  /* ---------- finalize: issue code ---------- */
  const finalize = async () => {
    if (finalizing) return;
    setFinalizing(true);
    try {
      const res = await postJSON<{ record: FinalRecord }>("/api/triage/finalize", { code });
      setRecord(res.record);
      setStep("result");
      playDone(); // تأیید کوچک: کد ویزیت صادر شد
    } catch (err) {
      import("sonner").then(({ toast }) =>
        toast.error(err instanceof Error ? err.message : "خطا در صدور کد ویزیت")
      );
    } finally {
      setFinalizing(false);
    }
  };

  const copyCode = async () => {
    if (!record) return;
    try {
      /* کپی امن — روی HTTP و WebViewهای قدیمی هم کار می‌کند */
      await copyText(record.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const trackUrl = record
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/?view=track&code=${record.code}`
    : "";

  /* ============================================================
     مورد ۶ کاربر — قاعدهٔ طلایی پذیرش:
     پذیرش سایت فقط با «انتخاب پزشک» شروع می‌شود (ویزیت آنلاین یا
     لینک درمانگاه). ورود مستقیم به پذیرش هوشمند بدون پزشک هرگز
     به گیت پرداخت و نمایش نرخ نمی‌رسد؛ بیمار با یک پیام ساده به
     صفحهٔ «ویزیت آنلاین» هدایت می‌شود تا اول پزشک را انتخاب کند.
     ============================================================ */
  if (!doctorSlug && !clinicCode) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:py-20">
        <FadeIn>
          <div className="ring-card relative overflow-hidden rounded-[2rem] border border-primary/25 bg-card p-8 text-center shadow-xl shadow-teal-500/10">
            <span className="blob absolute -top-14 -left-10 h-40 w-40 bg-teal-400/20" aria-hidden />
            <motion.span
              className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-400 text-white shadow-xl shadow-teal-500/30"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <Video className="h-8 w-8" />
            </motion.span>
            <h1 className="relative mt-5 text-lg font-black sm:text-xl">
              برای شروع پذیرش، اول پزشک را انتخاب کن
            </h1>
            <p className="relative mt-3 text-sm leading-8 text-muted-foreground">
              پذیرش دکتر ۲۴۷ با انتخاب پزشک آغاز می‌شود؛ در بخش «ویزیت آنلاین» تخصص و پزشک مورد نظرت را
              انتخاب کن، بعد شرح‌حال هوشمند و ویزیت با همان پزشک ادامه پیدا می‌کند.
            </p>
            <Button onClick={() => nav.navigate("online-visit")} className="btn-med mt-6 w-full rounded-full px-8">
              <Video className="h-4 w-4" />
              رفتن به ویزیت آنلاین و انتخاب پزشک
            </Button>
            <p className="relative mt-3 text-[11px] font-semibold text-muted-foreground">
              در چند ثانیهٔ بعد خودکار هم منتقل می‌شوی…
            </p>
          </div>
        </FadeIn>
        <FaqSection view="online-visit" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 lg:py-12">
      {/* context banner */}
      {contextName && step === "intro" && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-4"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
            {doctorSlug ? <Stethoscope className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
          </span>
          <div className="text-sm leading-6">
            <p className="font-bold text-foreground">
              پذیرش هوشمند برای: {contextName}
            </p>
            <p className="text-muted-foreground">
              {doctorSlug
                ? visitKindProp === "online"
                  ? "این پذیرش از بخش ویزیت آنلاین است — ویزیت شما کاملاً غیرحضوری انجام می‌شود."
                  : "پیش‌ویزیت حضوری — بعد از تکمیل پذیرش، برای ویزیت حضوری به درمانگاه می‌روید."
                : "پرونده شما در صف درمانگاه ثبت می‌شود و فقط پزشکِ حاضر در شیفت آن را می‌بیند."}
            </p>
          </div>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {/* ============ STEP 1: GUIDED INTAKE (chat-style) ============ */}
        {step === "intro" && (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4 }}
          >
            <div className="mb-8 text-center">
              <span className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-xl shadow-teal-500/30">
                <Sparkles className="h-8 w-8" />
              </span>
              <h1 className="mt-3 text-2xl sm:text-3xl font-black">پذیرش هوشمند دکتر ۲۴۷</h1>
              <p className="mx-auto mt-3 max-w-lg text-sm sm:text-base leading-7 text-muted-foreground">
                چند مرحله کوتاه اطلاعات را تکمیل کن؛ بعد هوش مصنوعی درباره مشکل‌ات ازت سؤال می‌پرسد
                و در پایان کد یکتای ویزیت صادر می‌شود.
              </p>
            </div>

            {/* progress dots */}
            <div className="mb-5 flex items-center justify-center gap-1.5" aria-label={`مرحله ${toFa(stepIndex + 1)} از ${toFa(effectiveIntroOrder.length)}`}>
              {effectiveIntroOrder.map((s, i) => (
                <span
                  key={s}
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-300",
                    i < stepIndex ? "w-7 bg-emerald-500" : i === stepIndex ? "w-10 bg-primary" : "w-5 bg-primary/20"
                  )}
                />
              ))}
            </div>

            <div className="ring-card overflow-hidden">
              <div className="grid sm:grid-cols-[1fr_200px]">
                <div className="p-6 sm:p-8">
                  {/* assistant question bubble */}
                  <div className="mb-6 flex gap-2.5">
                    <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white">
                      <Sparkles className="h-4.5 w-4.5" />
                    </span>
                    <div className="rounded-2xl rounded-bl-md border bg-secondary px-4 py-3 text-sm leading-7 text-secondary-foreground">
                      {INTRO_QUESTIONS[introStep]}
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={introStep}
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -18 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-4"
                    >
                      {/* ---- payment (گیت پرداخت حق ویزیت — گام نخست ویزیت، قبل از پذیرش قوانین) ---- */}
                      {introStep === "payment" && (
                        <PaymentGateStep
                          receiptId={payReceiptId}
                          onDone={(id) => setPayReceiptId(id)}
                          onReset={() => setPayReceiptId(null)}
                          /* تغییر ۶: مبلغ ویزیت + کد تخفیف بر اساس پزشک و نوع ویزیت */
                          doctorSlug={doctorSlug || selectedDoctor?.slug || undefined}
                          visitKind={visitKindProp === "online" || selectedDoctor?.isOnlineOnly ? "online" : "inperson"}
                        />
                      )}

                      {/* ---- consent (رضایت‌نامه آگاهانه — بعد از گیت پرداخت) ----
                          مورد ۴: ساده‌سازی — فقط متن پذیرش با باکس کوتاه؛
                          گزینه‌های اضافه زیر تیک و باکس بزرگ توضیحات حذف شدند */}
                      {introStep === "consent" && (
                        <div className="space-y-2.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={consentAccepted}
                            onClick={() => setConsentAccepted((v) => !v)}
                            className={cn(
                              "seg-btn flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-right transition-all",
                              consentAccepted
                                ? "border-emerald-500 bg-emerald-500/10 shadow-md"
                                : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-all",
                                consentAccepted ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-400 bg-card"
                              )}
                              aria-hidden
                            >
                              {consentAccepted && <Check className="h-4 w-4" />}
                            </span>
                            <span className="text-[13px] font-bold leading-6 text-foreground">
                              «{CONSENT_ACCEPT_LABEL}»
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => nav.navigate("consent")}
                            className="flex w-full items-center justify-between rounded-xl bg-primary/10 px-3.5 py-2 text-right text-[11.5px] font-black text-primary transition-colors hover:bg-primary/20"
                          >
                            <span>مطالعه کامل رضایت‌نامه و شرایط ویزیت (آنلاین و حضوری)</span>
                            <ExternalLink className="h-4 w-4 shrink-0" />
                          </button>
                        </div>
                      )}

                      {/* ---- doctor (مورد ۱۳: گام اول — انتخاب پزشک) ---- */}
                      {introStep === "doctor" && (
                        <div>
                          {doctorOptions === null ? (
                            <div className="flex justify-center py-8">
                              <Loader2 className="h-7 w-7 animate-spin text-primary" />
                            </div>
                          ) : doctorOptions.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center">
                              <Stethoscope className="mx-auto mb-2.5 h-8 w-8 text-primary/50" />
                              <p className="text-sm font-black">در این لحظه پزشکی برای انتخاب نیست</p>
                              <p className="mx-auto mt-1.5 max-w-sm text-xs leading-6 text-muted-foreground">
                                پزشکان توسط مدیر سامانه در پنل مدیریت ثبت می‌شوند و فقط پزشکِ در شیفت این‌جا دیده می‌شود؛ اگر تازه پزشکی ثبت شده یا شیفتش شروع شده، با دکمه زیر لیست را تازه کن.
                              </p>
                              {/* مورد ۹: دکمه بررسی دوباره — اگر ادمین همین حالا پزشک ثبت کرده، با یک کلیک لیست تازه می‌شود */}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={loadDoctors}
                                className="mt-3 rounded-full"
                              >
                                <ScanLine className="h-4 w-4" />
                                بررسی دوباره لیست پزشکان
                              </Button>
                            </div>
                          ) : (
                            <>
                              {/* مورد ۱۴: فیلتر تخصص — چیپ‌ها فقط وقتی حداقل دو تخصص مختلف وجود دارد */}
                              {(() => {
                                const specs: string[] = [];
                                for (const d of doctorOptions) {
                                  const s = (d.specialty ?? "").trim();
                                  if (s && !specs.includes(s)) specs.push(s);
                                }
                                if (specs.length < 2) return null;
                                return (
                                  <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10.5px] font-black text-muted-foreground">فیلتر تخصص:</span>
                                    <button
                                      type="button"
                                      onClick={() => setDoctorSpecialty("")}
                                      className={cn(
                                        "rounded-full border px-3 py-1 text-[10.5px] font-bold transition-all",
                                        doctorSpecialty === ""
                                          ? "border-primary bg-primary text-white shadow-sm"
                                          : "border-border bg-card hover:border-primary/50 hover:text-primary"
                                      )}
                                    >
                                      همه
                                    </button>
                                    {specs.map((s) => (
                                      <button
                                        key={s}
                                        type="button"
                                        onClick={() => setDoctorSpecialty(s)}
                                        className={cn(
                                          "rounded-full border px-3 py-1 text-[10.5px] font-bold transition-all",
                                          doctorSpecialty === s
                                            ? "border-primary bg-primary text-white shadow-sm"
                                            : "border-border bg-card hover:border-primary/50 hover:text-primary"
                                        )}
                                      >
                                        {s}
                                      </button>
                                    ))}
                                  </div>
                                );
                              })()}

                              {/* رفع باگ: لیست پزشکان قبلاً داخل همان بلوک فیلتر تخصص بود و وقتی
                                  همه پزشکان یک تخصص داشتند (یا فقط یک پزشک بود) کل لیست مخفی
                                  می‌شد و بیمار هیچ پزشکی نمی‌دید. حالا لیست همیشه مستقل از فیلتر
                                  رندر می‌شود؛ فیلتر فقط روی همین لیست اعمال می‌گردد. */}
                              {(() => {
                                const shown = doctorSpecialty
                                  ? doctorOptions.filter((d) => d.specialty === doctorSpecialty)
                                  : doctorOptions;
                                if (shown.length === 0) {
                                  return (
                                    <p className="rounded-xl bg-amber-500/10 px-3 py-2.5 text-center text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                      در تخصص «{doctorSpecialty}» فعلاً پزشکی نیست؛ فیلتر را بردارید.
                                    </p>
                                  );
                                }
                                return (
                                  <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2 sm:pr-1">
                                    {shown.map((d) => {
                                        const active = selectedDoctor?.id === d.id;
                                        return (
                                          <button
                                            key={d.id}
                                            type="button"
                                            onClick={() => setSelectedDoctor(active ? null : d)}
                                            aria-pressed={active}
                                            className={cn(
                                              "seg-btn flex items-start gap-3 rounded-2xl border-2 p-3.5 text-right transition-all",
                                              active
                                                ? "border-primary bg-primary/10 shadow-md"
                                                : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                                            )}
                                          >
                                            <span className={cn(
                                              "relative shrink-0 rounded-full",
                                              active ? "bg-gradient-to-br from-teal-400 to-emerald-500 p-[2.5px] shadow-md" : "bg-border p-[2px]"
                                            )}>
                                              {/* عکس پزشک — اگر ادمین ثبت کرده باشد، همین‌جا دیده می‌شود */}
                                              <DoctorPhotoAvatar doctorId={d.id} name={d.name} hasPhoto={d.hasPhoto} size={48} ring={false} />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                              <span className="flex flex-wrap items-center gap-1.5">
                                                <span className="text-sm font-black">{d.name}</span>
                                                {d.isOnlineOnly && (
                                                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-black text-sky-600 dark:border-sky-500/40 dark:text-sky-300">
                                                    <span className="relative flex h-1.5 w-1.5">
                                                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                                                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-sky-500" />
                                                    </span>
                                                    همیشه آنلاین
                                                  </span>
                                                )}
                                              </span>
                                              <span className="mt-0.5 block text-[11px] font-bold text-primary">{d.specialty}</span>
                                              {d.clinicName && (
                                                <span className="mt-0.5 block text-[10px] text-muted-foreground">{d.clinicName}</span>
                                              )}
                                            </span>
                                            {active && <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />}
                                          </button>
                                        );
                                    })}
                                  </div>
                                );
                              })()}
                            </>
                          )}
                          {!doctorSlug && !selectedDoctor && doctorOptions !== null && doctorOptions.length > 0 && (
                            <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                              برای ادامه، یکی از پزشکان بالا را انتخاب کن؛ بدون انتخاب پزشک نمی‌توان پذیرش را ادامه داد.
                            </p>
                          )}
                        </div>
                      )}

                      {/* ---- insurance ---- */}
                      {introStep === "insurance" && (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {INSURANCE_OPTIONS.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setInsurance(opt);
                                setTimeout(nextStep, 160);
                              }}
                              className={cn(
                                "seg-btn flex items-center gap-2.5 rounded-xl border-2 p-3.5 text-right text-sm font-bold",
                                insurance === opt
                                  ? "border-primary bg-primary/10 text-primary shadow-md"
                                  : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                              )}
                            >
                              <span className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                                insurance === opt ? "bg-primary text-white" : "bg-primary/10 text-primary"
                              )}>
                                <ShieldCheck className="h-4.5 w-4.5" />
                              </span>
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* ---- national ID ---- */}
                      {introStep === "nationalId" && (
                        <div className="space-y-1.5">
                          <div className="relative">
                            <IdCard className="absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              inputMode="numeric"
                              value={nationalId}
                              maxLength={10}
                              onChange={(e) => setNationalId(toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 10))}
                              onKeyDown={(e) => e.key === "Enter" && nidValid && nextStep()}
                              placeholder="مثلاً ۰۰۱۲۳۴۵۶۷۸"
                              className="h-12 rounded-xl pr-11 text-center text-lg font-black tracking-[0.35em]"
                              style={{ direction: "ltr" }}
                              aria-label="کد ملی ۱۰ رقمی"
                              autoFocus
                            />
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className={cn("font-semibold", nidValid ? "text-emerald-500" : nidLatin.length > 0 ? "text-amber-500" : "text-muted-foreground")}>
                              {nidValid ? "✅ کد ملی کامل شد" : nidLatin.length > 0 ? `${toFa(nidLatin.length)} رقم از ۱۰ رقم وارد شده` : "دقیقاً ۱۰ رقم"}
                            </span>
                            <span className="font-bold text-muted-foreground">{toFa(nidLatin.length)}/۱۰</span>
                          </div>
                        </div>
                      )}

                      {/* ---- name ---- */}
                      {introStep === "name" && (
                        <div className="space-y-1.5">
                          <Input
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && canNext.name && nextStep()}
                            placeholder="مثلاً: زهرا محمدی"
                            className="h-12 rounded-xl"
                            aria-label="نام و نام خانوادگی"
                            autoFocus
                          />
                        </div>
                      )}

                      {/* ---- age ---- */}
                      {introStep === "age" && (
                        <div className="space-y-1.5">
                          <Input
                            type="number"
                            min={0}
                            max={120}
                            value={age}
                            onChange={(e) => setAge(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && canNext.age && nextStep()}
                            placeholder="مثلاً ۳۲"
                            className="h-12 rounded-xl"
                            aria-label="سن"
                            autoFocus
                          />
                        </div>
                      )}

                      {/* ---- gender (only مرد / زن) ---- */}
                      {introStep === "gender" && (
                        <div className="grid grid-cols-2 gap-2.5">
                          {(["زن", "مرد"] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => {
                                setGender(g);
                                setTimeout(nextStep, 160);
                              }}
                              className={cn(
                                "seg-btn rounded-xl border-2 p-4 text-center text-base font-black",
                                gender === g
                                  ? "border-primary bg-primary/10 text-primary shadow-md"
                                  : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                              )}
                            >
                              {g === "زن" ? "👩 زن" : "👨 مرد"}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* ---- phone (ویزیت عادی: اختیاری — ویزیت آنلاین: الزامی، مورد ۱۴) ---- */}
                      {introStep === "phone" && (
                        <div className="space-y-3">
                          <Input
                            inputMode="tel"
                            value={phone}
                            onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                            onKeyDown={(e) => e.key === "Enter" && nextStep()}
                            placeholder="09xxxxxxxxx"
                            className="h-12 rounded-xl text-center"
                            style={{ direction: "ltr" }}
                            maxLength={11}
                            aria-label="شماره تماس"
                            autoFocus
                          />
                          {/* مورد ۱: شماره تماس الزامی — بدون دکمه رد کردن */}
                          <p className="rounded-xl bg-sky-500/10 px-3 py-2 text-[11px] font-bold leading-5 text-sky-700 dark:text-sky-300">
                            ثبت شماره تماس الزامی است تا پزشک در صورت نیاز با شما تماس بگیرد
                            (شماره باید ۱۱ رقم و با ۰۹ شروع شود).
                          </p>
                          {phone.length > 0 && !/^09\d{9}$/.test(phone) && (
                            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-300">
                              شماره باید ۱۱ رقم و با ۰۹ شروع شود
                            </p>
                          )}
                        </div>
                      )}

                      {/* ---- complaint + attachments ---- */}
                      {introStep === "complaint" && (
                        <div className="space-y-4">
                          <Textarea
                            rows={4}
                            placeholder="مثلاً: از دو روز پیش سردرد و گلودرد دارم و شب‌ها تب می‌کنم…"
                            value={complaint}
                            onChange={(e) => setComplaint(e.target.value)}
                            className="min-h-28 rounded-xl resize-none leading-7"
                            aria-label="شرح مشکل"
                          />

                          {/* attach files */}
                          <div className="space-y-2">
                            <Label className="flex items-center gap-1.5">
                              <Paperclip className="h-3.5 w-3.5 text-primary" />
                              پیوست مدارک پزشکی (اختیاری)
                            </Label>
                            <label
                              htmlFor="triage-attach"
                              onDragOver={(e) => {
                                e.preventDefault();
                                setDragOver(true);
                              }}
                              onDragLeave={() => setDragOver(false)}
                              onDrop={(e) => {
                                e.preventDefault();
                                setDragOver(false);
                                if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
                              }}
                              className={cn(
                                "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-5 text-center transition-all duration-300",
                                dragOver
                                  ? "border-primary bg-primary/10 scale-[1.01]"
                                  : "border-primary/30 bg-primary/[0.03] hover:border-primary hover:bg-primary/10"
                              )}
                            >
                              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-transform duration-300 hover:scale-110">
                                <FileUp className="h-5 w-5" />
                              </span>
                              <span className="text-sm font-bold">
                                فایل آزمایش، عکس رادیولوژی یا مدارک پزشکی را اینجا رها کنید
                              </span>
                              <span className="text-xs text-muted-foreground">
                                یا برای انتخاب کلیک کنید — PDF، عکس (JPG/PNG) و Word — هر فایل تا ۸ مگابایت
                              </span>
                              <input
                                id="triage-attach"
                                type="file"
                                multiple
                                accept={FILE_ACCEPT}
                                className="sr-only"
                                onChange={(e) => {
                                  if (e.target.files?.length) addFiles(e.target.files);
                                  e.target.value = "";
                                }}
                              />
                            </label>

                            {files.length > 0 && (
                              <div className="space-y-1.5">
                                {files.map((f, i) => (
                                  <motion.div
                                    key={`${f.name}-${i}-${f.size}`}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2"
                                  >
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                      <FileText className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-xs font-bold">{f.name}</p>
                                      <p className="text-[10px] text-muted-foreground">{fmtSize(f.size)}</p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => removeFile(i)}
                                      aria-label={`حذف فایل ${f.name}`}
                                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </motion.div>
                                ))}
                              </div>
                            )}

                            {fileErr && (
                              <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-500">
                                <XCircle className="h-3.5 w-3.5" />
                                {fileErr}
                              </p>
                            )}
                            <p className="text-[11px] leading-5 text-muted-foreground">
                              مدارک شما فقط برای پزشکِ ویزیت نمایش داده می‌شود و در پرونده‌تان ذخیره می‌ماند.
                            </p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>

                  {/* nav buttons */}
                  <div className="mt-6 flex items-center gap-2.5">
                    {stepIndex > 0 && (
                      <Button variant="outline" onClick={prevStep} className="h-12 rounded-xl border-primary/30 hover:bg-primary/10">
                        قبلی
                      </Button>
                    )}
                    {introStep === "complaint" ? (
                      <Button
                        onClick={startTriage}
                        disabled={starting || !canNext.complaint}
                        className="btn-med h-12 flex-1 rounded-xl text-base"
                      >
                        {starting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                        {starting ? "در حال آماده‌سازی هوش مصنوعی…" : "شروع گفتگو با هوش مصنوعی"}
                      </Button>
                    ) : (
                      <Button
                        onClick={nextStep}
                        disabled={!canNext[introStep]}
                        className="btn-med h-12 flex-1 rounded-xl text-base"
                      >
                        بعدی
                        <CornerDownLeft className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <p className="mt-3 text-center text-xs text-muted-foreground">
                    اطلاعات شما محرمانه است و فقط در اختیار پزشکِ ویزیت قرار می‌گیرد.{" "}
                    <button
                      onClick={() => nav.navigate("account")}
                      className="font-bold text-primary underline underline-offset-4 hover:text-teal-600"
                    >
                      با ورود به حساب کاربری
                    </button>{" "}
                    همه پرونده‌ها و مدارک شما ذخیره می‌شود.
                  </p>
                </div>

                <div className="relative hidden sm:block">
                  <Image
                    src="/images/ai-triage.webp"
                    alt="دستیار هوش مصنوعی سلامت دکتر ۲۴۷"
                    width={1024}
                    height={1024}
                    priority
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-l from-transparent to-card/60" aria-hidden />
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ============ STEP 2: CHAT ============ */}
        {step === "chat" && (
          <motion.div
            key="chat"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col"
          >
            {/* پاپ‌آپ برخط نتیجه بررسی فیش واریزی — به‌محض تایید/رد توسط مدیریت */}
            {code && <PaymentStatusWatcher code={code} />}
            {/* chat header */}
            <div className="mb-4 flex items-center justify-between rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white">
                  <Sparkles className="h-6 w-6" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
                </span>
                <div>
                  <p className="text-sm font-bold">دستیار پذیرش هوشمند</p>
                  <p className="text-xs text-muted-foreground">
                    کد پرونده: <span style={{ direction: "ltr" }} className="font-bold text-primary">{code}</span>
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                مصاحبه متنی امن
              </span>
              {aiMode === "local" && (
                <span
                  title="سرویس هوش مصنوعی روی این سرور در دسترس نیست؛ دستیار با موتور راهنمای محلی پاسخ می‌دهد"
                  className="flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-600 dark:border-amber-500/40 dark:text-amber-400"
                >
                  <Info className="h-3.5 w-3.5" />
                  حالت راهنمای محلی
                </span>
              )}
            </div>

            {/* messages */}
            <div
              ref={scrollRef}
              className="h-[54vh] min-h-80 space-y-4 overflow-y-auto rounded-2xl border bg-card p-4 sm:p-6"
              role="log"
              aria-live="polite"
            >
              <div className="mx-auto w-fit rounded-full bg-secondary px-4 py-1.5 text-xs font-semibold text-muted-foreground">
                شرح‌حال شما به‌صورت خودکار ذخیره می‌شود
              </div>
              {messages.map((m, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 14, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 280, damping: 24 }}
                  className={cn("flex gap-2.5", m.role === "user" ? "flex-row-reverse" : "")}
                >
                  {m.role === "assistant" && (
                    <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/25">
                      <Sparkles className="h-4.5 w-4.5" />
                    </span>
                  )}
                  <div
                    className={cn(
                      "max-w-[85%] rounded-3xl px-5 py-3.5 text-sm leading-8 whitespace-pre-wrap",
                      m.role === "user"
                        ? "rounded-br-lg bg-gradient-to-bl from-teal-600 to-emerald-500 text-white shadow-md shadow-teal-500/25"
                        : "rounded-bl-lg border bg-card text-foreground shadow-sm"
                    )}
                  >
                    {m.content}
                  </div>
                </motion.div>
              ))}
              {sending && (
                <div className="flex gap-2.5">
                  <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/25">
                    <Sparkles className="h-4.5 w-4.5" />
                  </span>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-2 rounded-3xl rounded-bl-lg border bg-card px-6 py-5 shadow-sm"
                  >
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                  </motion.div>
                </div>
              )}
            </div>

            {/* نوار لغزنده شدت ۱ تا ۱۰ — وقتی دستیار درباره شدت می‌پرسد (به‌جای پاسخ‌های سریع) */}
            {!sending && isSeverityChat && (
              <div className="mt-3">
                <SeveritySlider
                  disabled={sending}
                  onSend={(v) => void send(`حدود ${toFa(v)} از ۱۰`)}
                />
              </div>
            )}

            {/* پاسخ‌های سریع — فقط وقتی هم‌موضوع سؤال هستند؛
                در سؤال شدت فقط نوار لغزنده و در پایان شرح‌حال هیچ چیزی نشان داده نمی‌شود */}
            {!sending && !intakeFinished && !isSeverityChat && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 240, damping: 22 }}
                className="mt-3 rounded-3xl border-2 border-primary/25 bg-gradient-to-b from-primary/[0.07] to-transparent p-4 shadow-sm sm:p-5"
              >
                <p className="mb-3 flex items-center justify-center gap-1.5 text-center text-xs font-black text-primary">
                  <Sparkles className="h-4 w-4" />
                  برای پاسخ، یکی از گزینه‌های زیر را انتخاب کن
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {suggestions.map((s, i) => (
                    <motion.button
                      key={s}
                      type="button"
                      disabled={sending}
                      initial={{ opacity: 0, scale: 0.8, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ delay: 0.06 + i * 0.07, type: "spring", stiffness: 320, damping: 18 }}
                      whileHover={{ scale: 1.05, y: -2 }}
                      whileTap={{ scale: 0.93 }}
                      onClick={() => void send(s)}
                      className="seg-btn rounded-2xl border-2 border-primary/40 bg-card px-6 py-3 text-sm font-black text-primary shadow-sm transition-colors duration-200 hover:border-primary hover:bg-primary hover:text-white hover:shadow-lg hover:shadow-teal-500/30 disabled:opacity-50 sm:px-7"
                    >
                      {s}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* input bar */}
            <div className="mt-4 flex items-end gap-2">
              <div className="relative flex-1">
                <Textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  placeholder="اگر می‌خواهی خودت بنویسی، پاسخت را این‌جا بنویس… (اختیاری)"
                  disabled={sending}
                  className="min-h-16 resize-none rounded-2xl py-3.5 pl-4 pr-4 leading-7"
                />
              </div>
              <Button
                onClick={() => void send()}
                disabled={sending || !input.trim()}
                className="btn-med h-16 w-14 rounded-2xl p-0"
                aria-label="ارسال پیام"
              >
                <Send className="h-5 w-5 -scale-x-100" />
              </Button>
            </div>

            {/* finalize */}
            <div className="mt-4 flex flex-col items-center gap-2">
              <Button
                onClick={finalize}
                disabled={finalizing || userMsgCount < 2 || sending}
                className="btn-accent h-12 w-full rounded-2xl text-base"
              >
                {finalizing ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    در حال جمع‌بندی شرح‌حال…
                  </>
                ) : (
                  <>
                    <BadgeCheck className="h-5 w-5" />
                    دریافت کد ویزیت و پایان پذیرش
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                {userMsgCount < 2
                  ? "پس از پاسخ به حداقل ۲ سؤال، دکمه فعال می‌شود"
                  : <span className="flex items-center gap-1"><CornerDownLeft className="h-3 w-3" /> پرونده شما با کلید Enter هم ارسال می‌شود</span>}
              </p>
            </div>
          </motion.div>
        )}

        {/* ============ STEP 3: RESULT ============ */}
        {step === "result" && record && (
          <motion.div
            key="result"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
          >
            {/* success header */}
            <div className="mb-6 text-center">
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
                className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/40"
              >
                <Check className="h-10 w-10" strokeWidth={3} />
              </motion.span>
              <h1 className="text-2xl sm:text-3xl font-black">پذیرش شما کامل شد، {record.fullName}!</h1>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {record.doctorName
                  ? <>با توجه به شرح‌حال شما، پرونده‌ات به <b className="text-foreground">{record.doctorName}</b> ارجاع شد. کد زیر را هنگام ویزیت به ایشان بدهید.</>
                  : "فعلاً پزشکِ متناسبی برای ارجاع در دسترس نیست؛ پرونده شما در صف درمانگاه ثبت شد. کد زیر را نگه دارید."}
              </p>
            </div>

            {/* code + QR card */}
            <div className="ring-card mb-5 grid items-center gap-6 p-6 sm:grid-cols-[1fr_auto] sm:p-8">
              <div className="text-center sm:text-right">
                <p className="mb-2 flex items-center justify-center gap-2 text-sm font-bold text-muted-foreground sm:justify-start">
                  <ScanLine className="h-4 w-4 text-primary" />
                  کد یکتای ویزیت شما
                </p>
                <CodeBox code={record.code} size="lg" />
                <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
                  <Button variant="outline" size="sm" onClick={copyCode} className="rounded-full border-primary/30 hover:bg-primary/10">
                    {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    {copied ? "کپی شد!" : "کپی کد"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => window.print()} className="rounded-full border-primary/30 hover:bg-primary/10 no-print">
                    <Printer className="h-4 w-4" />
                    چاپ / ذخیره
                  </Button>
                </div>
              </div>
              <div className="mx-auto rounded-2xl border-2 border-primary/25 bg-white p-3 shadow-lg no-print" title={trackUrl}>
                <QRCodeSVG value={trackUrl} size={132} fgColor="#0d9488" level="M" />
                <p className="mt-2 text-center text-[10px] font-bold text-slate-500">اسکن برای مشاهده پرونده</p>
              </div>
            </div>

            {/* attachments status */}
            {(uploadingFiles || uploadedCount > 0 || (fileErr && files.length > 0)) && (
              <div
                className={cn(
                  "mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border p-4",
                  uploadingFiles
                    ? "border-primary/30 bg-primary/5"
                    : fileErr && files.length > 0
                      ? "border-rose-300 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/10"
                      : "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                )}
              >
                {uploadingFiles ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    <p className="text-sm font-bold text-primary">
                      در حال بارگذاری مدارک پزشکی شما…
                    </p>
                  </>
                ) : fileErr && files.length > 0 ? (
                  <>
                    <XCircle className="h-5 w-5 text-rose-500" />
                    <p className="flex-1 text-sm font-semibold text-rose-600 dark:text-rose-400">
                      {fileErr}
                    </p>
                    <Button
                      size="sm"
                      onClick={() => void uploadFiles(code, files)}
                      className="rounded-full"
                    >
                      تلاش دوباره
                    </Button>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      {toFa(uploadedCount)} مدرک پزشکی به پرونده شما پیوست شد و در دسترس پزشک است.
                    </p>
                  </>
                )}
              </div>
            )}

            {/* severity + summary */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-5">
                <span className="text-sm font-bold text-muted-foreground">سطح فوریت پزشکی:</span>
                <SeverityBadge severity={record.severity} className="px-3 py-1 text-sm" />
                {record.specialtySuggested && (
                  <span className="text-xs text-muted-foreground">
                    تخصص پیشنهادی برای مراجعه: <b className="text-foreground">{record.specialtySuggested}</b>
                  </span>
                )}
              </div>

              {record.summary && (
                <div className="rounded-2xl border bg-card p-5">
                  <h3 className="mb-2 font-bold">خلاصه شرح‌حال (در پرونده پزشک)</h3>
                  <p className="text-sm leading-8 text-muted-foreground">{record.summary}</p>
                </div>
              )}

              {record.keyFindings.length > 0 && (
                <div className="rounded-2xl border bg-card p-5">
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
                <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-5 dark:border-rose-500/40 dark:bg-rose-500/10">
                  <h3 className="mb-2 flex items-center gap-2 font-bold text-rose-600 dark:text-rose-400">
                    ⚠️ علائم خطر شناسایی‌شده
                  </h3>
                  <ul className="list-inside list-disc space-y-1 text-sm leading-7 text-rose-700 dark:text-rose-300">
                    {record.redFlags.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs font-bold text-rose-600 dark:text-rose-400">
                    در صورت تشدید این علائم، فوراً با اورژانس ۱۱۵ تماس بگیرید.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3 no-print">
              <Button onClick={() => nav.navigate("track", { code: record.code })} className="btn-med rounded-full px-6">
                پیگیری وضعیت پرونده
              </Button>
              <Button variant="outline" onClick={() => nav.navigate("home")} className="rounded-full px-6 border-primary/30 hover:bg-primary/10">
                <SquareArrowLeft className="h-4 w-4" />
                بازگشت به خانه
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* سوالات متداول — در مرحله چت نمایش داده نمی‌شود */}
      {step !== "chat" && <FaqSection view="triage" />}
    </div>
  );
}
