/**
 * ============================================================
 *  visit-signal — سرویس اتصال (Signaling) ویزیت آنلاین تلفنی/تصویری
 * ============================================================
 * سرویس مستقل Node.js + socket.io روی پورت 3003.
 *
 * اجرا روی سرور خودتان:
 *   cd mini-services/visit-signal
 *   npm install
 *   node index.js          (یا با pm2:  pm2 start index.js --name dr247-signal)
 *
 * نقش‌ها: patient / doctor — هر نشست یک room با کد OV-XXXXXX دارد.
 * این سرویس فقط پیام‌های WebRTC (offer/answer/ICE) را رله می‌کند؛
 * صدا و تصویر مستقیماً بین مرورگر بیمار و پزشک (P2P) جریان دارد.
 *
 * کلاینت از NEXT_PUBLIC_SIGNAL_URL استفاده می‌کند؛ اگر خالی باشد:
 *  - روی دامنه سندباکس: مسیر Gateway با /?XTransformPort=3003
 *  - روی localhost:3000: مستقیم http://localhost:3003
 *
 * مورد ۵: فهرست حاضران اتاق (room-state) — هر دو طرف می‌بینند چه کسی آنلاین است.
 */

const { Server } = require("socket.io");

const PORT = Number(process.env.PORT || 3003);

/* برای هر room نگه می‌داریم چه نقش‌هایی داخل آن هستند تا «آماده بودن» طرف مقابل اعلام شود */
const roomRoles = new Map();
/* مورد ۵: نام و نقش حاضران هر اتاق برای نمایش «آنلاین بودن افراد در اتاق» */
const roomParticipants = new Map(); // code -> Map(socketId -> { role, name, joinedAt })

const io = new Server(PORT, {
  cors: { origin: "*", methods: ["GET", "POST"] },
  path: "/socket.io",
});

/** ارسال فهرست حاضران اتاق به همه اعضا */
function broadcastRoomState(code) {
  const participants = roomParticipants.get(code);
  if (!participants) return;
  const list = [...participants.values()].map((p) => ({
    role: p.role,
    name: p.name,
    joinedAt: p.joinedAt,
  }));
  io.to(code).emit("room-state", {
    code,
    participants: list,
    doctorOnline: list.some((p) => p.role === "doctor"),
    patientOnline: list.some((p) => p.role === "patient"),
  });
}

io.on("connection", (socket) => {
  let joinedCode = null;
  let joinedRole = null;

  socket.on("join", (payload) => {
    const code = String(payload && payload.code ? payload.code : "").trim();
    const role = payload && payload.role === "doctor" ? "doctor" : "patient";
    const name = String(payload && payload.name ? payload.name : "").slice(0, 80);
    if (!code) return;

    joinedCode = code;
    joinedRole = role;
    socket.join(code);

    if (!roomRoles.has(code)) roomRoles.set(code, new Set());
    const roles = roomRoles.get(code);
    const wasAbsent = !roles.has(role);
    roles.add(role);

    if (!roomParticipants.has(code)) roomParticipants.set(code, new Map());
    roomParticipants.get(code).set(socket.id, {
      role,
      name: name || (role === "doctor" ? "پزشک" : "بیمار"),
      joinedAt: Date.now(),
    });

    /* به خود کاربر بگو چه کسی الان در اتاق است */
    const otherOnline = roles.has(role === "doctor" ? "patient" : "doctor");
    socket.emit("joined", { code: code, role: role, peerOnline: otherOnline });

    /* به طرف مقابل خبر بده که این نقش تازه رسید */
    if (wasAbsent) {
      socket.to(code).emit("peer-joined", { role: role, name: name });
    }

    /* مورد ۵: فهرست حاضران برای همه — دو طرف می‌بینند چه کسی آنلاین است */
    broadcastRoomState(code);
  });

  /* درخواست فهرست حاضران (مثلاً بعد از reconnect) */
  socket.on("room-state", (payload) => {
    const code = String(payload && payload.code ? payload.code : "").trim();
    if (!code) return;
    const participants = roomParticipants.get(code);
    const list = participants
      ? [...participants.values()].map((p) => ({ role: p.role, name: p.name, joinedAt: p.joinedAt }))
      : [];
    socket.emit("room-state", {
      code,
      participants: list,
      doctorOnline: list.some((p) => p.role === "doctor"),
      patientOnline: list.some((p) => p.role === "patient"),
    });
  });

  /* رله سیگنال‌های WebRTC — فقط به طرف مقابل همان اتاق */
  socket.on("signal", (payload) => {
    const code = String(payload && payload.code ? payload.code : "").trim();
    if (!code || !joinedRole) return;
    socket.to(code).emit("signal", { from: joinedRole, data: payload.data });
  });

  /* تغییر حالت تماس (تلفنی/تصویری) */
  socket.on("mode", (payload) => {
    const code = String(payload && payload.code ? payload.code : "").trim();
    if (!code) return;
    socket.to(code).emit("mode", { mode: payload.mode });
  });

  /* پایان تماس از هر طرف */
  socket.on("end", (payload) => {
    const code = String(payload && payload.code ? payload.code : "").trim();
    if (!code) return;
    socket.to(code).emit("call-ended", {});
    if (joinedCode === code && joinedRole) {
      const roles = roomRoles.get(code);
      if (roles) roles.delete(joinedRole);
      const participants = roomParticipants.get(code);
      if (participants) participants.delete(socket.id);
      broadcastRoomState(code);
    }
  });

  socket.on("disconnect", () => {
    if (joinedCode && joinedRole) {
      const roles = roomRoles.get(joinedCode);
      if (roles) roles.delete(joinedRole);
      const participants = roomParticipants.get(joinedCode);
      if (participants) participants.delete(socket.id);
      socket.to(joinedCode).emit("peer-left", { role: joinedRole });
      broadcastRoomState(joinedCode);
    }
  });
});

console.log(`[visit-signal] signaling server listening on :${PORT}`);
