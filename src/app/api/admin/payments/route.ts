import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { notifyRecord, createDoctorNotification } from "@/lib/notifications";
import { resolveVisitAmount, visitPaymentRequired, PAY_STATUS } from "@/lib/visit-pay";

/**
 * GET /api/admin/payments?status=submitted|verified|rejected|all
 *   فهرست فیش‌های واریزی برای بخش «تایید پرداخت‌ها» + پرونده‌های بدون تایید پرداخت
 * POST /api/admin/payments
 *   { receiptId, action: "verify" }              → تایید فیش و باز شدن گیت ویزیت
 *   { receiptId, action: "reject", note }        → رد فیش با دلیل
 *   { recordId, action: "manual_verify" }        → ثبت پرداخت دستی (نقدی/کارتخوان در پذیرش)
 * به‌محض تایید، اعلان برخط به بیمار می‌رود و گیت شروع ویزیت باز می‌شود.
 */
export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const status = req.nextUrl.searchParams.get("status") ?? "all";

    const where =
      status === "all"
        ? { recordId: { not: null } }
        : status === "submitted" || status === "verified" || status === "rejected"
          ? { status, recordId: { not: null } }
          : { recordId: { not: null } };

    const receipts = await db.paymentReceipt.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        recordId: true,
        tracking: true,
        fileName: true,
        fileMime: true,
        fileSize: true,
        amount: true,
        status: true,
        verifiedBy: true,
        verifiedAt: true,
        rejectNote: true,
        createdAt: true,
        record: {
          select: {
            code: true,
            fullName: true,
            phone: true,
            visitKind: true,
            status: true,
            payStatus: true,
            payAmount: true,
            payVerifiedAt: true,
            doctor: { select: { name: true, visitRate: true } },
          },
        },
      },
    });

    /* پرونده‌های بدون تایید پرداخت (بدون رسید) — برای ثبت پرداخت دستی پذیرش */
    const unpaidRecords = await db.patientRecord.findMany({
      where: { payStatus: PAY_STATUS.unpaid },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: {
        id: true,
        code: true,
        fullName: true,
        phone: true,
        visitKind: true,
        createdAt: true,
        doctor: { select: { name: true, visitRate: true } },
      },
    });

    return NextResponse.json({
      receipts: receipts.map((r) => ({
        id: r.id,
        recordId: r.recordId,
        tracking: r.tracking,
        fileName: r.fileName,
        fileMime: r.fileMime,
        fileSize: r.fileSize,
        amount: r.amount,
        status: r.status,
        verifiedBy: r.verifiedBy,
        verifiedAt: r.verifiedAt?.toISOString() ?? null,
        rejectNote: r.rejectNote,
        createdAt: r.createdAt.toISOString(),
        record: r.record
          ? {
              code: r.record.code,
              fullName: r.record.fullName,
              phone: r.record.phone,
              visitKind: r.record.visitKind,
              status: r.record.status,
              payStatus: r.record.payStatus,
              payAmount: r.record.payAmount,
              doctorName: r.record.doctor?.name ?? null,
              expectedAmount: r.record.doctor?.visitRate && r.record.doctor.visitRate > 0 ? r.record.doctor.visitRate : null,
            }
          : null,
      })),
      unpaidRecords: unpaidRecords.map((r) => ({
        id: r.id,
        code: r.code,
        fullName: r.fullName,
        phone: r.phone,
        visitKind: r.visitKind,
        createdAt: r.createdAt.toISOString(),
        expectedAmount: r.doctor?.visitRate && r.doctor.visitRate > 0 ? r.doctor.visitRate : null,
        doctorName: r.doctor?.name ?? null,
      })),
    });
  } catch (error) {
    console.error("GET /api/admin/payments error:", error);
    return NextResponse.json({ error: "خطا در دریافت فیش‌ها" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const action = String(body.action ?? "").trim();
    const receiptId = String(body.receiptId ?? "").trim();
    const recordId = String(body.recordId ?? "").trim();

    /* ---------- تایید / رد فیش ---------- */
    if ((action === "verify" || action === "reject") && receiptId) {
      const receipt = await db.paymentReceipt.findUnique({
        where: { id: receiptId },
        include: { record: { select: { id: true, payStatus: true } } },
      });
      if (!receipt) {
        return NextResponse.json({ error: "فیش پیدا نشد" }, { status: 404 });
      }
      if (action === "verify") {
        const recordIdReal = receipt.recordId;
        if (!recordIdReal) {
          return NextResponse.json({ error: "این فیش هنوز به پرونده‌ای وصل نشده است" }, { status: 400 });
        }
        const amount = receipt.amount ?? (await resolveVisitAmount(null));
        await db.paymentReceipt.update({
          where: { id: receiptId },
          data: { status: "verified", verifiedBy: "admin", verifiedAt: new Date(), rejectNote: null },
        });
        const record = await db.patientRecord.update({
          where: { id: recordIdReal },
          data: {
            payStatus: PAY_STATUS.verified,
            payAmount: amount,
            payVerifiedAt: new Date(),
            payVerifiedBy: "admin",
            payRejectNote: null,
          },
        });
        /* اعلان برخط بیمار — زنگوله + پاپ‌آپ صفحه پذیرش */
        await notifyRecord(
          record.id,
          "payment_verified",
          "پرداخت شما تایید شد",
          "فیش واریزی شما با موفقیت ثبت و تایید شد؛ از پرداخت شما سپاسگذاریم. ویزیت شما قابل شروع است."
        );
        /* اعلان لحظه‌ای پنل پزشک — پرداخت این پرونده تایید شد و ویزیت قابل شروع است */
        await createDoctorNotification({
          doctorId: record.doctorId,
          kind: "payment_verified",
          title: "پرداخت حق ویزیت تایید شد",
          body: `پروندهٔ ${record.code} پرداخت تاییدشده دارد؛ می‌توانید ویزیت را شروع کنید`,
        }).catch(() => {});
        return NextResponse.json({ ok: true, payStatus: PAY_STATUS.verified });
      }

      /* reject */
      const note = String(body.note ?? "").trim().slice(0, 300) || "مغایرت در بررسی فیش واریزی";
      await db.paymentReceipt.update({
        where: { id: receiptId },
        data: { status: "rejected", rejectNote: note },
      });
      if (receipt.recordId) {
        const record = await db.patientRecord.update({
          where: { id: receipt.recordId },
          data: { payStatus: PAY_STATUS.rejected, payRejectNote: note },
        });
        await notifyRecord(
          record.id,
          "payment_rejected",
          "فیش واریزی شما تایید نشد",
          `دلیل: ${note} — لطفاً از صفحه پیگیری پرونده، رسید درست را دوباره ارسال کنید.`
        );
      }
      return NextResponse.json({ ok: true, payStatus: PAY_STATUS.rejected });
    }

    /* ---------- ثبت پرداخت دستی (نقدی/کارتخوان در پذیرش — بدون فیش) ---------- */
    if (action === "manual_verify" && recordId) {
      const record = await db.patientRecord.findUnique({
        where: { id: recordId },
        select: { id: true, doctorId: true, patientId: true },
      });
      if (!record) {
        return NextResponse.json({ error: "پرونده پیدا نشد" }, { status: 404 });
      }
      const amount = await resolveVisitAmount(record.doctorId);
      const updated = await db.patientRecord.update({
        where: { id: recordId },
        data: {
          payStatus: PAY_STATUS.verified,
          payAmount: amount,
          payVerifiedAt: new Date(),
          payVerifiedBy: "admin (دستی)",
          payRejectNote: null,
        },
      });
      await notifyRecord(
        updated.id,
        "payment_verified",
        "پرداخت شما ثبت شد",
        "پرداخت ویزیت شما در پذیرش ثبت شد؛ ویزیت شما قابل شروع است."
      );
      return NextResponse.json({ ok: true, payStatus: PAY_STATUS.verified });
    }

    return NextResponse.json({ error: "پارامتر نامعتبر است" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/payments error:", error);
    return NextResponse.json({ error: "خطا در ثبت تصمیم پرداخت" }, { status: 500 });
  }
}
