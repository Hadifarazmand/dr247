import { NextResponse } from "next/server";

/* ============================================================
   پیکربندی ICE تماس صوتی/تصویری — عمومی و بدون احراز هویت
   مرورگرها هنگام شروع WebRTC این را می‌خوانند؛ اگر روی سرور coturn
   (TURN داخلی) نصب شده باشد و در deploy/.env مقدارهای TURN_URLS /
   TURN_USERNAME / TURN_CREDENTIAL ست شده باشد، همان‌ها اولویت دارند
   (TURN داخلی روی VPS ایران خیلی مطمئن‌تر از TURNهای عمومی است).
   چون env سمت سرور خوانده می‌شود، نیازی به rebuild برای تغییر نیست.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** STUNهای معتبر عمومی — همیشه به‌عنوان پشتیبان در فهرست می‌مانند */
const DEFAULT_STUN = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  { urls: ["stun:stun.cloudflare.com:3478"] },
];

interface RTCIceServerLike {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export async function GET() {
  const urls = (process.env.TURN_URLS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const username = (process.env.TURN_USERNAME ?? "").trim();
  const credential = (process.env.TURN_CREDENTIAL ?? "").trim();

  const iceServers: RTCIceServerLike[] = [];
  if (urls.length > 0) {
    iceServers.push({ urls, ...(username ? { username, credential } : {}) });
  }
  iceServers.push(...DEFAULT_STUN);

  return NextResponse.json(
    { iceServers, hasTurn: urls.length > 0 },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
