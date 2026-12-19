"use client";

/* ============================================================
   PsychCallRoom — تماس صوتی درون‌سایتی بین مشاور (روانشناس) و مراجع
   صدا با WebRTC مستقیماً بین دو مرورگر جریان دارد؛ سیگنالینگ همان
   لایهٔ visit-transport است (api/visit-signal + long-poll) با نقش
   «psychologist» برای مشاور و «patient» برای مراجع.

   - مشاور «روم» را می‌سازد (کد CR-XXXXXX) و offer می‌سازد
   - مراجع از صفحهٔ پیگیری با همان کد وارد می‌شود و answer می‌دهد
   - هر دو طرف دکمهٔ «قطع تماس» دارند؛ با قطع، روم دیگر جریان ندارد
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Brain,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSignalSocket, type SignalSocket } from "@/lib/visit-transport";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/* STUN + TURN پشتیبان — همان فهرست آزمودهٔ اتاق ویزیت */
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
    /* پشتیبان */
  }
  return RTC_CONFIG;
}

const CONNECT_WATCHDOG_MS = 20_000;

const CONNECT_STAGES = [
  "در حال ساختن اتاق گفت‌وگوی امن…",
  "برقراری مسیر رمزگذاری‌شدهٔ صدا…",
  "تنظیم کیفیت بر اساس اینترنت شما…",
  "در انتظار پیوستن طرف مقابل…",
];

export interface RoomInfo {
  code: string;
  callStatus: string;
  clientName: string;
  psychologistName: string;
  psychologistTitle: string;
}

function ConnectingScene({ peerLabel, role, roomCode }: { peerLabel: string; role: "psychologist" | "patient"; roomCode: string }) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStage((s) => (s + 1) % CONNECT_STAGES.length), 2600);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 overflow-hidden bg-slate-950/90">
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -top-20 left-1/4 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl"
        animate={{ x: [0, 40, 0], opacity: [0.5, 0.8, 0.5] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="relative flex h-32 w-32 items-center justify-center">
        {[0, 1, 2, 3].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border-2 border-fuchsia-400/60"
            animate={{ scale: [1, 1.7], opacity: [0.55, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.6, ease: "easeOut" }}
            aria-hidden
          />
        ))}
        <motion.span
          className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 via-purple-500 to-violet-500 text-white shadow-2xl shadow-fuchsia-500/40"
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        >
          <Phone className="h-9 w-9" />
        </motion.span>
      </div>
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
        {role === "psychologist" ? "در حال اتصال به مراجع:" : "در حال اتصال به مشاور:"} {peerLabel}
        <span className="rounded-md bg-white/10 px-1.5 py-0.5" style={{ direction: "ltr" }}>{roomCode}</span>
      </p>
    </div>
  );
}

export function PsychCallRoom({
  room,
  role,
  onEnded,
  onLeave,
}: {
  room: RoomInfo;
  role: "psychologist" | "patient";
  onEnded?: () => void;
  onLeave?: () => void;
}) {
  const [connected, setConnected] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState(false);
  const [connFailed, setConnFailed] = useState(false);
  const [mediaError, setMediaError] = useState("");

  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const socketRef = useRef<SignalSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const offerSentRef = useRef(false);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const peerReadyRef = useRef(false);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const connectedRef = useRef(false);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* مورد ۷ کاربر: یک تلاش خودکار قبل از پیام خطا */
  const autoRetryRef = useRef(0);
  const [reconnectTick, setReconnectTick] = useState(0);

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
          autoRetryRef.current += 1;
          retryConnection();
        } else {
          setConnFailed(true);
        }
      }
    }, CONNECT_WATCHDOG_MS);
  };

  useEffect(() => {
    if (!connected) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [connected]);

  const peerName = role === "psychologist" ? room.clientName : `${room.psychologistTitle} ${room.psychologistName}`;

  useEffect(() => {
    let disposed = false;
    clearWatchdog();
    setConnFailed(false);
    connectedRef.current = false;
    offerSentRef.current = false;
    pendingOfferRef.current = null;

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
        const socket = await createSignalSocket(room.code, role, peerName);
        socketRef.current = socket;

        const iceConfig = await buildIceConfig();
        const pc = new RTCPeerConnection(iceConfig);
        pcRef.current = pc;

        pc.onicecandidate = (e) => {
          if (e.candidate && socket) {
            socket.emit("signal", { code: room.code, data: { candidate: e.candidate.toJSON() } });
          }
        };
        pc.ontrack = (e) => {
          if (remoteAudioRef.current) remoteAudioRef.current.srcObject = e.streams[0];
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

        const handleRemoteSdp = async (data: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) => {
          try {
            if (data.sdp) {
              if (data.sdp.type === "offer" && !localStreamRef.current) {
                pendingOfferRef.current = data.sdp;
                setMediaError("media-pending");
                return;
              }
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
              if (data.sdp.type === "offer") {
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit("signal", { code: room.code, data: { sdp: pc.localDescription } });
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
            console.error("psych signal error:", err);
          }
        };

        const maybeCreateOffer = async () => {
          if (disposed) return;
          if (role !== "psychologist" || offerSentRef.current || !peerReadyRef.current) return;
          if (!localStreamRef.current) return;
          offerSentRef.current = true;
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("signal", { code: room.code, data: { sdp: pc.localDescription } });
        };

        const requestMedia = async () => {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          if (disposed) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
          setMediaError("");
          await maybeCreateOffer();
          const pending = pendingOfferRef.current;
          if (pending) {
            pendingOfferRef.current = null;
            await handleRemoteSdp({ sdp: pending });
          }
        };

        socket.on("joined", ({ peerOnline: online }: { peerOnline: boolean }) => {
          setPeerOnline(online);
          peerReadyRef.current = online;
          if (online) {
            flushIce();
            armWatchdog();
          }
          void maybeCreateOffer();
        });
        socket.on("peer-joined", ({ role: joinedRole }: { role: string }) => {
          if (joinedRole !== role) {
            setPeerOnline(true);
            peerReadyRef.current = true;
            flushIce();
            armWatchdog();
            void maybeCreateOffer();
          }
        });
        socket.on("peer-left", () => {
          setPeerOnline(false);
          setConnected(false);
          offerSentRef.current = false;
          toast.info(role === "psychologist" ? "مراجع از گفت‌وگو خارج شد" : "مشاور فعلاً در گفت‌وگو نیست");
        });
        socket.on("signal", (payload: { data: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } }) => {
          void handleRemoteSdp(payload.data);
        });
        socket.on("call-ended", () => {
          setEnded(true);
          setConnected(false);
        });

        socket.emit("join", { code: room.code, role, name: peerName });

        try {
          await requestMedia();
        } catch (mediaErr) {
          if (!disposed) {
            const name = mediaErr instanceof Error ? mediaErr.name : "";
            if (typeof window !== "undefined" && (window.isSecureContext === false || !navigator.mediaDevices)) {
              setMediaError("تماس صوتی فقط روی HTTPS کار می‌کند؛ این صفحه بدون قفل سبز باز شده است.");
            } else if (name === "NotAllowedError") {
              setMediaError("اجازه دسترسی به میکروفون داده نشد؛ از تنظیمات مرورگر اجازه بدهید و دوباره تلاش کنید");
            } else if (name === "NotFoundError") {
              setMediaError("میکروفونی پیدا نشد؛ اتصال دستگاه را بررسی کنید");
            } else {
              setMediaError("میکروفون در دسترس نیست؛ دوباره تلاش کنید");
            }
          }
        }
      } catch (err) {
        if (!disposed) toast.error("اتصال صوتی برقرار نشد؛ اینترنت را بررسی کنید");
      }
    };

    void run();
    return () => {
      disposed = true;
      clearWatchdog();
      teardown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.code, role, reconnectTick]);

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  };

  /** قطع کامل تماس — هر دو طرف می‌توانند؛ روم دیگر جریان ندارد */
  const hangup = useCallback(() => {
    try {
      socketRef.current?.emit("end", { code: room.code });
    } catch {
      /* بی‌صدا */
    }
    setEnded(true);
    onEnded?.();
  }, [room.code, onEnded]);

  const retryConnection = () => {
    setConnFailed(false);
    setConnected(false);
    connectedRef.current = false;
    offerSentRef.current = false;
    pendingOfferRef.current = null;
    setReconnectTick((t) => t + 1);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  if (ended) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-4 rounded-3xl border border-fuchsia-500/25 bg-card p-8 text-center shadow-xl">
        <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
          <PhoneOff className="h-8 w-8" />
        </span>
        <p className="text-lg font-black">تماس پایان یافت</p>
        <p className="max-w-sm text-sm leading-7 text-muted-foreground">
          اتاق گفت‌وگوی صوتی بسته شد و دیگر جریان ندارد. در صورت نیاز، مشاور می‌تواند دوباره اتاق را باز کند.
        </p>
        {onLeave && (
          <Button onClick={onLeave} className="rounded-full bg-gradient-to-l from-fuchsia-600 to-purple-500 text-white">
            بازگشت
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-fuchsia-500/30 bg-slate-950 text-white shadow-2xl shadow-fuchsia-950/40 ring-1 ring-white/5">
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -top-24 right-1/3 h-64 w-64 rounded-full bg-fuchsia-500/10 blur-3xl"
        animate={{ opacity: [0.4, 0.75, 0.4] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* صحنهٔ صوتی — آواتار متحرک */}
      <div className="flex h-[46vh] min-h-[300px] w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-purple-950">
        <motion.span
          animate={{ scale: connected ? [1, 1.06, 1] : 1 }}
          transition={connected ? { duration: 2, repeat: Infinity } : { duration: 0.3 }}
          className="relative flex h-28 w-28 items-center justify-center rounded-full bg-fuchsia-500/20 text-fuchsia-200 shadow-2xl"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-fuchsia-400/20" aria-hidden />
          <Brain className="h-14 w-14" />
        </motion.span>
        <p className="mt-4 text-sm font-black text-white/90">{peerName}</p>
        <audio ref={remoteAudioRef} autoPlay className="hidden" />
      </div>

      {!connected && !connFailed && (
        <ConnectingScene peerLabel={peerName} role={role} roomCode={room.code} />
      )}

      {connFailed && !connected && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950/90 px-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
            <WifiOff className="h-7 w-7" />
          </span>
          <p className="max-w-sm text-sm font-black leading-7 text-white">
            اتصال برقرار نشد — معمولاً دلیلش ضعف اینترنت یکی از دو طرف است.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={retryConnection} className="rounded-full bg-fuchsia-500 px-6 text-white hover:bg-fuchsia-400">
              <RefreshCw className="h-4.5 w-4.5" />
              تلاش دوباره
            </Button>
            <Button
              onClick={hangup}
              variant="outline"
              className="rounded-full border-rose-400/60 bg-rose-500/20 px-5 text-white hover:bg-rose-500/40"
            >
              <PhoneOff className="h-4.5 w-4.5" />
              قطع تماس
            </Button>
          </div>
        </div>
      )}

      {/* نوار اطلاعات بالای اتاق */}
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/30 backdrop-blur">
            <Phone className="h-4.5 w-4.5" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-black">{peerName}</p>
            <p className="text-[10px] text-white/70">تماس صوتی مشاوره • {mm}:{ss}</p>
          </div>
        </div>
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-black backdrop-blur",
            connected ? "bg-emerald-500/25 text-emerald-200" : "bg-white/10 text-white/70"
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {connected ? "متصل" : peerOnline ? "طرف مقابل آنلاین است" : "در انتظار طرف مقابل"}
        </span>
      </div>

      {/* خطای میکروفون */}
      {mediaError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/85 px-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
            {mediaError === "media-pending" ? <Loader2 className="h-7 w-7 animate-spin" /> : <MicOff className="h-7 w-7" />}
          </span>
          <p className="max-w-sm text-sm font-black leading-7 text-white">
            {mediaError === "media-pending"
              ? "در انتظار مجوز میکروفون؛ پس از اجازه، تماس خودکار ادامه می‌یابد"
              : mediaError}
          </p>
          {mediaError !== "media-pending" && (
            <Button onClick={retryConnection} className="rounded-full bg-fuchsia-500 px-6 text-white hover:bg-fuchsia-400">
              <Mic className="h-4.5 w-4.5" />
              تلاش دوباره
            </Button>
          )}
          {/* خواست مدیر: در خطای مجوز هم کاربر بتواند تماس را پایان بدهد و در جریان نماند */}
          <Button
            onClick={hangup}
            variant="outline"
            className="rounded-full border-rose-400/60 bg-rose-500/20 px-5 text-white hover:bg-rose-500/40"
            aria-label="پایان تماس"
          >
            <PhoneOff className="h-4.5 w-4.5" />
            پایان تماس
          </Button>
        </div>
      )}

      {/* کنترل‌ها — میکروفون + قطع تماس برای هر دو طرف؛ همیشه بالای همهٔ لایه‌ها (z-30) */}
      <div className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-center gap-4 bg-gradient-to-t from-black/70 to-transparent p-5">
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
        <Button
          onClick={hangup}
          className="h-14 w-14 rounded-full border-0 bg-rose-500 text-white shadow-xl shadow-rose-500/40 hover:bg-rose-600"
          aria-label="قطع تماس"
        >
          <PhoneOff className="h-6 w-6" />
        </Button>
      </div>
    </div>
  );
}
