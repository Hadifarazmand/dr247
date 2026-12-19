"use client";

/* ============================================================
   visit-transport — لایه انتقال سیگنالینگ تماس صوتی/تصویری
   ============================================================
   دو حالت دارد:
   ۱) پیش‌فرض: HTTP Signal Bus روی همان دامنه (api/visit-signal + long-poll)
      → همه‌جا کار می‌کند: localhost، سندباکس، هاست واقعی — بدون پورت دوم.
   ۲) اگر NEXT_PUBLIC_SIGNAL_URL تنظیم شده باشد: socket.io اختصاصی
      (mini-services/visit-signal) — برای کسانی که سرویس مستقل می‌خواهند.

   رابط خروجی عمداً هم‌شکل socket.io است (on/emit/disconnect) تا
   کامپوننت اتاق تماس با هر دو حالت بدون تغییر کار کند.
   ============================================================ */

/* نقش‌های سیگنالینگ — psychologist برای تماس صوتی مشاور و مراجع */
export type SignalRole = "doctor" | "patient" | "psychologist";

export interface SignalSocket {
  on(event: string, cb: (payload: never) => void): void;
  emit(event: string, payload?: unknown): void;
  disconnect(): void;
}

type Handler = (payload: unknown) => void;

/* ---------------- حالت ۱: HTTP bus ---------------- */

function createHttpSocket(code: string, role: SignalRole): SignalSocket {
  const handlers = new Map<string, Set<Handler>>();
  const clientId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  let polling = true;
  let pollAbort: AbortController | null = null;

  const dispatch = (event: string, data: unknown) => {
    const set = handlers.get(event);
    if (!set) return;
    for (const cb of set) {
      try {
        cb(data);
      } catch (err) {
        console.error(`[signal] handler error (${event}):`, err);
      }
    }
  };

  const post = async (action: string, extra: Record<string, unknown> = {}) => {
    const res = await fetch("/api/visit-signal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, code, clientId, role, ...extra }),
      keepalive: action === "leave",
    });
    if (!res.ok) {
      const bodyErr = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(bodyErr.error ?? "خطا در سیگنالینگ");
    }
    return res.json();
  };

  const poll = async () => {
    while (polling) {
      pollAbort = new AbortController();
      try {
        const res = await fetch(
          `/api/visit-signal?code=${encodeURIComponent(code)}&clientId=${encodeURIComponent(clientId)}&wait=15000`,
          { signal: pollAbort.signal, cache: "no-store" }
        );
        if (!res.ok) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        const data = (await res.json()) as { messages: { event: string; data: unknown }[] };
        for (const msg of data.messages ?? []) {
          dispatch(msg.event, msg.data);
        }
      } catch (err) {
        if (!polling) break;
        /* خطای شبکه — کمی صبر و ادامه */
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  };

  const socket: SignalSocket = {
    on(event, cb) {
      const set = handlers.get(event) ?? new Set();
      set.add(cb as Handler);
      handlers.set(event, set);
    },
    emit(event, payload) {
      switch (event) {
        case "join": {
          const name = String((payload as { name?: string } | undefined)?.name ?? "");
          void post("join", { name })
            .then((res) => {
              const r = res as { peerOnline?: boolean; participants?: unknown };
              dispatch("joined", { code, role, peerOnline: Boolean(r.peerOnline) });
              dispatch("room-state", { participants: r.participants ?? [] });
              void poll();
            })
            .catch((err) => {
              console.error("[signal] join failed:", err);
              /* چند بار تلاش می‌کنیم — اتصال اینترنت ممکن است لحظه‌ای قطع باشد */
              setTimeout(() => {
                if (polling) socket.emit("join", payload);
              }, 2000);
            });
          break;
        }
        case "signal":
          void post("signal", { data: payload }).catch(() => {
            /* اتاق ممکن است موقتاً پر شده باشد — نادیده */
          });
          break;
        case "end":
          void post("end").catch(() => {});
          break;
        case "room-state":
          void post("state")
            .then((res) => {
              const r = res as { participants?: unknown };
              dispatch("room-state", { participants: r.participants ?? [] });
            })
            .catch(() => {});
          break;
        case "mode":
          /* رزرو — تغییر حالت زنده در نسخه‌های بعدی */
          break;
        default:
          break;
      }
    },
    disconnect() {
      polling = false;
      pollAbort?.abort();
      handlers.clear();
      /* leave با keepalive — حتی هنگام بستن صفحه ارسال می‌شود */
      void fetch("/api/visit-signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave", code, clientId, role }),
        keepalive: true,
      }).catch(() => {});
    },
  };

  return socket;
}

/* ---------------- حالت ۲: socket.io اختصاصی ---------------- */

async function createIoSocket(code: string, role: SignalRole, name: string): Promise<SignalSocket> {
  const { io } = await import("socket.io-client");
  const envUrl = process.env.NEXT_PUBLIC_SIGNAL_URL as string | undefined;
  let url = envUrl ?? "";
  if (!url && typeof window !== "undefined") {
    const { hostname, port, protocol } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1" || port === "3000") {
      url = `${protocol}//${hostname}:3003`;
    }
  }
  if (!url) return createHttpSocket(code, role); /* پشتیبان همیشه کار می‌کند */
  return io(url, { path: "/socket.io", transports: ["websocket", "polling"] }) as unknown as SignalSocket;
}

/* ---------------- کارخانه ---------------- */

export async function createSignalSocket(
  code: string,
  role: SignalRole,
  name: string
): Promise<SignalSocket> {
  const envUrl = process.env.NEXT_PUBLIC_SIGNAL_URL as string | undefined;
  if (envUrl) {
    try {
      return await createIoSocket(code, role, name);
    } catch {
      return createHttpSocket(code, role);
    }
  }
  return createHttpSocket(code, role);
}

export const SIGNAL_ROLE = { doctor: "doctor", patient: "patient" } as const;
