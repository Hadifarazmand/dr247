/* ============================================================
   signal-bus — قطب مرکزی سیگنالینگ WebRTC روی خودِ Next.js
   ============================================================
   چرا؟ سرویس جداگانه socket.io (پورت 3003) روی برخی هاست‌ها/گیت‌وی‌ها
   در دسترس نیست؛ برای اینکه تماس صوتی/تصویری «همه‌جا» کار کند،
   سیگنالینگ (offer/answer/ICE + حضور) با همان دامنه و همان پورت
   سایت از طریق /api/visit-signal رله می‌شود.

   - state فقط در حافظه است (تک‌سرور؛ دیتابیس لازم ندارد)
   - کلاینت‌ها با long-polling پیام‌ها را می‌گیرند (تا ۲۵ ثانیه انتظار)
   - اگر بعداً سرور اختصاصی سیگنالینگ (mini-services/visit-signal) را
     راه انداختید، کلاینت با NEXT_PUBLIC_SIGNAL_URL به همان وصل می‌شود.

   رویدادها (هم‌نام با نسخه socket.io):
     joined | peer-joined | peer-left | signal | call-ended | room-state
   ============================================================ */

export interface SignalEvent {
  event:
    | "joined"
    | "peer-joined"
    | "peer-left"
    | "signal"
    | "call-ended"
    | "room-state";
  data: Record<string, unknown>;
}

/* نقش‌های اتاق تماس — psychologist برای تماس صوتی مشاور و مراجع */
export type BusRole = "doctor" | "patient" | "psychologist";

interface BusClient {
  id: string;
  role: BusRole;
  name: string;
  joinedAt: number;
  lastSeen: number;
  queue: SignalEvent[];
  resolvers: Set<() => void>;
}

interface BusRoom {
  clients: Map<string, BusClient>;
}

/* state کلی — با HMR ریست می‌شود؛ مهم نیست */
const rooms = new Map<string, BusRoom>();
const CLIENT_TTL_MS = 45_000;
const MAX_QUEUE = 80;

function getRoom(code: string): BusRoom {
  let room = rooms.get(code);
  if (!room) {
    room = { clients: new Map() };
    rooms.set(code, room);
  }
  return room;
}

function participantsList(room: BusRoom) {
  return [...room.clients.values()].map((c) => ({
    role: c.role,
    name: c.name,
    joinedAt: c.joinedAt,
  }));
}

function broadcast(code: string, ev: SignalEvent, exceptId?: string) {
  const room = rooms.get(code);
  if (!room) return;
  for (const c of room.clients.values()) {
    if (c.id === exceptId) continue;
    c.queue.push(ev);
    if (c.queue.length > MAX_QUEUE) c.queue.splice(0, c.queue.length - MAX_QUEUE);
    for (const r of c.resolvers) r();
    c.resolvers.clear();
  }
}

function notifyClient(code: string, clientId: string) {
  const room = rooms.get(code);
  const client = room?.clients.get(clientId);
  if (!client) return;
  for (const r of client.resolvers) r();
  client.resolvers.clear();
}

/* پاکسازی دوره‌ای کلاینت‌های قطع‌شده (بدون leave صریح) */
let sweeperStarted = false;
function ensureSweeper() {
  if (sweeperStarted) return;
  sweeperStarted = true;
  const sweep = () => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      for (const c of [...room.clients.values()]) {
        if (now - c.lastSeen > CLIENT_TTL_MS) {
          room.clients.delete(c.id);
          broadcast(code, { event: "peer-left", data: { role: c.role } });
          broadcast(code, {
            event: "room-state",
            data: {
              participants: participantsList(room),
              doctorOnline: [...room.clients.values()].some((x) => x.role === "doctor"),
              patientOnline: [...room.clients.values()].some((x) => x.role === "patient"),
            },
          });
        }
      }
      if (room.clients.size === 0) rooms.delete(code);
    }
  };
  setInterval(sweep, 10_000).unref?.();
}

/* ---------------- عملیات اصلی ---------------- */

export function joinRoom(
  code: string,
  clientId: string,
  role: BusRole,
  name: string
): { peerOnline: boolean; participants: { role: string; name: string; joinedAt: number }[] } {
  ensureSweeper();
  const room = getRoom(code);
  const existing = room.clients.get(clientId);
  const wasAbsent = !existing || existing.role !== role;
  if (existing) {
    existing.lastSeen = Date.now();
    existing.role = role;
    existing.name = name;
  } else {
    room.clients.set(clientId, {
      id: clientId,
      role,
      name,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
      queue: [],
      resolvers: new Set(),
    });
  }
  if (wasAbsent) {
    broadcast(code, { event: "peer-joined", data: { role, name } }, clientId);
  }
  broadcast(code, {
    event: "room-state",
    data: {
      participants: participantsList(room),
      doctorOnline: [...room.clients.values()].some((x) => x.role === "doctor"),
      patientOnline: [...room.clients.values()].some((x) => x.role === "patient"),
    },
  });
  const peerOnline = [...room.clients.values()].some(
    (c) => c.id !== clientId && c.role !== role
  );
  return { peerOnline, participants: participantsList(room) };
}

export function leaveRoom(code: string, clientId: string) {
  const room = rooms.get(code);
  const client = room?.clients.get(clientId);
  if (!room || !client) return;
  room.clients.delete(clientId);
  broadcast(code, { event: "peer-left", data: { role: client.role } });
  broadcast(code, {
    event: "room-state",
    data: {
      participants: participantsList(room),
      doctorOnline: [...room.clients.values()].some((x) => x.role === "doctor"),
      patientOnline: [...room.clients.values()].some((x) => x.role === "patient"),
    },
  });
  if (room.clients.size === 0) rooms.delete(code);
}

export function relaySignal(code: string, fromId: string, data: unknown): boolean {
  const room = rooms.get(code);
  const from = room?.clients.get(fromId);
  if (!room || !from) return false;
  from.lastSeen = Date.now();
  broadcast(code, { event: "signal", data: { from: from.role, data } }, fromId);
  return true;
}

export function endCall(code: string, clientId: string) {
  const room = rooms.get(code);
  const client = room?.clients.get(clientId);
  if (!room || !client) return;
  broadcast(code, { event: "call-ended", data: {} }, clientId);
  leaveRoom(code, clientId);
}

export function roomState(code: string) {
  const room = rooms.get(code);
  const participants = room ? participantsList(room) : [];
  return {
    participants,
    doctorOnline: participants.some((p) => p.role === "doctor"),
    patientOnline: participants.some((p) => p.role === "patient"),
    psychologistOnline: participants.some((p) => p.role === "psychologist"),
  };
}

export function heartbeat(code: string, clientId: string) {
  const room = rooms.get(code);
  const client = room?.clients.get(clientId);
  if (client) client.lastSeen = Date.now();
}

export function stateSize(): number {
  return rooms.size;
}

/** long-poll — تا maxWaitMs منتظر پیام جدید می‌ماند */
export function pollMessages(
  code: string,
  clientId: string,
  maxWaitMs: number
): Promise<SignalEvent[]> {
  const room = rooms.get(code);
  const client = room?.clients.get(clientId);
  if (!client) return Promise.resolve([]);

  client.lastSeen = Date.now();
  if (client.queue.length > 0) {
    const out = client.queue.splice(0, client.queue.length);
    return Promise.resolve(out);
  }
  if (maxWaitMs <= 0) return Promise.resolve([]);

  return new Promise((resolve) => {
    let done = false;
    const finish = (msgs: SignalEvent[]) => {
      if (done) return;
      done = true;
      client.resolvers.delete(wake);
      resolve(msgs);
    };
    const wake = () => {
      if (done) return;
      if (client.queue.length > 0) {
        finish(client.queue.splice(0, client.queue.length));
      } else {
        finish([]);
      }
    };
    client.resolvers.add(wake);
    setTimeout(() => {
      if (!done && client.queue.length > 0) {
        finish(client.queue.splice(0, client.queue.length));
      } else {
        finish([]);
      }
    }, maxWaitMs);
  });
}
