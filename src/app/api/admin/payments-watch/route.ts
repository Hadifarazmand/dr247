import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* ============================================================
   پایش لحظه‌ای فیش‌های واریزی (پنل ادمین) — الگوی orders-watch
   GET /api/admin/payments-watch?v=<نسخه آخر>
   long-poll: تا ۲۰ ثانیه صبر می‌کند؛ به‌محض رسیدن فیش جدید یا
   تغییر وضعیت، جواب می‌دهد تا نشانِ تب «تایید پرداخت‌ها» آنتایم
   به‌روز شود و صدای اعلان پخش گردد.
   ============================================================ */

const CHECK_MS = 1000;
const MAX_WAIT_MS = 20_000;

interface WatchState {
  version: string;
  pending: number;
}

async function readState(version: string | null): Promise<WatchState> {
  const [receipts, unpaid] = await Promise.all([
    db.paymentReceipt.aggregate({ _count: true, _max: { updatedAt: true } }),
    db.patientRecord.aggregate({ _count: true, _max: { updatedAt: true } }),
  ]);
  const v = [
    receipts._count,
    receipts._max.updatedAt?.getTime() ?? 0,
    unpaid._count,
    unpaid._max.updatedAt?.getTime() ?? 0,
  ].join(":");
  if (version && v === version) return { version: v, pending: -1 };

  const pending = await db.paymentReceipt.count({
    where: { status: "submitted", recordId: { not: null } },
  });
  return { version: v, pending };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const version = req.nextUrl.searchParams.get("v");
    const started = Date.now();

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
    console.error("GET /api/admin/payments-watch error:", error);
    return NextResponse.json({ error: "خطا در پایش پرداخت‌ها" }, { status: 500 });
  }
}
