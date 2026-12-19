import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* ============================================================
   پایش لحظه‌ای سفارش‌های دارو (پنل ادمین) — مورد ۳
   GET /api/admin/orders-watch?v=<نسخه آخر>
   long-poll: تا ۲۰ ثانیه صبر می‌کند؛ به‌محض تغییر (سفارش جدید،
   تغییر وضعیت، تحویل/لغو) همان لحظه جواب می‌دهد. عدد نشانِ تب
   سفارش دارو آنتایم به‌روز می‌شود، نه با تاخیر پولینگ ۱۵ ثانیه‌ای.
   ============================================================ */

const ORDER_ACTIVE = ["placed", "reviewing", "packing", "delivering"];
const CHECK_MS = 1000;
const MAX_WAIT_MS = 20_000;

interface WatchState {
  version: string;
  rxActive: number;
  mrActive: number;
  active: number;
}

async function readState(version: string | null): Promise<WatchState> {
  const [rx, mr] = await Promise.all([
    db.medicineOrder.aggregate({ _count: true, _max: { updatedAt: true } }),
    db.medRequest.aggregate({ _count: true, _max: { updatedAt: true } }),
  ]);
  const v = [
    rx._count,
    rx._max.updatedAt?.getTime() ?? 0,
    mr._count,
    mr._max.updatedAt?.getTime() ?? 0,
  ].join(":");
  /* اگر نسخه با درخواست کلاینت یکی است، فقط نسخه را برگردان — شمارش لازم نیست */
  if (version && v === version) return { version: v, rxActive: -1, mrActive: -1, active: -1 };

  const [rxOrders, mrOrders] = await Promise.all([
    db.medicineOrder.findMany({ select: { status: true }, take: 400, orderBy: { createdAt: "desc" } }),
    db.medRequest.findMany({ select: { status: true }, take: 400, orderBy: { createdAt: "desc" } }),
  ]);
  const rxActive = rxOrders.filter((o) => ORDER_ACTIVE.includes(o.status)).length;
  const mrActive = mrOrders.filter((o) => ORDER_ACTIVE.includes(o.status)).length;
  return { version: v, rxActive, mrActive, active: rxActive + mrActive };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const version = req.nextUrl.searchParams.get("v");
    const started = Date.now();

    /* اولین بررسی فوری؛ اگر تغییری نبود تا ۲۰ ثانیه هر ثانیه چک می‌کنیم */
    let state = await readState(version);
    while (state.version === version && Date.now() - started < MAX_WAIT_MS) {
      await sleep(CHECK_MS);
      state = await readState(version);
    }

    return NextResponse.json(
      { ...state, waitMs: Date.now() - started },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/admin/orders-watch error:", error);
    return NextResponse.json({ error: "خطا در پایش سفارش‌ها" }, { status: 500 });
  }
}
