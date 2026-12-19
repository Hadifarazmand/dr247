import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* ============================================================
   کاربران سایت — بخش جدید پنل مدیریت
   همهٔ کاربران ثبت‌شدهٔ سامانه (بیماران + پزشکان + مدیر + حسابدار)
   با اطلاعات دقیق ثبت‌شده در سیستم: نام، موبایل/نام‌کاربری، تاریخ
   عضویت، آخرین ورود، تعداد پرونده/سفارش/شیفت و آخرین فعالیت.
   فقط ادمین به این بخش دسترسی دارد.
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }

    const [patients, doctors, psychologists, adminLogs, lastDoctorActivity, lastPatientActivity] = await Promise.all([
      db.patient.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          fullName: true,
          phone: true,
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { records: true, orders: true, medRequests: true, referrals: true, invoices: true } },
        },
      }),
      db.doctor.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          username: true,
          specialty: true,
          isOnline: true,
          isInPerson: true,
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
          photo: true,
          _count: { select: { patients: true, shifts: true, onlineVisits: true, referralsIssued: true } },
        },
      }),
      db.psychologist.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          username: true,
          title: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
          photo: true,
          _count: { select: { requests: true } },
        },
      }),
      db.authLog.findMany({
        where: { who: { in: ["admin", "accountant"] }, action: "login" },
        orderBy: { at: "desc" },
        take: 1,
      }),
      db.patientRecord.aggregate({
        _max: { updatedAt: true },
      }),
      db.medicineOrder.aggregate({
        _max: { updatedAt: true },
      }),
    ]);

    const users: UserRow[] = [];

    for (const p of patients) {
      users.push({
        id: p.id,
        role: "patient",
        roleLabel: "بیمار",
        name: p.fullName,
        contact: p.phone,
        extra: `${p._count.records} پرونده • ${p._count.orders + p._count.medRequests} سفارش دارو`,
        registeredAt: p.createdAt.toISOString(),
        lastLoginAt: p.lastLoginAt?.toISOString() ?? null,
        lastActivityAt: p.updatedAt.toISOString(),
        hasPhoto: false,
        flags: [],
      });
    }

    for (const d of doctors) {
      const flags: string[] = [];
      if (d.isOnline) flags.push("ویزیت آنلاین");
      if (d.isInPerson) flags.push("حضوری");
      users.push({
        id: d.id,
        role: "doctor",
        roleLabel: "پزشک",
        name: d.name,
        contact: d.username,
        extra: `${d.specialty} • ${d._count.patients} پرونده • ${d._count.shifts} شیفت`,
        registeredAt: d.createdAt.toISOString(),
        lastLoginAt: d.lastLoginAt?.toISOString() ?? null,
        lastActivityAt: d.updatedAt.toISOString(),
        hasPhoto: Boolean(d.photo),
        flags,
      });
    }

    /* روانشناس/مشاور — همانند پزشک با رصد تغییر اطلاعات ورود */
    for (const p of psychologists) {
      users.push({
        id: p.id,
        role: "psychologist",
        roleLabel: p.title || "روانشناس/مشاور",
        name: p.name,
        contact: p.username,
        extra: `${p._count.requests} مراجع`,
        registeredAt: p.createdAt.toISOString(),
        lastLoginAt: p.lastLoginAt?.toISOString() ?? null,
        lastActivityAt: p.updatedAt.toISOString(),
        hasPhoto: Boolean(p.photo),
        flags: p.isActive ? ["فعال"] : ["غیرفعال"],
      });
    }

    /* مدیر و حسابدار — حساب‌های ثابت سامانه با آخرین ورود لاگ‌شده */
    const adminLast = adminLogs.find((l) => l.who === "admin");
    const accLast = adminLogs.find((l) => l.who === "accountant");
    users.push({
      id: "admin",
      role: "admin",
      roleLabel: "مدیر سامانه",
      name: "ادمین دکتر۲۴۷",
      contact: "admindr247",
      extra: "حساب مدیریتی سامانه",
      registeredAt: new Date(0).toISOString(),
      lastLoginAt: adminLast?.at.toISOString() ?? null,
      lastActivityAt: adminLast?.at.toISOString() ?? new Date(0).toISOString(),
      hasPhoto: false,
      flags: ["مدیر"],
    });
    users.push({
      id: "accountant",
      role: "accountant",
      roleLabel: "حسابدار",
      name: "حسابدار دکتر۲۴۷",
      contact: "hesabdardr247",
      extra: "حساب حسابداری سامانه",
      registeredAt: new Date(0).toISOString(),
      lastLoginAt: accLast?.at.toISOString() ?? null,
      lastActivityAt: accLast?.at.toISOString() ?? new Date(0).toISOString(),
      hasPhoto: false,
      flags: ["حسابدار"],
    });

    return NextResponse.json(
      {
        users,
        counts: {
          total: users.length,
          patients: patients.length,
          doctors: doctors.length + psychologists.length,
          staff: 2,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json({ error: "خطا در دریافت کاربران" }, { status: 500 });
  }
}

interface UserRow {
  id: string;
  role: "patient" | "doctor" | "psychologist" | "admin" | "accountant";
  roleLabel: string;
  name: string;
  contact: string;
  extra: string;
  registeredAt: string;
  lastLoginAt: string | null;
  lastActivityAt: string;
  hasPhoto: boolean;
  flags: string[];
}
