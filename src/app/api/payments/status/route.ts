import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * GET /api/payments/status?code=DR247-… — وضعیت پرداخت حق ویزیت برای بیمار
 * کد ویزیت کلید دسترسی است (همان الگوی صفحه پیگیری).
 * برای: چیپ وضعیت در صفحه پیگیری + پاپ‌آپ برخط «تایید شد» در گفت‌وگوی پذیرش.
 */
export async function GET(req: NextRequest) {
  try {
    const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "کد ویزیت الزامی است" }, { status: 400 });
    }
    const record = await db.patientRecord.findUnique({
      where: { code },
      select: {
        id: true,
        payStatus: true,
        payAmount: true,
        payRejectNote: true,
        payVerifiedAt: true,
      },
    });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }
    const lastReceipt = await db.paymentReceipt.findFirst({
      where: { recordId: record.id },
      orderBy: { createdAt: "desc" },
      select: { status: true, tracking: true, amount: true, createdAt: true, rejectNote: true },
    });
    return NextResponse.json(
      {
        payStatus: record.payStatus,
        payAmount: record.payAmount,
        rejectNote: record.payStatus === "rejected" ? record.payRejectNote ?? lastReceipt?.rejectNote ?? null : null,
        verifiedAt: record.payVerifiedAt?.toISOString() ?? null,
        lastReceipt: lastReceipt
          ? {
              status: lastReceipt.status,
              tracking: lastReceipt.tracking,
              amount: lastReceipt.amount,
              createdAt: lastReceipt.createdAt.toISOString(),
            }
          : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/payments/status error:", error);
    return NextResponse.json({ error: "خطا در دریافت وضعیت پرداخت" }, { status: 500 });
  }
}
