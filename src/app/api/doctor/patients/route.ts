import { NextResponse } from "next/server";
import { getSessionDoctor } from "@/lib/auth";
import { db } from "@/lib/db";
import type { PatientListItem, Severity } from "@/lib/types";
import { SEVERITY_META } from "@/lib/types";

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: SEVERITY_META.critical.order,
  urgent: SEVERITY_META.urgent.order,
  moderate: SEVERITY_META.moderate.order,
  low: SEVERITY_META.low.order,
  pending: SEVERITY_META.pending.order,
};

export async function GET() {
  try {
    const doctor = await getSessionDoctor();
    if (!doctor) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }

    /* Online patients assigned to me + clinic patients of my clinic (visible only on shift) */
    const records = await db.patientRecord.findMany({
      where: {
        OR: [{ doctorId: doctor.id }, ...(doctor.isOnShift ? [{ clinicCode: doctor.clinicCode }] : [])],
      },
      orderBy: { createdAt: "desc" },
      take: 300,
      include: { _count: { select: { attachments: true } } },
    });

    const patients: PatientListItem[] = records
      .map((r) => ({
        id: r.id,
        code: r.code,
        fullName: r.fullName,
        age: r.age,
        gender: r.gender,
        complaint: r.complaint,
        severity: (r.severity as Severity) ?? "pending",
        status: r.status,
        source: r.source,
        /* مورد ۵: تفکیک پیش ویزیت حضوری از ویزیت آنلاین غیرحضوری در پنل پزشک */
        visitKind: r.visitKind === "online" ? ("online" as const) : ("inperson" as const),
        /* گیت پرداخت حق ویزیت — نشان پرداخت روی کارت بیمار در داشبورد */
        payStatus: r.payStatus,
        createdAt: r.createdAt.toISOString(),
        hasSummary: Boolean(r.summary),
        attachmentCount: r._count.attachments,
        hasPrescription: Boolean(r.prescription),
      }))
      .sort((a, b) => {
        const so = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
        if (so !== 0) return so;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    return NextResponse.json({ patients, isOnShift: doctor.isOnShift });
  } catch (error) {
    console.error("GET /api/doctor/patients error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست بیماران" }, { status: 500 });
  }
}
