"use client";

/**
 * VisitRoom — اتاق ویزیت آنلاین تلفنی/تصویری
 * صدا و تصویر با WebRTC مستقیماً بین مرورگر بیمار و پزشک جریان دارد؛
 * سیگنالینگ از لایه visit-transport می‌آید:
 *   - پیش‌فرض: HTTP Signal Bus روی خود سایت (api/visit-signal) — همه‌جا کار می‌کند
 *   - اگر NEXT_PUBLIC_SIGNAL_URL ست باشد: socket.io اختصاصی (پورت 3003)
 *
 * نقش‌ها:
 *  - doctor: از داشبورد پزشک با session شناسه باز می‌شود و offer می‌سازد.
 *  - patient: با کد نشست OV-XXXX از صفحه اتاق انتظار می‌آید و answer می‌دهد.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  Video,
  VideoOff,
  Phone,
  Stethoscope,
  UserRound,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppNav } from "@/components/app-nav";
import { publicFetch, postJSON, patchJSON } from "@/lib/api-client";
import { createSignalSocket, type SignalSocket } from "@/lib/visit-transport";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export interface VisitSessionMeta {
  id: string;
  code: string;
  mode: string; // audio | video
  phone: string;
  status: string; // requested | active | ended
  note: string | null;
  createdAt?: string;
  startedAt?: string | null;
  endedAt?: string | null;
  record: { code: string; fullName: string; complaint: string } | null;
  doctor: { name: string; specialty: string } | null;
}

/* مورد ۵: حاضران اتاق — هر دو طرف می‌بینند چه کسی آنلاین است */
export interface RoomParticipant {
  role: string;
  name: string;
  joinedAt?: number;
}

/* تغییر ۹: سرورهای STUN + TURN عمومی — عبور از شبکه‌های موبایل و NATهای سخت‌گیر؛
   بدون TURN، تماس در خیلی از شبکه‌های اینترنت ایران هرگز وصل نمی‌شود.
   این لیست «پشتیبان» است؛ اگر سرور coturn روی خودِ VPS فعال شده باشد،
   پنل /api/visit-config لیست اصولی (TURN داخلی + STUN) را می‌دهد و اولویت دارد. */
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { urls: ["stun:stun.cloudflare.com:3478"] },
    {
      urls: [
        "turn:openrelay.metered.ca:80",
        "turn:openrelay.metered.ca:80?transport=tcp",
        "turn:openrelay.metered.ca:443",
        "turn:openrelay.metered.ca:443?transport=tcp",
      ],
      username: "openrelayproject",
      credential: "openrelayproject",
    },
  ],
  iceCandidatePoolSize: 4,
};

/* فیکس تماس (گواهی SSL فعال است ولی اتصال نمی‌شود):
   ۱) لیست ICE را از سرور می‌خوانیم — اگر coturn روی VPS نصب شده باشد
      (deploy/setup-coturn.sh) TURN داخلیِ سریعِ ایران اول لیست می‌آید.
   ۲) اگر واکشی پیکربندی شکست بخورد، همان لیست پشتیبان کار می‌کند
      تا تماس هیچ‌وقت به‌خاطر خودِ این کد از کار نیفتد. */
async function buildIceConfig(): Promise<RTCConfiguration> {
  try {
    const res = await fetch("/api/visit-config", { cache: "no-store" });
    if (res.ok) {
      const cfg = (await res.json()) as { iceServers?: RTCIceServer[] };
      if (Array.isArray(cfg.iceServers) && cfg.iceServers.length > 0) {
        return { iceServers: cfg.iceServers, iceCandidatePoolSize: 4 };
      }
    }
  } catch {
    /* پشتیبان — شبکه ممکن است لحظه‌ای ضعیف باشد */
  }
  return RTC_CONFIG;
}

/** مدت انتظار منطقی برای وصل‌شدن تماس — بعد از آن دکمهٔ «تلاش دوباره» ظاهر می‌شود */
const CONNECT_WATCHDOG_MS = 20_000;

/* مورد ۵: چیپ نمایش حضور در اتاق — کامپوننت ثابت (خارج از رندر) */
function PresenceChip({ online, label, sub }: { online: boolean; label: string; sub?: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur transition-colors",
        online ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100" : "border-white/20 bg-white/10 text-white/60"
      )}
    >
      <span className="relative flex h-2 w-2">
        {online && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" aria-hidden />}
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", online ? "bg-emerald-400" : "bg-slate-500")} aria-hidden />
      </span>
      {label}
      {sub && <span className="text-white/70">({sub})</span>}
    </span>
  );
}

/* ============================================================
   مورد ۲۰ — صحنه اتصال اتاق تماس (لودینگ متفاوت و جذاب)
   حلقه‌های پالس + خط ECG زنده + پیام‌های چرخشی وضعیت
   برای بیمار و پزشک هر دو همین صحنه دیده می‌شود.
   ============================================================ */
const CONNECT_STAGES = [
  "در حال ساختن اتاق امن تماس…",
  "برقراری مسیر رمزگذاری‌شده صدا و تصویر…",
  "تنظیم کیفیت بر اساس اینترنت شما…",
  "در انتظار پاسخ طرف مقابل…",
  "لحظه‌ای تا ملاقات!",
];

function RoomConnectingScene({
  mode,
  peerLabel,
  role,
  sessionCode,
}: {
  mode: "audio" | "video";
  peerLabel: string;
  role: "doctor" | "patient";
  sessionCode: string;
}) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStage((s) => (s + 1) % CONNECT_STAGES.length), 2600);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 overflow-hidden bg-slate-950/90">
      {/* پس‌زمینه نورانی متحرک */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -top-20 left-1/4 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl"
        animate={{ x: [0, 40, 0], opacity: [0.5, 0.8, 0.5] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -bottom-24 right-1/5 h-80 w-80 rounded-full bg-sky-500/15 blur-3xl"
        animate={{ x: [0, -50, 0], opacity: [0.4, 0.7, 0.4] }}
        transition={{ duration: 8.5, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* حلقه‌های پالس دور آواتار */}
      <div className="relative flex h-32 w-32 items-center justify-center">
        {[0, 1, 2, 3].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border-2 border-teal-400/60"
            animate={{ scale: [1, 1.7], opacity: [0.55, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.6, ease: "easeOut" }}
            aria-hidden
          />
        ))}
        <motion.span
          className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 via-emerald-500 to-sky-500 text-white shadow-2xl shadow-teal-500/40"
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        >
          {mode === "video" ? <Video className="h-9 w-9" /> : <Phone className="h-9 w-9" />}
        </motion.span>
      </div>

      {/* خط ECG زنده */}
      <svg viewBox="0 0 220 40" className="h-8 w-56 text-teal-400" fill="none" aria-hidden>
        <motion.path
          d="M0 20 H60 l8 -12 l10 22 l8 -16 l6 6 H140 l8 -12 l10 22 l8 -16 l6 6 H220"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.9 }}
          animate={{ pathLength: [0, 1], opacity: [0.9, 0.9, 0.15] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
        />
      </svg>

      {/* پیام وضعیت چرخشی */}
      <div className="relative h-6 overflow-hidden text-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={stage}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.4 }}
            className="text-sm font-black text-white/90"
          >
            {CONNECT_STAGES[stage]}
          </motion.p>
        </AnimatePresence>
      </div>

      <p className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold text-white/70 backdrop-blur">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
        {role === "doctor" ? "در حال اتصال به بیمار:" : "در حال اتصال به:"} {peerLabel}
        <span className="rounded-md bg-white/10 px-1.5 py-0.5" style={{ direction: "ltr" }}>{sessionCode}</span>
      </p>
    </div>
  );
}

/* ---------- هسته مشترک تماس ---------- */

export function VisitRoom({
  session,
  role,
  onEnded,
}: {
  session: VisitSessionMeta;
  role: "doctor" | "patient";
  onEnded?: () => void;
}) {
  const videoMode = session.mode !== "audio";
  const [connected, setConnected] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(videoMode);
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const socketRef = useRef<SignalSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const offerSentRef = useRef(false);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const peerReadyRef = useRef(false);
  const retryMediaRef = useRef<() => Promise<void>>(async () => {});
  /* مورد ۵: حاضران اتاق — نمایش آنلاین بودن هر دو طرف */
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  /* خطای مجوز میکروفون/دوربین — کاربر داخل اتاق می‌ماند و می‌تواند دوباره تلاش کند */
  const [mediaError, setMediaError] = useState("");
  const [mediaBusy, setMediaBusy] = useState(false);
  /* فیکس: اگر مرورگر به‌خاطر HTTP (بدون قفل سبز) اصلاً اجازهٔ میکروفون نمی‌دهد،
     دکمهٔ «تلاش دوباره» بی‌فایده است — پیام دقیق دلیل + راه‌حل نشان داده می‌شود */
  const [mediaInsecure, setMediaInsecure] = useState(false);
  /* offer دریافتی وقتی صدای خودمان هنوز آماده نیست */
  const pendingOfferRef = useRef<{ sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } | null>(null);

  /* تغییر ۹: تشخیص شکست اتصال WebRTC + تلاش دوباره بدون خروج از اتاق */
  const [connFailed, setConnFailed] = useState(false);
  const [reconnectTick, setReconnectTick] = useState(0);
  const connectedRef = useRef(false);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* مورد ۷ کاربر: قبل از نشان‌دادن پیام خطا، «یک بار» خودکار تلاش می‌کنیم تا
     قطعی‌های لحظه‌ای اینترنت بی‌دست‌کار برای کاربر تمام نشود */
  const autoRetryRef = useRef(0);
  const clearWatchdog = () => {
    if (watchdogRef.current) {
      clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  };
  const armWatchdog = () => {
    clearWatchdog();
    watchdogRef.current = setTimeout(() => {
      if (!connectedRef.current) {
        if (autoRetryRef.current < 1) {
          /* تلاش خودکار یک‌بار — بازسازی کامل اتصال WebRTC بدون خروج از اتاق */
          autoRetryRef.current += 1;
          retryConnection();
        } else {
          setConnFailed(true);
        }
      }
    }, CONNECT_WATCHDOG_MS);
  };

  /* تلاش دوباره برای اتصال — کل اتصال WebRTC از نو ساخته می‌شود (بدون رفرش صفحه) */
  const retryConnection = () => {
    setConnFailed(false);
    setConnected(false);
    connectedRef.current = false;
    offerSentRef.current = false;
    pendingOfferRef.current = null;
    setReconnectTick((t) => t + 1);
  };

  /* تایمر مدت تماس */
  useEffect(() => {
    if (!connected) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [connected]);

  const attachRemoteStream = useCallback((stream: MediaStream) => {
    if (videoMode && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = stream;
    } else if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = stream;
    }
  }, [videoMode]);

  useEffect(() => {
    let disposed = false;
    clearWatchdog();
    setConnFailed(false);
    connectedRef.current = false;

    const teardown = () => {
      pcRef.current?.close();
      pcRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };

    const run = async () => {
      try {
        /* ------------------------------------------------------------
           گام ۱ — اتصال سیگنالینگ و ورود به اتاق
           اولِ کار اتاق و حضور فعال می‌شود؛ حتی اگر میکروفون/دوربین
           دیرتر اجازه بگیرد، هر دو طرف حضور یکدیگر را می‌بینند.
           ------------------------------------------------------------ */
        const peerName = role === "doctor" ? session.doctor?.name ?? "پزشک" : session.record?.fullName ?? "بیمار";
        const socket = await createSignalSocket(session.code, role, peerName);
        socketRef.current = socket;

        /* ICE پویا — TURN داخلیِ VPS (در صورت نصب) اولویت می‌گیرد */
        const iceConfig = await buildIceConfig();
        const pc = new RTCPeerConnection(iceConfig);
        pcRef.current = pc;

        pc.onicecandidate = (e) => {
          if (e.candidate && socket) {
            socket.emit("signal", { code: session.code, data: { candidate: e.candidate.toJSON() } });
          }
        };
        pc.ontrack = (e) => {
          attachRemoteStream(e.streams[0]);
          connectedRef.current = true;
          autoRetryRef.current = 0;
          clearWatchdog();
          setConnFailed(false);
          setConnected(true);
        };
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "connected") {
            connectedRef.current = true;
            autoRetryRef.current = 0;
            clearWatchdog();
            setConnFailed(false);
            setConnected(true);
          }
          if (pc.connectionState === "failed") {
            /* تغییر ۹: اتصال شکست خورد — تلاش خودکار ICE restart + سپس دکمهٔ تلاش دوباره */
            setConnected(false);
            connectedRef.current = false;
            try {
              pc.restartIce?.();
            } catch {
              /* مرورگر پشتیبانی نمی‌کند */
            }
            setConnFailed(true);
          }
          if (pc.connectionState === "disconnected") {
            setConnected(false);
            connectedRef.current = false;
            armWatchdog();
          }
        };

        const flushIce = () => {
          for (const c of pendingIceRef.current) {
            void pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          pendingIceRef.current = [];
        };

        /* offer فقط وقتی ساخته می‌شود که: پزشک باشم + طرف مقابل آماده + صدا/تصویر خودم آماده */
        const maybeCreateOffer = async () => {
          if (disposed) return;
          if (role !== "doctor" || offerSentRef.current || !peerReadyRef.current) return;
          if (!localStreamRef.current) return; /* تا صدای خودم آماده نشده offer نمی‌سازیم */
          offerSentRef.current = true;
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("signal", { code: session.code, data: { sdp: pc.localDescription } });
        };

        /* ------------------------------------------------------------
           گام ۲ — مجوز میکروفون/دوربین؛ در حالت تلفنی فقط صدا
           خطا → کاربر در اتاق می‌ماند و می‌تواند دوباره تلاش کند.
           ------------------------------------------------------------ */
        const requestMedia = async () => {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: videoMode ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false,
          });
          if (disposed) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (videoMode && localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
          setMediaError("");
          await maybeCreateOffer();
          /* اگر offer طرف مقابل منتظر پاسخ ما بود، حالا پاسخ بده */
          const pending = pendingOfferRef.current;
          if (pending) {
            pendingOfferRef.current = null;
            await handleRemoteSdp(pending);
          }
        };

        const handleRemoteSdp = async (data: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) => {
          try {
            if (data.sdp) {
              /* اگر صدای خودم هنوز آماده نیست، offer را نگه می‌داریم تا بعد از مجوز پاسخ بدهیم */
              if (data.sdp.type === "offer" && !localStreamRef.current) {
                pendingOfferRef.current = data;
                setMediaError("media-pending");
                return;
              }
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
              if (data.sdp.type === "offer") {
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit("signal", { code: session.code, data: { sdp: pc.localDescription } });
              }
              flushIce();
            } else if (data.candidate) {
              if (pc.remoteDescription && pc.remoteDescription.type) {
                await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
              } else {
                pendingIceRef.current.push(data.candidate);
              }
            }
          } catch (err) {
            console.error("signal handling error:", err);
          }
        };

        socket.on("joined", ({ peerOnline: online }: { peerOnline: boolean }) => {
          setPeerOnline(online);
          peerReadyRef.current = online;
          if (online) {
            flushIce();
            armWatchdog(); /* تغییر ۹: اگر طی ۲۰ ثانیه وصل نشد، دکمهٔ تلاش دوباره می‌آید */
          }
          /* پزشک همیشه طرفی است که offer می‌سازد */
          void maybeCreateOffer();
        });

        socket.on("peer-joined", ({ role: joinedRole }: { role: string }) => {
          if (joinedRole !== role) {
            setPeerOnline(true);
            peerReadyRef.current = true;
            flushIce();
            armWatchdog(); /* تغییر ۹ */
            void maybeCreateOffer();
          }
        });

        socket.on("peer-left", () => {
          setPeerOnline(false);
          setConnected(false);
          offerSentRef.current = false;
          toast.info(role === "doctor" ? "بیمار از نشست خارج شد" : "پزشک فعلاً در نشست نیست");
        });

        socket.on("signal", (payload: { data: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } }) => {
          void handleRemoteSdp(payload.data);
        });

        socket.on("call-ended", () => {
          setEnded(true);
          setConnected(false);
        });

        /* مورد ۵: فهرست حاضران اتاق — هر دو طرف حضور واقعی یکدیگر را می‌بینند */
        socket.on("room-state", (state: { participants?: RoomParticipant[] }) => {
          setParticipants(state.participants ?? []);
        });

        socket.on("mode", () => {
          /* رزرو — در نسخه‌های بعدی برای تغییر حالت زنده */
        });

        socket.emit("join", {
          code: session.code,
          role,
          name: peerName,
        });

        /* گام ۲ — درخواست صدا/تصویر بعد از ورود به اتاق */
        try {
          retryMediaRef.current = requestMedia;
          await requestMedia();
        } catch (mediaErr) {
          if (!disposed) {
            /* فیکس: تشخیص دقیق علت — بدون HTTPS مرورگرها اصلاً navigator.mediaDevices
               نمی‌دهند؛ در آن حالت «تلاش دوباره» هرگز جواب نمی‌دهد و باید علت واقعی
               برای کاربر توضیح داده شود */
            const mediaName = mediaErr instanceof Error ? mediaErr.name : "";
            if (typeof window !== "undefined" && (window.isSecureContext === false || !navigator.mediaDevices)) {
              setMediaInsecure(true);
              setMediaError("تماس صوتی/تصویری فقط روی HTTPS کار می‌کند؛ این صفحه فعلاً بدون قفل سبز باز شده است.");
            } else if (mediaName === "NotAllowedError") {
              setMediaError("اجازه دسترسی به میکروفون/دوربین داده نشد؛ از تنظیمات مرورگر اجازه بدهید و دوباره تلاش کنید");
            } else if (mediaName === "NotFoundError" || mediaName === "OverconstrainedError") {
              setMediaError("میکروفون یا دوربینی پیدا نشد؛ اتصال دستگاه را چک کنید و دوباره تلاش کنید");
            } else if (mediaName === "NotReadableError" || mediaName === "AbortError") {
              setMediaError("میکروفون/دوربین توسط برنامهٔ دیگری اشغال شده است؛ آن را ببندید و دوباره تلاش کنید");
            } else {
              setMediaError("میکروفون/دوربین در دسترس نیست؛ دوباره تلاش کنید");
            }
          }
        }
      } catch (err) {
        if (!disposed) {
          toast.error("اتصال صوتی/تصویری برقرار نشد؛ اتصال اینترنت را بررسی کنید");
        }
      }
    };

    void run();
    return () => {
      disposed = true;
      clearWatchdog();
      teardown();
    };

  }, [session.code, role, reconnectTick]);

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  };

  /* تلاش دوباره برای مجوز میکروفون/دوربین — بدون خروج از اتاق */
  const retryMedia = async () => {
    if (mediaBusy) return;
    setMediaBusy(true);
    try {
      await retryMediaRef.current();
    } catch {
      /* خطا داخل requestMedia مدیریت می‌شود */
    } finally {
      setMediaBusy(false);
    }
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
    }
  };

  const hangup = async () => {
    /* مورد ۶ کاربر: قطع تماس باید «تمام‌شدن واقعی نشست» باشد — نه فقط خروج از روم.
       هر دو طرف (پزشک و بیمار) نشست را در دیتابیس هم تمام می‌کنند تا
       «پیوستن به تماس» در صفحهٔ پیگیری همان لحظه از کار بیفتد و
       هیچ جریان تماسی باقی نماند. */
    try {
      await patchJSON("/api/online-visit", { id: session.id, action: "end" });
    } catch {
      /* بی‌صدا — حداقل روم بسته می‌شود */
    }
    socketRef.current?.emit("end", { code: session.code });
    setEnded(true);
    onEnded?.();
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  /* مورد ۵: وضعیت آنلاین بودن هر نقش از فهرست حاضران اتاق */
  const doctorIn = participants.some((p) => p.role === "doctor");
  const patientIn = participants.some((p) => p.role === "patient");
  const doctorName = session.doctor?.name ?? "پزشک";
  const patientName = session.record?.fullName ?? "بیمار";

  if (ended) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
          <PhoneOff className="h-8 w-8" />
        </span>
        <p className="text-lg font-black">تماس پایان یافت</p>
        <p className="max-w-sm text-sm leading-7 text-muted-foreground">
          نشست بسته شد و تماس دیگر جریان ندارد. {role === "doctor"
            ? "می‌توانید از تب بیماران، نسخه و توصیه‌های درمانی را ثبت کنید."
            : "اگر نسخه‌ای ثبت شود در حساب کاربری و صفحه پیگیری نمایش داده می‌شود."}
        </p>
        {onEnded && (
          <Button variant="outline" onClick={onEnded} className="rounded-full border-primary/30">
            بازگشت
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-teal-500/30 bg-slate-950 text-white shadow-2xl shadow-teal-950/40 ring-1 ring-white/5">
      {/* هاله نور محیطی اتاق — محیط جذاب برای هر دو طرف */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -top-24 right-1/3 h-64 w-64 rounded-full bg-teal-500/10 blur-3xl"
        animate={{ opacity: [0.4, 0.75, 0.4] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* ویدیو طرف مقابل */}
      {videoMode ? (
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={cn(
            "h-[52vh] min-h-[320px] w-full bg-slate-900 object-cover",
            !connected && "opacity-0"
          )}
        />
      ) : (
        <div className="flex h-[52vh] min-h-[320px] w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-teal-950">
          <motion.span
            animate={{ scale: connected ? [1, 1.06, 1] : 1 }}
            transition={connected ? { duration: 2, repeat: Infinity } : { duration: 0.3 }}
            className="relative flex h-28 w-28 items-center justify-center rounded-full bg-teal-500/20 text-teal-200 shadow-2xl"
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-teal-400/20" aria-hidden />
            <UserRound className="h-14 w-14" />
          </motion.span>
          <audio ref={remoteAudioRef} autoPlay className="hidden" />
        </div>
      )}

      {!connected && !connFailed && (
        /* مورد ۲۰: صحنه اتصال جذاب و متفاوت برای بیمار و پزشک */
        <RoomConnectingScene
          mode={videoMode ? "video" : "audio"}
          peerLabel={role === "doctor" ? patientName : doctorName}
          role={role}
          sessionCode={session.code}
        />
      )}

      {/* تغییر ۹: اتصال WebRTC وصل نشد — تلاش دوباره بدون خروج از اتاق یا رفرش کامل */}
      {connFailed && !connected && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950/90 px-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
            <WifiOff className="h-7 w-7" />
          </span>
          <p className="max-w-sm text-sm font-black leading-7 text-white">
            اتصال تماس برقرار نشد — معمولاً دلیلش ضعف اینترنت یکی از دو طرف یا شبکهٔ سخت‌گیرِ اپراتور است.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              onClick={retryConnection}
              className="rounded-full bg-teal-500 px-6 text-white hover:bg-teal-400"
            >
              <RefreshCw className="h-4.5 w-4.5" />
              تلاش دوباره برای اتصال
            </Button>
            <Button
              onClick={() => void hangup()}
              className="rounded-full bg-rose-500 px-6 text-white shadow-lg shadow-rose-500/30 hover:bg-rose-600"
              aria-label="قطع تماس"
            >
              <PhoneOff className="h-4.5 w-4.5" />
              قطع تماس
            </Button>
          </div>
          <p className="max-w-sm text-[11px] font-bold leading-6 text-white/70">
            اگر با «تلاش دوباره» وصل نشدید، اینترنت را عوض کنید (مثلاً وای‌فای ↔ اینترنت موبایل) و دوباره امتحان کنید.
          </p>
        </div>
      )}

      {/* ویدیو خود (فقط حالت تصویری) */}
      {videoMode && (
        <motion.video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: camOn ? 1 : 0.4, y: 0 }}
          className="absolute bottom-24 left-4 h-28 w-20 rounded-2xl border-2 border-white/20 bg-slate-900 object-cover shadow-xl sm:h-36 sm:w-24"
        />
      )}

      {/* نوار اطلاعات بالای اتاق */}
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/30 backdrop-blur">
            <Stethoscope className="h-4.5 w-4.5" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-black">
              {role === "doctor" ? session.record?.fullName ?? "بیمار" : session.doctor?.name ?? "پزشک"}
            </p>
            <p className="text-[10px] text-white/70">
              {session.mode === "audio" ? "تماس تلفنی اینترنتی" : "تماس تصویری"} • {mm}:{ss}
            </p>
          </div>
        </div>
        {connected && (
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/25 px-3 py-1 text-[10px] font-black text-emerald-200 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" />
            متصل
          </span>
        )}
      </div>

      {/* مورد ۵: نوار حضور — آنلاین بودن پزشک و بیمار برای هر دو طرف */}
      <div className="absolute inset-x-0 top-[4.25rem] flex flex-wrap items-center justify-center gap-2 px-3">
        <PresenceChip online={doctorIn} label={doctorName} sub="پزشک" />
        <PresenceChip online={patientIn} label={patientName} sub="بیمار" />
      </div>

      {/* خطای مجوز میکروفون/دوربین — کاربر داخل اتاق می‌ماند و تلاش دوباره دارد */}
      {mediaError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/85 px-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
            {mediaError === "media-pending" ? <Loader2 className="h-7 w-7 animate-spin" /> : <MicOff className="h-7 w-7" />}
          </span>
          <p className="max-w-sm text-sm font-black leading-7 text-white">
            {mediaError === "media-pending"
              ? "در انتظار مجوز میکروفون/دوربین؛ پس از اجازه، تماس خودکار ادامه می‌یابد"
              : mediaError}
          </p>
          {mediaError !== "media-pending" && !mediaInsecure && (
            <Button
              onClick={() => void retryMedia()}
              disabled={mediaBusy}
              className="rounded-full bg-teal-500 px-6 text-white hover:bg-teal-400"
            >
              {mediaBusy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Mic className="h-4.5 w-4.5" />}
              تلاش دوباره
            </Button>
          )}
          {mediaInsecure && (
            <p className="max-w-sm rounded-xl bg-white/10 px-4 py-2.5 text-[11px] font-bold leading-6 text-white/90">
              پس از فعال‌شدن گواهی SSL و باز شدن سایت با https (قفل سبز)، همین صفحه به‌طور خودکار درست کار می‌کند —
              کافی است نشست را ببندید و دوباره وارد شوید.
            </p>
          )}
        </div>
      )}

      {/* کنترل‌ها — همیشه بالای همهٔ لایه‌ها (z-30) تا در هر وضعیتی (انتظار، اتصال،
          خطای مجوز، خطای اتصال) کاربر بتواند تماس را «پایان» بدهد و در جریان نماند */}
      <div className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-center gap-3 bg-gradient-to-t from-black/70 to-transparent p-5">
        <Button
          onClick={toggleMic}
          size="icon"
          className={cn(
            "h-12 w-12 rounded-full border-0",
            micOn ? "bg-white/15 text-white hover:bg-white/25" : "bg-rose-500 text-white hover:bg-rose-500/80"
          )}
          aria-label={micOn ? "قطع میکروفون" : "وصل میکروفون"}
        >
          {micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
        </Button>
        {videoMode && (
          <Button
            onClick={toggleCam}
            size="icon"
            className={cn(
              "h-12 w-12 rounded-full border-0",
              camOn ? "bg-white/15 text-white hover:bg-white/25" : "bg-amber-500 text-white hover:bg-amber-500/80"
            )}
            aria-label={camOn ? "خاموش کردن دوربین" : "روشن کردن دوربین"}
          >
            {camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </Button>
        )}
        <Button
          onClick={() => void hangup()}
          className="h-14 w-14 rounded-full border-0 bg-rose-500 text-white shadow-xl shadow-rose-500/40 hover:bg-rose-600"
          aria-label="پایان تماس"
        >
          <PhoneOff className="h-6 w-6" />
        </Button>
        {/* برچسب دکمهٔ پایان تماس — خواست مدیر: همیشه معلوم باشد دکمهٔ پایان هست */}
        <span className="pointer-events-none absolute bottom-1.5 text-[10px] font-bold text-white/70">
          پایان تماس
        </span>
      </div>
    </div>
  );
}

/* ---------- نمای مستقل اتاق برای بیمار (view=visit-room) ---------- */

export function VisitRoomView({ code }: { code: string }) {
  const nav = useAppNav();
  const [session, setSession] = useState<VisitSessionMeta | null>(null);
  const [state, setState] = useState<"loading" | "notfound" | "ready">("loading");
  const [role, setRole] = useState<"doctor" | "patient">("patient");
  const [roleChecked, setRoleChecked] = useState(false);

  /* تشخیص نقش: اگر کاربرِ لاگین‌شده پزشک بود → پزشک، وگرنه بیمار */
  useEffect(() => {
    publicFetch<{ doctor: unknown }>("/api/doctor/me")
      .then(() => setRole("doctor"))
      .catch(() => setRole("patient"))
      .finally(() => setRoleChecked(true));
  }, []);

  const loadSession = useCallback(() => {
    publicFetch<{ session: VisitSessionMeta }>(`/api/online-visit?code=${encodeURIComponent(code)}`)
      .then((r) => {
        setSession(r.session);
        setState("ready");
      })
      .catch(() => setState("notfound"));
  }, [code]);

  useEffect(() => {
    if (!roleChecked) return;
    loadSession();
  }, [roleChecked, loadSession]);

  /* اتاق انتظار: تا وقتی پزشک نپیوسته، هر ۶ ثانیه وضعیت چک می‌شود */
  useEffect(() => {
    if (!session || session.status === "active" || session.status === "ended") return;
    const t = setInterval(() => {
      publicFetch<{ session: VisitSessionMeta }>(`/api/online-visit?code=${encodeURIComponent(code)}`)
        .then((r) => setSession(r.session))
        .catch(() => {});
    }, 6000);
    return () => clearInterval(t);
  }, [session, code]);

  const joinAsDoctor = async () => {
    if (!session) return;
    try {
      const res = await patchJSON<{ session: VisitSessionMeta }>("/api/online-visit", {
        id: session.id,
        action: "accept",
      });
      setSession((s) => (s ? { ...s, ...res.session } : res.session));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در پیوستن به نشست");
    }
  };

  const fmt = useMemo(() => {
    if (!session) return "";
    return session.createdAt ? new Date(session.createdAt).toLocaleString("fa-IR") : "";
  }, [session]);

  if (state === "loading") {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (state === "notfound" || !session) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-lg font-black">نشست ویزیت آنلاین پیدا نشد</p>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">کد نشست را از صفحه پیگیری دوباره بررسی کنید.</p>
      </div>
    );
  }

  if (session.status === "ended") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
          <PhoneOff className="h-8 w-8" />
        </span>
        <p className="text-lg font-black">این نشست به پایان رسیده است</p>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          اگر نسخه‌ای ثبت شود در حساب کاربری و صفحه پیگیری نمایش داده می‌شود.
        </p>
      </div>
    );
  }

  const doctorJoined = session.status === "active";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-5 text-center">
        <h1 className="flex items-center justify-center gap-2 text-xl font-black">
          <Phone className="h-5 w-5 text-sky-500" />
          اتاق ویزیت آنلاین
        </h1>
        <p className="mt-1.5 text-xs text-muted-foreground">
          نشست {session.code} • {session.mode === "audio" ? "تلفنی" : "تصویری"} • {fmt}
        </p>
      </div>

      {/* مورد ۵: وضعیت حاضران اتاق — هر دو طرف می‌بینند چه کسی آنلاین است */}
      <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
        <span className="flex items-center gap-2 rounded-full border border-emerald-300/70 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" aria-hidden />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
          </span>
          شما ({role === "doctor" ? "پزشک" : "بیمار"}) — آنلاین
        </span>
        <span
          className={cn(
            "flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
            doctorJoined
              ? "border-emerald-300/70 bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-300"
              : "border-slate-300 bg-slate-500/[0.07] text-muted-foreground dark:border-slate-600"
          )}
        >
          <span className={cn("h-2 w-2 rounded-full", doctorJoined ? "bg-emerald-500" : "bg-slate-400")} aria-hidden />
          {session.doctor?.name ?? "پزشک"}
          {doctorJoined ? " — آنلاین" : " — هنوز نیامده"}
        </span>
      </div>

      {role === "doctor" && !doctorJoined && (
        <div className="mb-5 rounded-3xl border border-sky-400/40 bg-sky-500/10 p-5 text-center">
          <p className="text-sm font-black text-sky-700 dark:text-sky-200">
            بیمار در اتاق انتظار است — برای شروع تماس، پیوند بزنید
          </p>
          <Button onClick={() => void joinAsDoctor()} className="mt-3 rounded-full bg-gradient-to-l from-sky-600 to-indigo-500 text-white">
            <Phone className="h-4.5 w-4.5" />
            پیوستن به نشست و شروع تماس
          </Button>
        </div>
      )}

      {doctorJoined ? (
        <VisitRoom session={session} role={role} onEnded={loadSession} />
      ) : (
        /* اتاق انتظار با حلقه‌های متحرک */
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-sky-400/40 bg-sky-500/[0.05] py-16">
          <div className="relative flex h-24 w-24 items-center justify-center">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="absolute inset-0 rounded-full border-2 border-sky-400/50"
                animate={{ scale: [1, 1.6], opacity: [0.6, 0] }}
                transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.7, ease: "easeOut" }}
                aria-hidden
              />
            ))}
            <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-xl">
              {session.mode === "audio" ? <Phone className="h-8 w-8" /> : <Video className="h-8 w-8" />}
            </span>
          </div>
          <p className="mt-6 text-base font-black">در اتاق انتظار هستید…</p>
          <p className="mt-2 max-w-sm text-center text-xs leading-6 text-muted-foreground">
            به‌محض پیوستن پزشک، تماس {session.mode === "audio" ? "تلفنی" : "تصویری"} به‌صورت خودکار آغاز می‌شود.
            این صفحه را باز نگه دارید؛ صفحه را نبندید.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-sky-600 dark:text-sky-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            در حال بررسی حضور پزشک…
          </p>
          {/* خواست مدیر: دکمهٔ پایان — بیمار در اتاق انتظار «در جریان» نماند و بتواند لغو کند */}
          <Button
            onClick={() => nav.navigate("home")}
            variant="outline"
            className="mt-5 rounded-full border-rose-300 text-rose-600 hover:bg-rose-500/10"
            aria-label="لغو انتظار و خروج از اتاق"
          >
            <PhoneOff className="h-4 w-4" />
            لغو انتظار و پایان
          </Button>
        </div>
      )}
    </div>
  );
}

/* ---------- وضعیت روم تماس برای بیمار در صفحه پیگیری (مورد ۸ + ۱۶) ----------
   فقط پزشک می‌تواند روم بسازد؛ بیمار هیچ دکمه «درخواست تماس» ندارد.
   اگر پزشک از داخل پرونده روم ساخته باشد، بیمار کارت «پیوستن به تماس» می‌بیند؛
   در غیر این صورت این بخش هیچ چیزی نشان نمی‌دهد — حتی برای ویزیت‌های حضوری. */

export function OnlineVisitRoomCard({ recordCode, visitKind }: { recordCode: string; visitKind: "inperson" | "online" }) {
  const [session, setSession] = useState<VisitSessionMeta | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (visitKind !== "online") return;
    let alive = true;
    const poll = async () => {
      try {
        const res = await publicFetch<{ session: VisitSessionMeta | null }>(
          `/api/online-visit?record=${encodeURIComponent(recordCode)}`
        );
        if (!alive) return;
        setSession(res.session ?? null);
        setLoaded(true);
      } catch {
        if (alive) setLoaded(true);
      }
    };
    void poll();
    const t = setInterval(poll, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [recordCode, visitKind]);

  /* هیچ نشستی نیست → هیچ چیزی نشان داده نمی‌شود (بیمار حق ساخت روم ندارد) */
  if (visitKind !== "online" || !loaded || !session) return null;

  const isActive = session.status === "active";
  const isRequested = session.status === "requested";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border p-6",
        isActive
          ? "border-emerald-400/60 bg-emerald-500/[0.07]"
          : "border-sky-400/40 bg-sky-500/[0.06]"
      )}
    >
      {isActive && (
        <motion.span
          aria-hidden
          className="absolute inset-0 border-2 border-emerald-400/40 rounded-3xl"
          animate={{ opacity: [0.25, 0.6, 0.25] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <h3 className="relative flex items-center gap-2 font-black">
        <span className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl text-white",
          isActive ? "bg-gradient-to-br from-emerald-500 to-teal-500" : "bg-gradient-to-br from-sky-500 to-indigo-500"
        )}>
          <Phone className="h-5 w-5" />
        </span>
        ویزیت آنلاین — {session.mode === "audio" ? "تماس تلفنی" : "تماس تصویری"}
      </h3>

      {isRequested && (
        <div className="relative mt-3">
          <p className="text-sm leading-7 text-muted-foreground">
            پزشک شما یک اتاق تماس ساخته است و منتظر پیوستن شماست.
          </p>
          <Button
            onClick={() => { window.location.href = `/?view=visit-room&code=${encodeURIComponent(session.code)}`; }}
            className="mt-3 h-12 w-full rounded-xl bg-gradient-to-l from-sky-600 to-indigo-500 text-white hover:opacity-95"
          >
            <Phone className="h-5 w-5" />
            پیوستن به اتاق تماس
          </Button>
        </div>
      )}

      {isActive && (
        <div className="relative mt-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            پزشک هم‌اکنون در اتاق تماس است — بپیوندید!
          </p>
          <Button
            onClick={() => { window.location.href = `/?view=visit-room&code=${encodeURIComponent(session.code)}`; }}
            className="mt-3 h-13 w-full rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 text-base text-white hover:opacity-95"
          >
            <Phone className="h-5 w-5" />
            پیوستن به تماس {session.mode === "audio" ? "تلفنی" : "تصویری"}
          </Button>
        </div>
      )}

      {session.status === "ended" && (
        <p className="relative mt-3 rounded-xl bg-secondary px-3 py-2.5 text-xs font-bold text-muted-foreground">
          آخرین تماس با پزشک به پایان رسیده است؛ در صورت نیاز پزشک دوباره اتاق تماس را باز می‌کند.
        </p>
      )}
    </div>
  );
}
