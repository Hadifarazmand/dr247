import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jalaliStamp } from "@/lib/doc-pdf";
import { referralTypeLabel, referralPriorityLabel } from "@/lib/referral";

/**
 * GET /api/verify?kind=referral|invoice&n=<شماره سند>
 * استعلام عمومی اصالت اسناد دکتر ۲۴۷ (مقصد QR سربرگ اسناد).
 * فقط اطلاعات حداقلی و غیرمحرمانه: نوع سند، شماره، تاریخ صدور، وضعیت و
 * نام پزشک صادرکننده (برای معرفی‌نامه) — هیچ اطلاعات پزشکی یا هویتی بیمار.
 */
export async function GET(req: NextRequest) {
  try {
    const kind = req.nextUrl.searchParams.get("kind") === "invoice" ? "invoice" : "referral";
    const n = Number(req.nextUrl.searchParams.get("n") ?? "");
    if (!Number.isInteger(n) || n <= 0) {
      return NextResponse.json({ valid: false, message: "شماره سند نامعتبر است" }, { status: 400 });
    }

    if (kind === "referral") {
      const referral = await db.referral.findUnique({
        where: { id: n },
        include: { doctor: { select: { name: true, specialty: true } } },
      });
      if (!referral || referral.status === "draft") {
        return NextResponse.json(
          { valid: false, kind, message: "معرفی‌نامه‌ای با این شماره در سامانه ثبت نشده است" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        valid: true,
        kind,
        number: referral.id,
        docNumber: `REF-${String(referral.id).padStart(4, "0")}`,
        title: "معرفی‌نامه پزشکی و ارجاع بیمار",
        status: referral.status,
        statusLabel:
          referral.status === "cancelled" ? "لغوشده (سند اعتبار ندارد)" : "معتبر",
        typeLabel: referralTypeLabel(referral.type),
        priorityLabel: referralPriorityLabel(referral.priority),
        doctorName: referral.doctor?.name ?? "",
        doctorSpecialty: referral.doctor?.specialty ?? "",
        issuedAtFa: referral.issuedAt ? jalaliStamp(referral.issuedAt) : "",
      });
    }

    /* فاکتور */
    const invoice = await db.invoice.findUnique({ where: { id: n } });
    if (!invoice || invoice.status !== "issued") {
      return NextResponse.json(
        { valid: false, kind, message: "فاکتوری با این شماره در سامانه ثبت نشده است" },
        { status: 404 }
      );
    }
    return NextResponse.json({
      valid: true,
      kind,
      number: invoice.id,
      docNumber: invoice.code,
      title: "فاکتور دیجیتال خدمات",
      status: invoice.status,
      statusLabel: "معتبر",
      issuedAtFa: jalaliStamp(invoice.issuedAt),
    });
  } catch (error) {
    console.error("GET /api/verify error:", error);
    return NextResponse.json({ valid: false, message: "خطا در استعلام سند" }, { status: 500 });
  }
}
